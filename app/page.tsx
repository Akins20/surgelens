"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, RefreshCw, Zap, TrendingUp, Shield, Activity } from "lucide-react";
import TokenCard from "@/components/TokenCard";
import AgentFeed from "@/components/AgentFeed";
import { TokenPair } from "@/types";

const CHAINS = [
  { id: "solana", label: "Solana" },
  { id: "base", label: "Base" },
  { id: "ethereum", label: "Ethereum" },
];

export default function Home() {
  const [tokens, setTokens] = useState<TokenPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [chain, setChain] = useState("solana");
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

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
    total: tokens.length,
    highVolume: tokens.filter((t) => (t.volume?.h24 ?? 0) > 100000).length,
    fresh: tokens.filter((t) => {
      const age = t.pairCreatedAt ? (Date.now() - t.pairCreatedAt) / 3600000 : 999;
      return age < 6;
    }).length,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8f7f4" }}>

      {/* Header */}
      <header style={{ background: "#ffffff", borderBottom: "1px solid #e8e3dc", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "0 24px", height: "56px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
            <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: "#0c0b0a", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Zap size={15} color="#f8f7f4" strokeWidth={2.5} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: "15px", letterSpacing: "-0.03em", color: "#0c0b0a", lineHeight: 1 }}>SURGE Lens</div>
              <div style={{ fontSize: "10px", color: "#b8b2aa", letterSpacing: "0.04em", textTransform: "uppercase" }}>AI Token Intelligence</div>
            </div>
          </div>

          <form onSubmit={handleSearch} style={{ flex: 1, maxWidth: "420px" }}>
            <div style={{ position: "relative" }}>
              <Search size={14} color="#b8b2aa" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search token name or address…"
                style={{ width: "100%", paddingLeft: "36px", paddingRight: "12px", height: "36px", fontSize: "13px", background: "#f8f7f4", border: "1px solid #e8e3dc", borderRadius: "8px", color: "#0c0b0a", fontFamily: "inherit", outline: "none" }}
              />
            </div>
          </form>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <div className="animate-pulse-dot" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#1a6b3c" }} />
              <span style={{ fontSize: "11px", color: "#7a756e" }}>
                {lastUpdated ? `${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Live"}
              </span>
            </div>
            <button onClick={() => fetchTokens(chain, query)}
              style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid #e8e3dc", background: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <RefreshCw size={13} color="#7a756e" className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
      </header>

      <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "24px 24px 48px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "24px", alignItems: "start" }}>

          {/* Main */}
          <div>
            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "20px" }}>
              {[
                { icon: Activity, label: "New Launches", value: stats.total, color: "#1a4a8f", bg: "#eef3fc" },
                { icon: TrendingUp, label: "High Volume", value: stats.highVolume, color: "#1a6b3c", bg: "#eef7f2" },
                { icon: Shield, label: "Under 6h Old", value: stats.fresh, color: "#8f6010", bg: "#fdf6e8" },
              ].map(({ icon: Icon, label, value, color, bg }) => (
                <div key={label} style={{ background: "white", border: "1px solid #e8e3dc", borderRadius: "10px", padding: "14px 16px", display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ width: "34px", height: "34px", borderRadius: "8px", background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon size={16} color={color} />
                  </div>
                  <div>
                    <div style={{ fontSize: "22px", fontWeight: 800, letterSpacing: "-0.03em", color: "#0c0b0a", lineHeight: 1 }}>{value}</div>
                    <div style={{ fontSize: "11px", color: "#7a756e", marginTop: "2px" }}>{label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Chain tabs */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <div style={{ display: "flex", borderBottom: "1px solid #e8e3dc" }}>
                {CHAINS.map((c) => (
                  <button key={c.id} onClick={() => { setChain(c.id); setQuery(""); setSearchInput(""); }}
                    style={{ padding: "8px 16px 9px", fontSize: "13px", fontWeight: 600, background: "none", border: "none", borderBottom: chain === c.id ? "2px solid #0c0b0a" : "2px solid transparent", color: chain === c.id ? "#0c0b0a" : "#b8b2aa", cursor: "pointer", marginBottom: "-1px", letterSpacing: "-0.01em" }}>
                    {c.label}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: "12px", color: "#b8b2aa" }}>{tokens.length} launches</span>
            </div>

            {/* Grid */}
            {loading ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "12px" }}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} style={{ height: "190px", background: "white", border: "1px solid #e8e3dc", borderRadius: "12px", opacity: 0.6 }} />
                ))}
              </div>
            ) : tokens.length === 0 ? (
              <div style={{ textAlign: "center", padding: "80px 20px" }}>
                <Search size={32} color="#e8e3dc" style={{ margin: "0 auto 12px" }} />
                <p style={{ fontWeight: 600, fontSize: "15px", color: "#7a756e" }}>No launches found</p>
                <p style={{ fontSize: "13px", color: "#b8b2aa", marginTop: "4px" }}>Try a different chain or search term</p>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "12px" }}>
                {tokens.map((token, i) => (
                  <TokenCard key={`${token.pairAddress}-${i}`} token={token} />
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div style={{ position: "sticky", top: "80px" }}>
            <AgentFeed />
          </div>

        </div>
      </div>
    </div>
  );
}
