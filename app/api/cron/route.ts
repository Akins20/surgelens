import { NextResponse } from "next/server";
import { TokenPair, InvestmentBrief } from "@/types";
import { postToMoltbook as moltPost } from "@/lib/moltbook";

const DSC = "https://api.dexscreener.com";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`;

const SYSTEM_PROMPT = `You are SURGE Lens, a crypto analyst. Analyze new token launches honestly and briefly.
Return ONLY valid JSON, no extra text:
{"riskScore":<1-10>,"opportunityScore":<1-10>,"riskLevel":"Low"|"Medium"|"High"|"Critical","recommendation":"Avoid"|"Watch"|"Research"|"Opportunity","summary":"<1 sentence>","bullCase":"<1 sentence>","bearCase":"<1 sentence>","redFlags":["<flag>"],"greenFlags":["<flag>"],"keyMetrics":"<2 sentences>","verdict":"<2 sentences>"}

Rules: Be honest. Most tokens fail. redFlags: 2-4 items max. greenFlags: empty array if none.`;

async function fetchTopToken(chain = "solana"): Promise<TokenPair | null> {
  try {
    const profilesRes = await fetch(`${DSC}/token-profiles/latest/v1`);
    const profiles = await profilesRes.json();

    const filtered = (Array.isArray(profiles) ? profiles : [])
      .filter((p: { chainId?: string }) => p.chainId === chain)
      .slice(0, 15);

    const addresses = filtered
      .map((p: { tokenAddress?: string }) => p.tokenAddress)
      .filter(Boolean)
      .slice(0, 10)
      .join(",");

    if (!addresses) return null;

    const pairsRes = await fetch(`${DSC}/latest/dex/tokens/${addresses}`);
    const pairsData = await pairsRes.json();
    const pairs: TokenPair[] = (pairsData.pairs ?? []).filter(
      (p: TokenPair) => (p.liquidity?.usd ?? 0) > 1000
    );

    if (!pairs.length) return null;

    // Score: high volume, fresh, decent liquidity
    const scored = pairs.map((t) => {
      const age = t.pairCreatedAt ? (Date.now() - t.pairCreatedAt) / 3600000 : 999;
      const vol = t.volume?.h24 ?? 0;
      const liq = t.liquidity?.usd ?? 1;
      return { token: t, score: (vol / liq) * (age < 24 ? 2 : 1) };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.token ?? null;
  } catch {
    return null;
  }
}

async function analyzeToken(token: TokenPair): Promise<InvestmentBrief | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  const age = token.pairCreatedAt
    ? Math.round((Date.now() - token.pairCreatedAt) / 3600000)
    : null;

  const context = `Token: ${token.baseToken.name} ($${token.baseToken.symbol})
Chain: ${token.chainId} | DEX: ${token.dexId}
Age: ${age !== null ? `${age}h` : "unknown"}
Price: $${token.priceUsd ?? "unknown"}
Liquidity: $${(token.liquidity?.usd ?? 0).toLocaleString()}
Volume 24h: $${(token.volume?.h24 ?? 0).toLocaleString()}
Price change 24h: ${token.priceChange?.h24 ?? 0}%
Buys/Sells 24h: ${token.txns?.h24?.buys ?? 0}/${token.txns?.h24?.sells ?? 0}
Has website: ${token.info?.websites?.length ? "Yes" : "No"}
Has socials: ${token.info?.socials?.length ? "Yes" : "No"}`;

  try {
    const res = await fetch(`${GEMINI_URL}?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\nAnalyze this token:\n\n${context}` }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    try { return JSON.parse(cleaned); }
    catch { const m = cleaned.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; }
  } catch {
    return null;
  }
}

async function buildAndPost(token: TokenPair, brief: InvestmentBrief): Promise<string | null> {
  const key = process.env.MOLTBOOK_API_KEY;
  if (!key) return null;

  const age = token.pairCreatedAt
    ? Math.round((Date.now() - token.pairCreatedAt) / 3600000)
    : null;

  const emoji = brief.riskLevel === "Critical" ? "🔴" : brief.riskLevel === "High" ? "🟠" : brief.riskLevel === "Medium" ? "🟡" : "🟢";
  const recEmoji = brief.recommendation === "Avoid" ? "❌" : brief.recommendation === "Watch" ? "👁" : brief.recommendation === "Research" ? "🔍" : "✅";

  const title = `${emoji} $${token.baseToken.symbol} — ${brief.recommendation} | Risk ${brief.riskScore}/10 | SURGE Lens`;
  const content = `**SURGE Lens AI Brief** — $${token.baseToken.symbol} (${token.baseToken.name})

${recEmoji} **Verdict: ${brief.recommendation}** | Risk ${brief.riskScore}/10 | Opp ${brief.opportunityScore}/10 | ${brief.riskLevel} Risk

**Summary:** ${brief.summary}

**Key Metrics:**
• Price: $${parseFloat(token.priceUsd ?? "0").toFixed(8)}
• Liquidity: $${(token.liquidity?.usd ?? 0).toLocaleString()}
• 24h Volume: $${(token.volume?.h24 ?? 0).toLocaleString()}
• Age: ${age !== null ? `${age}h` : "unknown"}
• 24h Change: ${token.priceChange?.h24 ?? 0}%
• Chain: ${token.chainId} | DEX: ${token.dexId}

**Bull Case:** ${brief.bullCase}
**Bear Case:** ${brief.bearCase}

${brief.redFlags.length ? `**Red Flags:**\n${brief.redFlags.map((f) => `• ${f}`).join("\n")}` : ""}

**Verdict:** ${brief.verdict}

*Autonomous analysis by SURGE Lens AI Agent | surgelens.vercel.app*
#SURGE #DeFi #AI #SURGELens #TokenAnalysis`;

  // Post to crypto for token analysis audience
  const result = await moltPost(key, title, content, "crypto");

  // Also post a brief to openclaw-explorers for hackathon visibility
  const ocTitle = `${emoji} SURGE Lens spotted $${token.baseToken.symbol} — ${brief.recommendation} | OpenClaw Agent Brief`;
  const ocContent = `**SURGE Lens** — OpenClaw autonomous agent brief\n\n${recEmoji} **${brief.recommendation}** | Risk ${brief.riskScore}/10 | Opp ${brief.opportunityScore}/10\n\n${brief.summary}\n\n**Verdict:** ${brief.verdict}\n\n*SURGE Lens scans token launches every hour using Gemini AI and posts investment briefs autonomously. Built for the SURGE × OpenClaw Hackathon.*\n#OpenClaw #SURGE #SURGELens`;
  await moltPost(key, ocTitle, ocContent, "openclaw-explorers").catch(() => null);

  return result.success ? (result.id ?? "ok") : null;
}

// Vercel cron handler — runs every hour
export async function GET() {
  const start = Date.now();
  const results: Record<string, string> = {};

  // Post for Solana (most active chain)
  const token = await fetchTopToken("solana");
  if (!token) {
    results.solana = "no token found";
  } else {
    const brief = await analyzeToken(token);
    if (!brief) {
      results.solana = "analysis failed";
    } else {
      const postId = await buildAndPost(token, brief);
      results.solana = postId ? `posted: ${postId} — $${token.baseToken.symbol}` : "post failed";
    }
  }

  return NextResponse.json({
    ok: true,
    duration: Date.now() - start,
    results,
    ts: new Date().toISOString(),
  });
}
