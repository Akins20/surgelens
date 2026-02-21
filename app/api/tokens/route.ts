import { NextRequest, NextResponse } from "next/server";

const DEXSCREENER_BASE = "https://api.dexscreener.com";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const chain = searchParams.get("chain") || "solana";
  const query = searchParams.get("q") || "";

  try {
    let url: string;
    let pairs: unknown[] = [];

    if (query) {
      // Search mode
      url = `${DEXSCREENER_BASE}/latest/dex/search?q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { next: { revalidate: 60 } });
      const data = await res.json();
      pairs = data.pairs ?? [];
    } else {
      // Latest token profiles (new launches)
      const profilesRes = await fetch(
        `${DEXSCREENER_BASE}/token-profiles/latest/v1`,
        { next: { revalidate: 30 } }
      );
      const profiles = await profilesRes.json();

      // Filter by chain and get top 20
      const filtered = (Array.isArray(profiles) ? profiles : [])
        .filter((p: { chainId?: string }) => !chain || p.chainId === chain)
        .slice(0, 20);

      // Fetch market data for each token
      const addresses = filtered
        .map((p: { tokenAddress?: string }) => p.tokenAddress)
        .filter(Boolean)
        .slice(0, 10)
        .join(",");

      if (addresses) {
        const pairsRes = await fetch(
          `${DEXSCREENER_BASE}/latest/dex/tokens/${addresses}`,
          { next: { revalidate: 30 } }
        );
        const pairsData = await pairsRes.json();
        pairs = pairsData.pairs ?? [];

        // Attach profile data to pairs
        const profileMap = new Map(
          filtered.map((p: { tokenAddress?: string }) => [p.tokenAddress, p])
        );
        pairs = pairs.map((pair: unknown) => {
          const p = pair as { baseToken?: { address?: string } };
          return {
            ...p,
            profile: profileMap.get(p.baseToken?.address ?? "") ?? null,
          };
        });
      }
    }

    // Sort by newest first, filter out very old pairs
    const sorted = (pairs as Array<{ pairCreatedAt?: number; liquidity?: { usd?: number } }>)
      .filter((p) => (p.liquidity?.usd ?? 0) > 500)
      .sort((a, b) => (b.pairCreatedAt ?? 0) - (a.pairCreatedAt ?? 0))
      .slice(0, 30);

    return NextResponse.json({ pairs: sorted }, { headers: CORS });
  } catch (err) {
    console.error("Tokens API error:", err);
    return NextResponse.json({ error: "Failed to fetch tokens", pairs: [] }, { status: 500, headers: CORS });
  }
}
