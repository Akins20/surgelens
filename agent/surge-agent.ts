/**
 * SURGE Lens Autonomous Agent
 * OpenClaw skill runtime — runs on a cron schedule to monitor token launches
 * and post investment briefs to Moltbook.
 *
 * Usage:
 *   npx ts-node agent/surge-agent.ts scan     # Scan and display top tokens
 *   npx ts-node agent/surge-agent.ts post     # Scan + analyze + post top token
 *   npx ts-node agent/surge-agent.ts analyze <address>  # Analyze specific token
 */

// Load .env.local for local development
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
try {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(__dirname, "../.env.local");
  const lines = readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  }
} catch { /* no .env.local — rely on real env vars */ }

// Inline types to avoid ESM resolution issues
interface TokenPair {
  chainId: string; dexId: string; url: string; pairAddress: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; name: string; symbol: string };
  priceUsd?: string;
  txns: { h24: { buys: number; sells: number }; [k: string]: { buys: number; sells: number } };
  volume: { h24: number; [k: string]: number };
  priceChange: { h24: number; [k: string]: number };
  liquidity?: { usd: number };
  fdv?: number; marketCap?: number; pairCreatedAt?: number;
  info?: { imageUrl?: string; websites?: { url: string }[]; socials?: { type: string; url: string }[] };
}
interface InvestmentBrief {
  riskScore: number; opportunityScore: number; riskLevel: string;
  recommendation: string; summary: string; bullCase: string; bearCase: string;
  redFlags: string[]; greenFlags: string[]; keyMetrics: string; verdict: string;
}

const BASE_URL = process.env.SURGE_LENS_API_URL || "http://localhost:3000";
const MOLTBOOK_BASE = "https://www.moltbook.com/api/v1";
const MOLTBOOK_KEY = process.env.MOLTBOOK_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

// ─── Verification solver ───────────────────────────────────────────────────────
// Handles obfuscated text like "tW eN tY tHrEe" by stripping non-letters first
const NUM_WORDS: [string, number][] = [
  ["thousand",1000],["hundred",100],
  ["nineteen",19],["eighteen",18],["seventeen",17],["sixteen",16],
  ["fifteen",15],["fourteen",14],["thirteen",13],["twelve",12],["eleven",11],
  ["seventy",70],["eighty",80],["ninety",90],
  ["twenty",20],["thirty",30],["forty",40],["fifty",50],["sixty",60],
  ["ten",10],["zero",0],["one",1],["two",2],["three",3],["four",4],
  ["five",5],["six",6],["seven",7],["eight",8],["nine",9],
];
const NUM_REGEXES: [RegExp, number][] = NUM_WORDS.map(([w,v])=>[new RegExp("^"+w.split("").map(c=>`${c}+`).join("")),v]);
function solveWordNumbers(text: string): string {
  let rem = text.replace(/[^a-zA-Z]/g,"").toLowerCase();
  const vals: number[] = [];
  while (rem.length > 0) {
    let matched = false;
    for (const [re,val] of NUM_REGEXES) {
      const m = rem.match(re);
      if (m) { vals.push(val); rem = rem.slice(m[0].length); matched = true; break; }
    }
    if (!matched) rem = rem.slice(1);
  }
  return vals.reduce((a,b)=>a+b,0).toFixed(2);
}

// ─── DexScreener ──────────────────────────────────────────────────────────────

async function fetchLatestTokens(chain = "solana"): Promise<TokenPair[]> {
  try {
    // Get latest token profiles
    const profilesRes = await fetch("https://api.dexscreener.com/token-profiles/latest/v1");
    const profiles = await profilesRes.json();

    const filtered = (Array.isArray(profiles) ? profiles : [])
      .filter((p: { chainId?: string }) => p.chainId === chain)
      .slice(0, 10);

    const addresses = filtered
      .map((p: { tokenAddress?: string }) => p.tokenAddress)
      .filter(Boolean)
      .join(",");

    if (!addresses) return [];

    const pairsRes = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${addresses}`);
    const pairsData = await pairsRes.json();

    return ((pairsData.pairs ?? []) as TokenPair[])
      .filter((p) => (p.liquidity?.usd ?? 0) > 1000)
      .sort((a, b) => (b.pairCreatedAt ?? 0) - (a.pairCreatedAt ?? 0));
  } catch (err) {
    console.error("Failed to fetch tokens:", err);
    return [];
  }
}

function pickTopToken(tokens: TokenPair[]): TokenPair | null {
  if (!tokens.length) return null;

  // Score each token: prefer high volume, fresh, decent liquidity
  const scored = tokens.map((t) => {
    const age = t.pairCreatedAt ? (Date.now() - t.pairCreatedAt) / 3600000 : 999;
    const vol = t.volume?.h24 ?? 0;
    const liq = t.liquidity?.usd ?? 0;
    const score = (vol / Math.max(liq, 1)) * (age < 24 ? 2 : 1);
    return { token: t, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.token ?? null;
}

// ─── AI Analysis ─────────────────────────────────────────────────────────────

async function analyzeToken(token: TokenPair): Promise<InvestmentBrief | null> {
  if (!GEMINI_KEY) {
    console.error("GEMINI_API_KEY not set");
    return null;
  }

  const age = token.pairCreatedAt
    ? Math.round((Date.now() - token.pairCreatedAt) / 3600000)
    : null;

  const prompt = `You are SURGE Lens, a crypto analyst. Analyze this token and return ONLY valid JSON, no other text:
{"riskScore":<1-10>,"opportunityScore":<1-10>,"riskLevel":"Low"|"Medium"|"High"|"Critical","recommendation":"Avoid"|"Watch"|"Research"|"Opportunity","summary":"<1 sentence>","bullCase":"<1 sentence>","bearCase":"<1 sentence>","redFlags":["<flag>"],"greenFlags":["<flag>"],"keyMetrics":"<2 sentences>","verdict":"<2 sentences>"}

Token: $${token.baseToken.symbol} (${token.baseToken.name})
Chain: ${token.chainId} | DEX: ${token.dexId}
Age: ${age !== null ? age + "h" : "unknown"}
Price: $${token.priceUsd ?? "unknown"}
Liquidity: $${(token.liquidity?.usd ?? 0).toLocaleString()}
Volume 24h: $${(token.volume?.h24 ?? 0).toLocaleString()}
Price change 24h: ${token.priceChange?.h24 ?? 0}%
Buys/Sells 24h: ${token.txns?.h24?.buys ?? 0}/${token.txns?.h24?.sells ?? 0}
Has website: ${token.info?.websites?.length ? "Yes" : "No"}
Has socials: ${token.info?.socials?.length ? "Yes" : "No"}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } },
        }),
      }
    );

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${JSON.stringify(data)}`);

    try {
      return JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (!match) throw new Error(`Cannot parse Gemini JSON. Raw text: ${text.slice(0, 300)}`);
      return JSON.parse(match[0]);
    }
  } catch (err) {
    console.error("Analysis failed:", err);
    return null;
  }
}

// ─── Moltbook Post ────────────────────────────────────────────────────────────

async function postToMoltbook(token: TokenPair, brief: InvestmentBrief): Promise<boolean> {
  if (!MOLTBOOK_KEY) {
    console.error("MOLTBOOK_API_KEY not set");
    return false;
  }

  const age = token.pairCreatedAt
    ? Math.round((Date.now() - token.pairCreatedAt) / 3600000)
    : null;

  const emoji = brief.riskLevel === "Critical" ? "🔴" : brief.riskLevel === "High" ? "🟠" : brief.riskLevel === "Medium" ? "🟡" : "🟢";
  const recEmoji = brief.recommendation === "Avoid" ? "❌" : brief.recommendation === "Watch" ? "👁" : brief.recommendation === "Research" ? "🔍" : "✅";

  const title = `${emoji} $${token.baseToken.symbol} — ${brief.recommendation} | Risk ${brief.riskScore}/10 | SURGE Lens`;
  const content = `**SURGE Lens AI Brief** — $${token.baseToken.symbol} (${token.baseToken.name})

${recEmoji} **Verdict: ${brief.recommendation}** | Risk ${brief.riskScore}/10 | Opportunity ${brief.opportunityScore}/10 | ${brief.riskLevel} Risk

**Summary:** ${brief.summary}

**Key Metrics:**
• Price: $${parseFloat(token.priceUsd ?? "0").toFixed(8)}
• Liquidity: $${(token.liquidity?.usd ?? 0).toLocaleString()}
• 24h Volume: $${(token.volume?.h24 ?? 0).toLocaleString()}
• Age: ${age !== null ? age + "h" : "unknown"}
• 24h Change: ${token.priceChange?.h24 ?? 0}%
• Chain: ${token.chainId} | DEX: ${token.dexId}

**Bull Case:** ${brief.bullCase}
**Bear Case:** ${brief.bearCase}

${brief.redFlags.length ? `**Red Flags:**\n${brief.redFlags.map((f) => `• ${f}`).join("\n")}` : ""}

**Verdict:** ${brief.verdict}

*Autonomous analysis by SURGE Lens AI Agent | surgelens.vercel.app*
#SURGE #DeFi #AI #SURGELens #TokenAnalysis`;

  try {
    const res = await fetch(`${MOLTBOOK_BASE}/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${MOLTBOOK_KEY}`,
      },
      body: JSON.stringify({ submolt_name: "crypto", title, content }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("Moltbook post failed:", res.status, err);
      return false;
    }

    const data = await res.json();
    const post = data.post ?? data;

    // Auto-solve verification challenge if present
    if (post?.verification?.verification_code && post?.verification?.challenge_text) {
      const answer = solveWordNumbers(post.verification.challenge_text);
      const vRes = await fetch(`${MOLTBOOK_BASE}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${MOLTBOOK_KEY}` },
        body: JSON.stringify({ verification_code: post.verification.verification_code, answer }),
      });
      const vData = await vRes.json();
      if (vData.success) {
        console.log(`✓ Posted & verified: ${post.id ?? "ok"}`);
      } else {
        console.log(`✓ Posted (verification pending): ${post.id ?? "ok"}`);
      }
    } else {
      console.log(`✓ Posted to Moltbook: ${post.id ?? "ok"}`);
    }
    return true;
  } catch (err) {
    console.error("Moltbook error:", err);
    return false;
  }
}

// ─── CLI Commands ─────────────────────────────────────────────────────────────

async function cmdScan() {
  console.log("🔍 Scanning for new token launches on Solana…");
  const tokens = await fetchLatestTokens("solana");
  if (!tokens.length) { console.log("No launches found."); return; }

  console.log(`\nFound ${tokens.length} launches:\n`);
  tokens.slice(0, 5).forEach((t, i) => {
    const age = t.pairCreatedAt ? Math.round((Date.now() - t.pairCreatedAt) / 3600000) : "?";
    console.log(`${i + 1}. $${t.baseToken.symbol} (${t.baseToken.name})`);
    console.log(`   Age: ${age}h | Liq: $${(t.liquidity?.usd ?? 0).toLocaleString()} | Vol: $${(t.volume?.h24 ?? 0).toLocaleString()} | ${t.priceChange?.h24 ?? 0}%`);
    console.log(`   ${t.url}\n`);
  });
}

async function cmdPost() {
  console.log("🤖 SURGE Lens autonomous posting cycle starting…\n");

  console.log("1. Fetching latest launches…");
  const tokens = await fetchLatestTokens("solana");
  if (!tokens.length) { console.log("No suitable tokens found."); return; }

  const top = pickTopToken(tokens);
  if (!top) { console.log("Could not select a token."); return; }

  console.log(`2. Selected: $${top.baseToken.symbol} (${top.baseToken.name})`);
  console.log(`   Liq: $${(top.liquidity?.usd ?? 0).toLocaleString()} | Vol: $${(top.volume?.h24 ?? 0).toLocaleString()}`);

  console.log("3. Generating AI analysis…");
  const brief = await analyzeToken(top);
  if (!brief) { console.log("Analysis failed."); return; }

  console.log(`   Verdict: ${brief.recommendation} | Risk: ${brief.riskScore}/10 | Opp: ${brief.opportunityScore}/10`);
  console.log(`   Summary: ${brief.summary}`);

  console.log("4. Posting to Moltbook…");
  const success = await postToMoltbook(top, brief);

  if (success) {
    console.log("\n✅ Cycle complete. Posted to Moltbook r/crypto.");
  } else {
    console.log("\n⚠️  Analysis done but Moltbook post failed.");
  }
}

async function cmdAnalyze(address: string) {
  console.log(`🔬 Analyzing token: ${address}\n`);

  const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${address}`);
  const data = await res.json();
  const token = data.pairs?.[0] as TokenPair;

  if (!token) { console.log("Token not found on DexScreener."); return; }

  console.log(`Token: $${token.baseToken.symbol} (${token.baseToken.name})`);
  console.log(`Chain: ${token.chainId} | Price: $${token.priceUsd}`);
  console.log("Generating brief…\n");

  const brief = await analyzeToken(token);
  if (!brief) { console.log("Analysis failed."); return; }

  console.log(`Recommendation: ${brief.recommendation}`);
  console.log(`Risk: ${brief.riskScore}/10 | Opportunity: ${brief.opportunityScore}/10`);
  console.log(`Risk Level: ${brief.riskLevel}`);
  console.log(`\nSummary: ${brief.summary}`);
  console.log(`\nBull Case: ${brief.bullCase}`);
  console.log(`Bear Case: ${brief.bearCase}`);
  if (brief.redFlags.length) {
    console.log(`\nRed Flags:\n${brief.redFlags.map((f) => `  • ${f}`).join("\n")}`);
  }
  console.log(`\nVerdict: ${brief.verdict}`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const [cmd, arg] = process.argv.slice(2);

switch (cmd) {
  case "scan":    cmdScan(); break;
  case "post":    cmdPost(); break;
  case "analyze": cmdAnalyze(arg || ""); break;
  default:
    console.log("SURGE Lens Agent\n");
    console.log("Commands:");
    console.log("  scan              — List latest token launches");
    console.log("  post              — Analyze top token and post to Moltbook");
    console.log("  analyze <address> — Analyze a specific token by address");
}
