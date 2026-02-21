import { NextRequest, NextResponse } from "next/server";

const DSC = "https://api.dexscreener.com";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

// Known WETH-equivalent quote token addresses per chain — used to find new pairs
const QUOTE_TOKENS: Record<string, string> = {
  base:     "0x4200000000000000000000000000000000000006", // WETH on Base
  ethereum: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", // WETH on Ethereum
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const chain = searchParams.get("chain") || "solana";
  const query = searchParams.get("q") || "";

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let pairs: any[] = [];

    if (query) {
      // ── Search mode ───────────────────────────────────────────────
      const res = await fetch(`${DSC}/latest/dex/search?q=${encodeURIComponent(query)}`, {
        next: { revalidate: 60 },
      });
      const data = await res.json();
      pairs = (data.pairs ?? []).filter((p: { chainId?: string }) => p.chainId === chain);
    } else if (chain === "solana" || chain === "bsc") {
      // ── New launch profiles (Solana / BSC dominated) ──────────────
      const profilesRes = await fetch(`${DSC}/token-profiles/latest/v1`, {
        next: { revalidate: 30 },
      });
      const profiles = await profilesRes.json();

      const filtered = (Array.isArray(profiles) ? profiles : [])
        .filter((p: { chainId?: string }) => p.chainId === chain)
        .slice(0, 20);

      const addresses = filtered
        .map((p: { tokenAddress?: string }) => p.tokenAddress)
        .filter(Boolean)
        .slice(0, 10)
        .join(",");

      if (addresses) {
        const pairsRes = await fetch(`${DSC}/latest/dex/tokens/${addresses}`, {
          next: { revalidate: 30 },
        });
        const pairsData = await pairsRes.json();
        const profileMap = new Map(
          filtered.map((p: { tokenAddress?: string }) => [p.tokenAddress, p])
        );
        pairs = (pairsData.pairs ?? []).map((pair: { baseToken?: { address?: string } }) => ({
          ...pair,
          profile: profileMap.get(pair.baseToken?.address ?? "") ?? null,
        }));
      }

      // Supplement with token-boosts if we got few results
      if (pairs.length < 5) {
        const boostsRes = await fetch(`${DSC}/token-boosts/latest/v1`, {
          next: { revalidate: 30 },
        });
        const boosts = await boostsRes.json();
        const boostedAddrs = (Array.isArray(boosts) ? boosts : [])
          .filter((b: { chainId?: string }) => b.chainId === chain)
          .slice(0, 10)
          .map((b: { tokenAddress?: string }) => b.tokenAddress)
          .filter(Boolean)
          .join(",");
        if (boostedAddrs) {
          const bRes = await fetch(`${DSC}/latest/dex/tokens/${boostedAddrs}`, {
            next: { revalidate: 30 },
          });
          const bData = await bRes.json();
          const existing = new Set(pairs.map((p: { pairAddress?: string }) => p.pairAddress));
          const extra = (bData.pairs ?? []).filter((p: { pairAddress?: string }) => !existing.has(p.pairAddress));
          pairs = [...pairs, ...extra];
        }
      }
    } else {
      // ── Base / Ethereum: boosts + recent WETH pairs ───────────────
      const [boostsRes, wethRes] = await Promise.all([
        fetch(`${DSC}/token-boosts/latest/v1`, { next: { revalidate: 30 } }),
        QUOTE_TOKENS[chain]
          ? fetch(`${DSC}/latest/dex/tokens/${QUOTE_TOKENS[chain]}`, { next: { revalidate: 60 } })
          : Promise.resolve(null),
      ]);

      // Boosted tokens on this chain
      const boosts = await boostsRes.json();
      const boostedAddrs = (Array.isArray(boosts) ? boosts : [])
        .filter((b: { chainId?: string }) => b.chainId === chain)
        .slice(0, 15)
        .map((b: { tokenAddress?: string }) => b.tokenAddress)
        .filter(Boolean)
        .join(",");

      if (boostedAddrs) {
        const bRes = await fetch(`${DSC}/latest/dex/tokens/${boostedAddrs}`, {
          next: { revalidate: 30 },
        });
        const bData = await bRes.json();
        pairs = (bData.pairs ?? []).filter((p: { chainId?: string }) => p.chainId === chain);
      }

      // Recent WETH quote pairs (new tokens launched against WETH)
      if (wethRes) {
        const wethData = await wethRes.json();
        const wethPairs = (wethData.pairs ?? [])
          .filter((p: { chainId?: string; quoteToken?: { address?: string } }) =>
            p.chainId === chain &&
            p.quoteToken?.address?.toLowerCase() === QUOTE_TOKENS[chain].toLowerCase()
          )
          // only pairs created in last 7 days
          .filter((p: { pairCreatedAt?: number }) => {
            if (!p.pairCreatedAt) return false;
            return Date.now() - p.pairCreatedAt < 7 * 24 * 3600 * 1000;
          });

        const existing = new Set(pairs.map((p: { pairAddress?: string }) => p.pairAddress));
        const extra = wethPairs.filter((p: { pairAddress?: string }) => !existing.has(p.pairAddress));
        pairs = [...pairs, ...extra];
      }

      // Also check token profiles for any chain entries that slipped through
      const profilesRes = await fetch(`${DSC}/token-profiles/latest/v1`, {
        next: { revalidate: 30 },
      });
      const profiles = await profilesRes.json();
      const profileAddrs = (Array.isArray(profiles) ? profiles : [])
        .filter((p: { chainId?: string }) => p.chainId === chain)
        .map((p: { tokenAddress?: string }) => p.tokenAddress)
        .filter(Boolean)
        .join(",");

      if (profileAddrs) {
        const pRes = await fetch(`${DSC}/latest/dex/tokens/${profileAddrs}`, {
          next: { revalidate: 30 },
        });
        const pData = await pRes.json();
        const existing = new Set(pairs.map((p: { pairAddress?: string }) => p.pairAddress));
        const extra = (pData.pairs ?? [])
          .filter((p: { chainId?: string; pairAddress?: string }) =>
            p.chainId === chain && !existing.has(p.pairAddress)
          );
        pairs = [...pairs, ...extra];
      }
    }

    // Sort newest first, filter low liquidity
    const sorted = pairs
      .filter((p) => (p.liquidity?.usd ?? 0) > 500)
      .sort((a, b) => (b.pairCreatedAt ?? 0) - (a.pairCreatedAt ?? 0))
      .slice(0, 30);

    return NextResponse.json({ pairs: sorted }, { headers: CORS });
  } catch (err) {
    console.error("Tokens API error:", err);
    return NextResponse.json({ error: "Failed to fetch tokens", pairs: [] }, { status: 500, headers: CORS });
  }
}
