import { NextRequest, NextResponse } from "next/server";
import { TokenPair, InvestmentBrief } from "@/types";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const SYSTEM_PROMPT = `You are SURGE Lens, a crypto analyst. Analyze new token launches honestly and briefly.

Return ONLY valid JSON, no extra text:
{"riskScore":<1-10>,"opportunityScore":<1-10>,"riskLevel":"Low"|"Medium"|"High"|"Critical","recommendation":"Avoid"|"Watch"|"Research"|"Opportunity","summary":"<1 sentence>","bullCase":"<1 sentence>","bearCase":"<1 sentence>","redFlags":["<flag>"],"greenFlags":["<flag>"],"keyMetrics":"<2 sentences>","verdict":"<2 sentences>"}

Rules: Be honest. Most tokens fail. redFlags: 2-4 items max. greenFlags: empty array if none. Never recommend Opportunity for tokens under 24h with no socials or under $10k liquidity.`;

function buildTokenContext(token: TokenPair): string {
  const age = token.pairCreatedAt
    ? Math.round((Date.now() - token.pairCreatedAt) / 3600000)
    : null;

  return `Token: ${token.baseToken.name} ($${token.baseToken.symbol})
Chain: ${token.chainId}
Address: ${token.baseToken.address}
Age: ${age !== null ? `${age} hours` : "Unknown"}
Price: $${token.priceUsd ?? "Unknown"}
Price Change: 5m: ${token.priceChange?.m5 ?? 0}% | 1h: ${token.priceChange?.h1 ?? 0}% | 24h: ${token.priceChange?.h24 ?? 0}%
Volume 24h: $${token.volume?.h24?.toLocaleString() ?? "Unknown"}
Liquidity: $${token.liquidity?.usd?.toLocaleString() ?? "Unknown"}
Market Cap: $${token.marketCap?.toLocaleString() ?? "Unknown"}
FDV: $${token.fdv?.toLocaleString() ?? "Unknown"}
Transactions 24h: ${(token.txns?.h24?.buys ?? 0) + (token.txns?.h24?.sells ?? 0)} (${token.txns?.h24?.buys ?? 0} buys, ${token.txns?.h24?.sells ?? 0} sells)
DEX: ${token.dexId}
Has Website: ${token.info?.websites?.length ? "Yes" : "No"}
Has Socials: ${token.info?.socials?.length ? "Yes (" + token.info.socials.map((s) => s.type).join(", ") + ")" : "No"}
Description: ${(token as { profile?: { description?: string } }).profile?.description ?? "None provided"}`;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest) {
  try {
    const { token }: { token: TokenPair } = await req.json();
    if (!token?.baseToken?.address) {
      return NextResponse.json({ error: "Token data required" }, { status: 400, headers: CORS });
    }

    const context = buildTokenContext(token);

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\nAnalyze this token:\n\n${context}` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
          thinkingConfig: { thinkingBudget: 0 },
        }),
      }
    );

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gemini error: ${res.status} ${err}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    let brief: InvestmentBrief;
    try {
      brief = JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Could not parse AI response");
      brief = JSON.parse(match[0]);
    }

    return NextResponse.json({ brief }, { headers: CORS });
  } catch (err) {
    console.error("Analyze error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Analysis failed" },
      { status: 500, headers: CORS }
    );
  }
}
