"use client";

import { useState } from "react";
import { ExternalLink, Zap, TrendingUp, TrendingDown, Clock, AlertTriangle, CheckCircle, Eye, XCircle, Send } from "lucide-react";
import { TokenPair, InvestmentBrief } from "@/types";

interface Props { token: TokenPair; }

const REC_CONFIG = {
  Avoid:       { color: "#b82c1a", bg: "#fdf1ee", border: "#f0bfb6", Icon: XCircle },
  Watch:       { color: "#8f6010", bg: "#fdf6e8", border: "#e8d4a0", Icon: Eye },
  Research:    { color: "#1a4a8f", bg: "#eef3fc", border: "#b8ccf0", Icon: AlertTriangle },
  Opportunity: { color: "#1a6b3c", bg: "#eef7f2", border: "#b8dfc9", Icon: CheckCircle },
};

function formatAge(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h > 24) return `${Math.floor(h / 24)}d`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatNum(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div style={{ height: "4px", background: "#f0ede8", borderRadius: "2px", overflow: "hidden" }}>
      <div className="animate-bar" style={{ height: "100%", width: `${score * 10}%`, background: color, borderRadius: "2px" }} />
    </div>
  );
}

export default function TokenCard({ token }: Props) {
  const [brief, setBrief] = useState<InvestmentBrief | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const age = token.pairCreatedAt ? Date.now() - token.pairCreatedAt : null;
  const price24h = token.priceChange?.h24 ?? 0;
  const isUp = price24h >= 0;
  const liquidity = token.liquidity?.usd ?? 0;
  const volume = token.volume?.h24 ?? 0;
  const recCfg = brief ? REC_CONFIG[brief.recommendation] : null;

  async function analyze() {
    if (brief) { setExpanded(!expanded); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (data.brief) {
        setBrief(data.brief);
        setExpanded(true);
      } else {
        setError(data.error ?? "Analysis failed — try again");
      }
    } catch {
      setError("Network error — check your connection");
    } finally {
      setLoading(false);
    }
  }

  async function postToMoltbook(e: React.MouseEvent) {
    e.stopPropagation();
    if (!brief || posting || posted) return;
    setPosting(true);
    try {
      await fetch("/api/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, brief }),
      });
      setPosted(true);
    } catch {
      // silent
    } finally {
      setPosting(false);
    }
  }

  return (
    <div
      className="animate-in"
      style={{
        background: "white", border: "1px solid #e8e3dc", borderRadius: "12px",
        overflow: "hidden", cursor: "pointer", transition: "border-color 0.15s, box-shadow 0.15s",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#d4cfc8"; e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.06)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e8e3dc"; e.currentTarget.style.boxShadow = "none"; }}
    >
      {/* Card header */}
      <div style={{ padding: "16px 16px 12px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "8px", marginBottom: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
            {token.info?.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={token.info.imageUrl} alt={token.baseToken.symbol} style={{ width: "36px", height: "36px", borderRadius: "8px", objectFit: "cover", flexShrink: 0 }} />
            ) : (
              <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "#f0ede8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "13px", fontWeight: 700, color: "#7a756e" }}>
                {token.baseToken.symbol.slice(0, 2)}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: "14px", color: "#0c0b0a", letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                ${token.baseToken.symbol}
              </div>
              <div style={{ fontSize: "11px", color: "#b8b2aa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {token.baseToken.name}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
            {age && (
              <span style={{ fontSize: "10px", display: "flex", alignItems: "center", gap: "3px", color: "#b8b2aa" }}>
                <Clock size={9} /> {formatAge(age)}
              </span>
            )}
            <span style={{ fontSize: "11px", fontWeight: 700, display: "flex", alignItems: "center", gap: "2px", color: isUp ? "#1a6b3c" : "#b82c1a" }}>
              {isUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {isUp ? "+" : ""}{price24h.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Metrics row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
          {[
            { label: "Liquidity", value: formatNum(liquidity) },
            { label: "Vol 24h", value: formatNum(volume) },
            { label: "MCap", value: token.marketCap ? formatNum(token.marketCap) : "—" },
          ].map(({ label, value }) => (
            <div key={label} style={{ background: "#f8f7f4", borderRadius: "6px", padding: "6px 8px" }}>
              <div style={{ fontSize: "10px", color: "#b8b2aa", marginBottom: "1px" }}>{label}</div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#0c0b0a", letterSpacing: "-0.01em" }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Brief result */}
      {brief && expanded && recCfg && (
        <div style={{ padding: "0 16px 14px", borderTop: "1px solid #f0ede8", paddingTop: "12px" }} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", background: recCfg.bg, color: recCfg.color, border: `1px solid ${recCfg.border}`, display: "flex", alignItems: "center", gap: "4px" }}>
              <recCfg.Icon size={10} /> {brief.recommendation}
            </span>
            <span style={{ fontSize: "11px", color: "#7a756e" }}>Risk {brief.riskScore}/10</span>
            <span style={{ fontSize: "11px", color: "#7a756e" }}>Opp {brief.opportunityScore}/10</span>
          </div>

          <div style={{ marginBottom: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#b8b2aa", marginBottom: "3px" }}>
              <span>Risk</span><span style={{ color: "#b82c1a" }}>{brief.riskScore}/10</span>
            </div>
            <ScoreBar score={brief.riskScore} color="#b82c1a" />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#b8b2aa", margin: "6px 0 3px" }}>
              <span>Opportunity</span><span style={{ color: "#1a6b3c" }}>{brief.opportunityScore}/10</span>
            </div>
            <ScoreBar score={brief.opportunityScore} color="#1a6b3c" />
          </div>

          <p style={{ fontSize: "12px", color: "#3a3632", lineHeight: "1.6", marginBottom: "8px" }}>{brief.summary}</p>

          {brief.redFlags.length > 0 && (
            <div style={{ marginBottom: "8px" }}>
              {brief.redFlags.slice(0, 2).map((f, i) => (
                <div key={i} style={{ fontSize: "11px", color: "#b82c1a", display: "flex", gap: "5px", marginBottom: "3px" }}>
                  <span style={{ flexShrink: 0 }}>✕</span>{f}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: "6px" }}>
            <a href={token.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
              style={{ flex: 1, padding: "7px 0", textAlign: "center", fontSize: "11px", fontWeight: 600, background: "#f8f7f4", border: "1px solid #e8e3dc", borderRadius: "6px", color: "#7a756e", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
              <ExternalLink size={10} /> DexScreener
            </a>
            <button onClick={postToMoltbook} disabled={posting || posted}
              style={{ flex: 1, padding: "7px 0", fontSize: "11px", fontWeight: 600, background: posted ? "#eef7f2" : "#0c0b0a", border: "none", borderRadius: "6px", color: posted ? "#1a6b3c" : "white", cursor: posting || posted ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
              <Send size={10} /> {posted ? "Posted!" : posting ? "Posting…" : "Post to Moltbook"}
            </button>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div style={{ padding: "8px 16px", borderTop: "1px solid #f0ede8", background: "#fdf1ee" }}>
          <p style={{ fontSize: "11px", color: "#b82c1a", margin: 0 }}>✕ {error}</p>
        </div>
      )}

      {/* Action footer */}
      <div style={{ padding: "10px 16px", borderTop: "1px solid #f0ede8", background: "#faf9f7", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: "6px" }}>
          <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "3px", background: "#f0ede8", color: "#7a756e", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {token.chainId}
          </span>
          <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "3px", background: "#f0ede8", color: "#7a756e" }}>
            {token.dexId}
          </span>
        </div>
        <button onClick={analyze} disabled={loading}
          style={{ display: "flex", alignItems: "center", gap: "5px", padding: "5px 12px", fontSize: "11px", fontWeight: 700, background: error ? "#b82c1a" : brief ? (expanded ? "#f0ede8" : "#0c0b0a") : "#0c0b0a", color: error ? "white" : brief ? (expanded ? "#7a756e" : "white") : "white", border: "none", borderRadius: "6px", cursor: loading ? "default" : "pointer", letterSpacing: "-0.01em" }}>
          {loading ? (
            <><div style={{ width: "10px", height: "10px", border: "1.5px solid rgba(255,255,255,0.4)", borderTop: "1.5px solid white", borderRadius: "50%" }} className="animate-spin" /> Analyzing…</>
          ) : error ? (
            <><Zap size={10} /> Retry</>
          ) : brief ? (
            expanded ? "Hide Brief" : "Show Brief"
          ) : (
            <><Zap size={10} /> Get Brief</>
          )}
        </button>
      </div>
    </div>
  );
}
