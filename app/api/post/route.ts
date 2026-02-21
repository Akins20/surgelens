import { NextRequest, NextResponse } from "next/server";
import { TokenPair, InvestmentBrief } from "@/types";

const MOLTBOOK_BASE = "https://www.moltbook.com/api/v1";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function formatPost(token: TokenPair, brief: InvestmentBrief): { title: string; content: string } {
  const age = token.pairCreatedAt
    ? Math.round((Date.now() - token.pairCreatedAt) / 3600000)
    : null;

  const riskEmoji = brief.riskLevel === "Critical" ? "🔴" : brief.riskLevel === "High" ? "🟠" : brief.riskLevel === "Medium" ? "🟡" : "🟢";
  const recEmoji = brief.recommendation === "Avoid" ? "❌" : brief.recommendation === "Watch" ? "👁" : brief.recommendation === "Research" ? "🔍" : "✅";

  const title = `${riskEmoji} $${token.baseToken.symbol} — ${brief.recommendation} | Risk ${brief.riskScore}/10`;

  const content = `**SURGE Lens Daily Brief** — $${token.baseToken.symbol} (${token.baseToken.name})

${recEmoji} **Verdict: ${brief.recommendation}**
Risk: ${brief.riskScore}/10 | Opportunity: ${brief.opportunityScore}/10 | ${brief.riskLevel} Risk

**Summary:** ${brief.summary}

**Key Metrics:**
• Price: $${parseFloat(token.priceUsd ?? "0").toFixed(8)}
• Liquidity: $${(token.liquidity?.usd ?? 0).toLocaleString()}
• 24h Volume: $${(token.volume?.h24 ?? 0).toLocaleString()}
• Age: ${age !== null ? `${age}h` : "Unknown"}
• 24h Change: ${token.priceChange?.h24 ?? 0}%

**Bull Case:** ${brief.bullCase}
**Bear Case:** ${brief.bearCase}

${brief.redFlags.length > 0 ? `**Red Flags:** ${brief.redFlags.map((f) => `• ${f}`).join(" ")}` : ""}

${brief.verdict}

Chain: ${token.chainId} | DEX: ${token.dexId}
#SURGE #DeFi #AI #SURGELens`;

  return { title, content };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest) {
  try {
    const { token, brief }: { token: TokenPair; brief: InvestmentBrief } = await req.json();

    if (!token || !brief) {
      return NextResponse.json({ error: "Token and brief required" }, { status: 400, headers: CORS });
    }

    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Moltbook API key not configured" }, { status: 500, headers: CORS });
    }

    const { title, content } = formatPost(token, brief);

    const res = await fetch(`${MOLTBOOK_BASE}/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        submolt_name: "aitools",
        title,
        content,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Moltbook error: ${res.status} ${err}`);
    }

    const post = await res.json();
    return NextResponse.json({ success: true, post }, { headers: CORS });
  } catch (err) {
    console.error("Post error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Post failed" },
      { status: 500, headers: CORS }
    );
  }
}
