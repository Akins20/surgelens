"use client";

import { useEffect, useState } from "react";
import { Star, TrendingUp, TrendingDown, Trash2, ExternalLink } from "lucide-react";
import { TokenPair } from "@/types";

const KEY = "surge_lens_watchlist";

export function useWatchlist() {
  const [watched, setWatched] = useState<TokenPair[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored) setWatched(JSON.parse(stored));
    } catch { /* ignore */ }
  }, []);

  function toggle(token: TokenPair) {
    setWatched((prev) => {
      const exists = prev.some((t) => t.baseToken.address === token.baseToken.address);
      const next = exists
        ? prev.filter((t) => t.baseToken.address !== token.baseToken.address)
        : [token, ...prev].slice(0, 20);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }

  function isWatched(token: TokenPair) {
    return watched.some((t) => t.baseToken.address === token.baseToken.address);
  }

  function remove(address: string) {
    setWatched((prev) => {
      const next = prev.filter((t) => t.baseToken.address !== address);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }

  return { watched, toggle, isWatched, remove };
}

function formatNum(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

interface Props { watched: TokenPair[]; onRemove: (address: string) => void; }

export default function Watchlist({ watched, onRemove }: Props) {
  if (watched.length === 0) return null;

  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "12px", overflow: "hidden", marginBottom: "16px" }}>
      {/* Header */}
      <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)", background: "var(--bg-2)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Star size={13} color="var(--amber)" fill="var(--amber)" />
          <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--ink)", letterSpacing: "-0.01em" }}>Watchlist</span>
          <span style={{ fontSize: "10px", color: "var(--ink-3)", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: "10px", padding: "1px 6px" }} className="mono">
            {watched.length}
          </span>
        </div>
      </div>

      {/* Token list */}
      <div>
        {watched.map((token) => {
          const price24h = token.priceChange?.h24 ?? 0;
          const isUp = price24h >= 0;
          return (
            <div key={token.baseToken.address}
              style={{ padding: "9px 16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: "10px", transition: "background 0.1s" }}
              onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-2)"}
              onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
            >
              {/* Icon */}
              {token.info?.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={token.info.imageUrl} alt={token.baseToken.symbol} style={{ width: "26px", height: "26px", borderRadius: "6px", objectFit: "cover", flexShrink: 0, border: "1px solid var(--border)" }} />
              ) : (
                <div style={{ width: "26px", height: "26px", borderRadius: "6px", background: "var(--bg)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "9px", fontWeight: 800, color: "var(--amber)", fontFamily: "monospace" }}>
                  {token.baseToken.symbol.slice(0, 2)}
                </div>
              )}

              {/* Name + chain */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--ink)", letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ color: "var(--amber)" }}>$</span>{token.baseToken.symbol}
                </div>
                <div className="mono" style={{ fontSize: "10px", color: "var(--ink-4)" }}>{token.chainId}</div>
              </div>

              {/* Metrics */}
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div className="mono" style={{ fontSize: "11px", fontWeight: 700, color: isUp ? "var(--green)" : "var(--red)", display: "flex", alignItems: "center", gap: "2px", justifyContent: "flex-end" }}>
                  {isUp ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                  {isUp ? "+" : ""}{price24h.toFixed(1)}%
                </div>
                <div className="mono" style={{ fontSize: "10px", color: "var(--ink-3)" }}>{formatNum(token.volume?.h24 ?? 0)}</div>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                <a href={token.url} target="_blank" rel="noopener noreferrer"
                  style={{ width: "22px", height: "22px", borderRadius: "5px", background: "var(--bg)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink-3)", textDecoration: "none", transition: "border-color 0.15s" }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--border-2)"}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--border)"}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink size={9} />
                </a>
                <button onClick={() => onRemove(token.baseToken.address)}
                  style={{ width: "22px", height: "22px", borderRadius: "5px", background: "var(--bg)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--ink-4)", transition: "all 0.15s" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--red-dim)"; e.currentTarget.style.color = "var(--red)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--ink-4)"; }}
                >
                  <Trash2 size={9} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Star button used inside TokenCard
export function WatchButton({ token, isWatched, onToggle }: { token: TokenPair; isWatched: boolean; onToggle: () => void }) {
  return (
    <button onClick={(e) => { e.stopPropagation(); onToggle(); }}
      title={isWatched ? "Remove from watchlist" : "Add to watchlist"}
      style={{
        width: "24px", height: "24px", borderRadius: "6px", border: `1px solid ${isWatched ? "var(--amber-dim)" : "var(--border)"}`,
        background: isWatched ? "var(--amber-bg)" : "var(--bg-2)",
        display: "flex", alignItems: "center", justifyContent: "center",
        cursor: "pointer", transition: "all 0.15s", flexShrink: 0,
      }}
      onMouseEnter={(e) => { if (!isWatched) { e.currentTarget.style.borderColor = "var(--amber-dim)"; e.currentTarget.style.background = "var(--amber-bg)"; } }}
      onMouseLeave={(e) => { if (!isWatched) { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.background = "var(--bg-2)"; } }}
    >
      <Star size={11} color={isWatched ? "var(--amber)" : "var(--ink-4)"} fill={isWatched ? "var(--amber)" : "none"} />
    </button>
  );
}
