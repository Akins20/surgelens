"use client";

import { useState } from "react";
import { ExternalLink, Zap, TrendingUp, TrendingDown, Clock, AlertTriangle, CheckCircle, Eye, XCircle, Send } from "lucide-react";
import { TokenPair, InvestmentBrief } from "@/types";
import { WatchButton } from "./Watchlist";

interface Props { token: TokenPair; isWatched?: boolean; onWatchToggle?: () => void; }

const REC_CONFIG = {
  Avoid:       { color: "#ef4444", bg: "rgba(239,68,68,0.1)",   border: "rgba(239,68,68,0.25)",   Icon: XCircle,     label: "AVOID"       },
  Watch:       { color: "#f5a623", bg: "rgba(245,166,35,0.1)",  border: "rgba(245,166,35,0.25)",  Icon: Eye,         label: "WATCH"       },
  Research:    { color: "#60a5fa", bg: "rgba(96,165,250,0.1)",  border: "rgba(96,165,250,0.25)",  Icon: AlertTriangle,label: "RESEARCH"   },
  Opportunity: { color: "#22c55e", bg: "rgba(34,197,94,0.1)",   border: "rgba(34,197,94,0.25)",   Icon: CheckCircle, label: "OPPORTUNITY" },
};

function formatAge(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h > 24) return `${Math.floor(h / 24)}d`;
  if (h > 0)  return `${h}h ${m}m`;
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
    <div style={{ height: "3px", background: "var(--bg)", borderRadius: "2px", overflow: "hidden" }}>
      <div className="animate-bar" style={{ height: "100%", width: `${score * 10}%`, background: color, borderRadius: "2px", boxShadow: `0 0 6px ${color}60` }} />
    </div>
  );
}

export default function TokenCard({ token, isWatched = false, onWatchToggle }: Props) {
  const [brief, setBrief]     = useState<InvestmentBrief | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted]   = useState(false);
  const [expanded, setExpanded] = useState(false);

  const age      = token.pairCreatedAt ? Date.now() - token.pairCreatedAt : null;
  const price24h = token.priceChange?.h24 ?? 0;
  const isUp     = price24h >= 0;
  const liquidity = token.liquidity?.usd ?? 0;
  const volume    = token.volume?.h24 ?? 0;
  const recCfg    = brief ? REC_CONFIG[brief.recommendation] : null;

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
      setError("Network error — check connection");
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
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: "12px", overflow: "hidden",
        transition: "border-color 0.15s, box-shadow 0.15s",
        position: "relative",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "var(--border-2)";
        e.currentTarget.style.boxShadow = "0 4px 24px rgba(0,0,0,0.4)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border)";
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      {/* Top accent line based on price direction */}
      <div style={{ height: "2px", background: isUp ? "linear-gradient(90deg,transparent,var(--green),transparent)" : "linear-gradient(90deg,transparent,var(--red),transparent)" }} />

      {/* Card header */}
      <div style={{ padding: "14px 16px 12px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "8px", marginBottom: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
            {token.info?.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={token.info.imageUrl} alt={token.baseToken.symbol}
                style={{ width: "36px", height: "36px", borderRadius: "8px", objectFit: "cover", flexShrink: 0, border: "1px solid var(--border)" }} />
            ) : (
              <div style={{
                width: "36px", height: "36px", borderRadius: "8px",
                background: "var(--bg-2)", border: "1px solid var(--border)",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0, fontSize: "12px", fontWeight: 800,
                color: "var(--amber)", fontFamily: "monospace", letterSpacing: "-0.05em",
              }}>
                {token.baseToken.symbol.slice(0, 3)}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: "14px", color: "var(--ink)", letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                <span style={{ color: "var(--amber)" }}>$</span>{token.baseToken.symbol}
              </div>
              <div style={{ fontSize: "11px", color: "var(--ink-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: "1px" }}>
                {token.baseToken.name}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
            {onWatchToggle && <WatchButton token={token} isWatched={isWatched} onToggle={onWatchToggle} />}
            {age && (
              <span className="mono" style={{ fontSize: "10px", display: "flex", alignItems: "center", gap: "3px", color: "var(--ink-3)", background: "var(--bg-2)", padding: "2px 6px", borderRadius: "4px", border: "1px solid var(--border)" }}>
                <Clock size={9} /> {formatAge(age)}
              </span>
            )}
            <span className="mono" style={{
              fontSize: "12px", fontWeight: 700, display: "flex", alignItems: "center", gap: "2px",
              color: isUp ? "var(--green)" : "var(--red)",
              textShadow: isUp ? "0 0 8px rgba(34,197,94,0.4)" : "0 0 8px rgba(239,68,68,0.4)",
            }}>
              {isUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {isUp ? "+" : ""}{price24h.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Metrics row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
          {[
            { label: "Liquidity", value: formatNum(liquidity) },
            { label: "Vol 24h",   value: formatNum(volume) },
            { label: "MCap",      value: token.marketCap ? formatNum(token.marketCap) : "—" },
          ].map(({ label, value }) => (
            <div key={label} style={{ background: "var(--bg-2)", borderRadius: "6px", padding: "6px 8px", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "9px", color: "var(--ink-4)", marginBottom: "2px", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
              <div className="mono" style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)", letterSpacing: "-0.02em" }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div style={{ padding: "8px 16px", borderTop: "1px solid var(--border)", background: "var(--red-bg)" }}>
          <p style={{ fontSize: "11px", color: "var(--red)", margin: 0, display: "flex", alignItems: "center", gap: "5px" }}>
            <XCircle size={11} /> {error}
          </p>
        </div>
      )}

      {/* Brief result */}
      {brief && expanded && recCfg && (
        <div
          style={{ padding: "12px 16px 14px", borderTop: "1px solid var(--border)", background: "var(--bg-2)" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Recommendation badge */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
            <span style={{
              fontSize: "10px", fontWeight: 800, padding: "3px 9px", borderRadius: "4px",
              background: recCfg.bg, color: recCfg.color, border: `1px solid ${recCfg.border}`,
              display: "flex", alignItems: "center", gap: "4px", letterSpacing: "0.06em",
            }}>
              <recCfg.Icon size={10} /> {recCfg.label}
            </span>
            <span className="mono" style={{ fontSize: "11px", color: "var(--ink-3)" }}>RISK {brief.riskScore}/10</span>
            <span className="mono" style={{ fontSize: "11px", color: "var(--ink-3)" }}>OPP {brief.opportunityScore}/10</span>
          </div>

          {/* Score bars */}
          <div style={{ marginBottom: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "var(--ink-4)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              <span>Risk</span>
              <span className="mono" style={{ color: "var(--red)" }}>{brief.riskScore}/10</span>
            </div>
            <ScoreBar score={brief.riskScore} color="var(--red)" />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "var(--ink-4)", margin: "6px 0 4px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              <span>Opportunity</span>
              <span className="mono" style={{ color: "var(--green)" }}>{brief.opportunityScore}/10</span>
            </div>
            <ScoreBar score={brief.opportunityScore} color="var(--green)" />
          </div>

          <p style={{ fontSize: "12px", color: "var(--ink-2)", lineHeight: "1.6", marginBottom: "8px" }}>{brief.summary}</p>

          {brief.redFlags.length > 0 && (
            <div style={{ marginBottom: "10px", padding: "8px", background: "var(--red-bg)", borderRadius: "6px", border: "1px solid rgba(239,68,68,0.15)" }}>
              {brief.redFlags.slice(0, 3).map((f, i) => (
                <div key={i} className="mono" style={{ fontSize: "11px", color: "var(--red)", display: "flex", gap: "6px", marginBottom: i < brief.redFlags.slice(0,3).length - 1 ? "4px" : 0 }}>
                  <span style={{ flexShrink: 0 }}>✕</span>{f}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: "6px" }}>
            <a href={token.url} target="_blank" rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                flex: 1, padding: "7px 0", textAlign: "center", fontSize: "11px", fontWeight: 600,
                background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "6px",
                color: "var(--ink-2)", textDecoration: "none", display: "flex", alignItems: "center",
                justifyContent: "center", gap: "4px", transition: "border-color 0.15s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--border-2)"}
              onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--border)"}
            >
              <ExternalLink size={10} /> DexScreener
            </a>
            <button onClick={postToMoltbook} disabled={posting || posted}
              style={{
                flex: 1, padding: "7px 0", fontSize: "11px", fontWeight: 700,
                background: posted ? "var(--green-bg)" : "linear-gradient(135deg,#f5a623,#e8520a)",
                border: posted ? "1px solid var(--green-dim)" : "none",
                borderRadius: "6px", color: posted ? "var(--green)" : "white",
                cursor: posting || posted ? "default" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "4px",
                boxShadow: posted ? "none" : "0 2px 8px rgba(245,166,35,0.3)",
                letterSpacing: "0.01em",
              }}>
              <Send size={10} /> {posted ? "Posted!" : posting ? "Posting…" : "Post Brief"}
            </button>
          </div>
        </div>
      )}

      {/* Action footer */}
      <div style={{ padding: "10px 16px", borderTop: "1px solid var(--border)", background: "rgba(0,0,0,0.2)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: "5px" }}>
          <span style={{ fontSize: "9px", padding: "2px 7px", borderRadius: "3px", background: "var(--bg-2)", color: "var(--ink-3)", border: "1px solid var(--border)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {token.chainId}
          </span>
          <span style={{ fontSize: "9px", padding: "2px 7px", borderRadius: "3px", background: "var(--bg-2)", color: "var(--ink-4)", border: "1px solid var(--border)", letterSpacing: "0.04em" }}>
            {token.dexId}
          </span>
        </div>
        <button onClick={analyze} disabled={loading}
          style={{
            display: "flex", alignItems: "center", gap: "5px", padding: "5px 13px",
            fontSize: "11px", fontWeight: 700,
            background: error
              ? "var(--red-bg)"
              : brief
                ? (expanded ? "var(--surface-2)" : "linear-gradient(135deg,#f5a623,#e8520a)")
                : "linear-gradient(135deg,#f5a623,#e8520a)",
            color: error ? "var(--red)" : brief && expanded ? "var(--ink-2)" : "white",
            border: error ? "1px solid rgba(239,68,68,0.3)" : brief && expanded ? "1px solid var(--border)" : "none",
            borderRadius: "6px", cursor: loading ? "default" : "pointer",
            letterSpacing: "0.01em",
            boxShadow: (!error && !(brief && expanded)) ? "0 2px 10px rgba(245,166,35,0.25)" : "none",
            transition: "opacity 0.15s",
          }}
        >
          {loading ? (
            <><div style={{ width: "10px", height: "10px", border: "1.5px solid rgba(255,255,255,0.3)", borderTop: "1.5px solid white", borderRadius: "50%" }} className="animate-spin" /> Analyzing…</>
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
