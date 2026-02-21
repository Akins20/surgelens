"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, RefreshCw, Zap, TrendingUp, Shield, Activity } from "lucide-react";
import TokenCard from "@/components/TokenCard";
import AgentFeed from "@/components/AgentFeed";
import Watchlist, { useWatchlist } from "@/components/Watchlist";
import { TokenPair } from "@/types";

const CHAINS = [
  { id: "solana",   label: "Solana",   dot: "#9945ff" },
  { id: "base",     label: "Base",     dot: "#0052ff" },
  { id: "ethereum", label: "Ethereum", dot: "#627eea" },
];

export default function Home() {
  const [tokens, setTokens] = useState<TokenPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [chain, setChain] = useState("solana");
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const { watched, toggle, isWatched, remove } = useWatchlist();

  const fetchTokens = useCallback(async (c: string, q: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ chain: c });
      if (q) params.set("q", q);
      const res = await fetch(`/api/tokens?${params}`);
      const data = await res.json();
      setTokens(data.pairs ?? []);
      setLastUpdated(new Date());
    } catch {
      setTokens([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTokens(chain, query);
    const interval = setInterval(() => fetchTokens(chain, query), 60000);
    return () => clearInterval(interval);
  }, [chain, query, fetchTokens]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setQuery(searchInput.trim());
  }

  const stats = {
    total:      tokens.length,
    highVolume: tokens.filter((t) => (t.volume?.h24 ?? 0) > 100000).length,
    fresh:      tokens.filter((t) => {
      const age = t.pairCreatedAt ? (Date.now() - t.pairCreatedAt) / 3600000 : 999;
      return age < 6;
    }).length,
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", position: "relative", zIndex: 1 }}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <header style={{
        background: "rgba(7,11,18,0.85)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border)",
        position: "sticky", top: 0, zIndex: 50,
      }}>
        <div style={{ maxWidth: "1440px", margin: "0 auto", padding: "0 28px", height: "58px", display: "flex", alignItems: "center", gap: "20px" }}>

          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
            <div className="animate-glow" style={{
              width: "32px", height: "32px", borderRadius: "8px",
              background: "linear-gradient(135deg,#f5a623 0%,#e8520a 100%)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 0 16px rgba(245,166,35,0.35)",
            }}>
              <Zap size={16} color="white" strokeWidth={2.5} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: "15px", letterSpacing: "-0.04em", color: "#f5a623", lineHeight: 1 }}>
                SURGE <span style={{ color: "var(--ink)" }}>Lens</span>
              </div>
              <div style={{ fontSize: "9px", color: "var(--ink-3)", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                AI Token Intelligence
              </div>
            </div>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} style={{ flex: 1, maxWidth: "480px" }}>
            <div style={{ position: "relative" }}>
              <Search size={13} color="var(--ink-3)" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search token name or address…"
                style={{
                  width: "100%", paddingLeft: "36px", paddingRight: "12px", height: "36px",
                  fontSize: "13px", background: "var(--surface)", border: "1px solid var(--border)",
                  borderRadius: "8px", color: "var(--ink)", fontFamily: "inherit", outline: "none",
                  transition: "border-color 0.15s",
                }}
                onFocus={(e) => { e.target.style.borderColor = "var(--amber)"; e.target.style.boxShadow = "0 0 0 2px rgba(245,166,35,0.1)"; }}
                onBlur={(e) => { e.target.style.borderColor = "var(--border)"; e.target.style.boxShadow = "none"; }}
              />
            </div>
          </form>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "16px", flexShrink: 0 }}>
            {/* Live indicator */}
            <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
              <div className="animate-pulse-dot" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--green)" }} />
              <span className="mono" style={{ fontSize: "11px", color: "var(--ink-2)" }}>
                {lastUpdated ? lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "LIVE"}
              </span>
            </div>
            <button onClick={() => fetchTokens(chain, query)}
              style={{ width: "32px", height: "32px", borderRadius: "7px", border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "border-color 0.15s" }}
              onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--border-2)"}
              onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--border)"}
            >
              <RefreshCw size={13} color="var(--ink-2)" className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
      </header>

      {/* ── Body ──────────────────────────────────────────────── */}
      <div style={{ maxWidth: "1440px", margin: "0 auto", padding: "28px 28px 64px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 308px", gap: "24px", alignItems: "start" }}>

          {/* ─ Left column ─ */}
          <div>

            {/* Stats bar */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "12px", marginBottom: "24px" }}>
              {[
                { icon: Activity,   label: "New Launches",  value: stats.total,      accent: "var(--blue)",   glow: "rgba(96,165,250,0.15)"  },
                { icon: TrendingUp, label: "High Volume",   value: stats.highVolume, accent: "var(--green)",  glow: "rgba(34,197,94,0.15)"   },
                { icon: Shield,     label: "Under 6h Old",  value: stats.fresh,      accent: "var(--amber)",  glow: "rgba(245,166,35,0.15)"  },
              ].map(({ icon: Icon, label, value, accent, glow }) => (
                <div key={label} style={{
                  background: "var(--surface)", border: "1px solid var(--border)",
                  borderRadius: "10px", padding: "16px 18px",
                  display: "flex", alignItems: "center", gap: "14px",
                  transition: "border-color 0.15s, box-shadow 0.15s",
                }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = accent; e.currentTarget.style.boxShadow = `0 0 16px ${glow}`; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.boxShadow = "none"; }}
                >
                  <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "var(--bg-2)", border: `1px solid var(--border)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon size={16} color={accent} />
                  </div>
                  <div>
                    <div className="mono" style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.04em", color: accent, lineHeight: 1 }}>{value}</div>
                    <div style={{ fontSize: "10px", color: "var(--ink-3)", marginTop: "3px", letterSpacing: "0.04em", textTransform: "uppercase" }}>{label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Chain tabs */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <div style={{ display: "flex", gap: "4px" }}>
                {CHAINS.map((c) => (
                  <button key={c.id}
                    onClick={() => { setChain(c.id); setQuery(""); setSearchInput(""); }}
                    style={{
                      padding: "6px 14px", fontSize: "12px", fontWeight: 600,
                      background: chain === c.id ? "var(--surface-2)" : "transparent",
                      border: chain === c.id ? "1px solid var(--border-2)" : "1px solid transparent",
                      borderRadius: "6px", color: chain === c.id ? "var(--ink)" : "var(--ink-3)",
                      cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
                      transition: "all 0.15s", letterSpacing: "0.01em",
                    }}
                    onMouseEnter={(e) => { if (chain !== c.id) e.currentTarget.style.color = "var(--ink-2)"; }}
                    onMouseLeave={(e) => { if (chain !== c.id) e.currentTarget.style.color = "var(--ink-3)"; }}
                  >
                    <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: chain === c.id ? c.dot : "var(--ink-4)", display: "inline-block", flexShrink: 0 }} />
                    {c.label}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: "11px", color: "var(--ink-3)" }} className="mono">
                {loading ? "scanning…" : `${tokens.length} pairs`}
              </span>
            </div>

            {/* Token grid */}
            {loading ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px,1fr))", gap: "12px" }}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} style={{ height: "185px", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "12px", opacity: 0.4 + i * 0.05 }} />
                ))}
              </div>
            ) : tokens.length === 0 ? (
              <div style={{ textAlign: "center", padding: "80px 20px", color: "var(--ink-3)" }}>
                <Search size={36} color="var(--border-2)" style={{ margin: "0 auto 14px" }} />
                <p style={{ fontWeight: 600, fontSize: "15px", color: "var(--ink-2)" }}>No launches found</p>
                <p style={{ fontSize: "13px", marginTop: "6px" }}>Try a different chain or search term</p>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px,1fr))", gap: "12px" }}>
                {tokens.map((token, i) => (
                  <TokenCard key={`${token.pairAddress}-${i}`} token={token} isWatched={isWatched(token)} onWatchToggle={() => toggle(token)} />
                ))}
              </div>
            )}
          </div>

          {/* ─ Sidebar ─ */}
          <div style={{ position: "sticky", top: "78px" }}>
            <Watchlist watched={watched} onRemove={remove} />
            <AgentFeed />
          </div>

        </div>
      </div>
    </div>
  );
}
