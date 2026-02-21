"use client";

import { useEffect, useState } from "react";
import { Bot, ExternalLink, RefreshCw, Zap, Activity } from "lucide-react";

interface Post {
  id: string;
  title: string;
  content?: string;
  submolt?: string;
  createdAt?: string;
  upvotes?: number;
}

export default function AgentFeed() {
  const [posts, setPosts]     = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchFeed() {
    setLoading(true);
    try {
      const res = await fetch("/api/feed");
      const data = await res.json();
      setPosts(data.posts ?? []);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchFeed(); }, []);

  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "12px", overflow: "hidden" }}>

      {/* Header */}
      <div style={{ padding: "14px 16px 12px", borderBottom: "1px solid var(--border)", background: "var(--bg-2)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
          <div style={{
            width: "28px", height: "28px", borderRadius: "7px",
            background: "linear-gradient(135deg,#f5a623,#e8520a)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 0 10px rgba(245,166,35,0.3)",
          }}>
            <Bot size={14} color="white" />
          </div>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)", letterSpacing: "-0.02em" }}>Agent Feed</div>
            <div style={{ fontSize: "9px", color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Posts to Moltbook autonomously</div>
          </div>
        </div>
        <button onClick={fetchFeed}
          style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", color: "var(--ink-3)", transition: "color 0.15s" }}
          onMouseEnter={(e) => e.currentTarget.style.color = "var(--ink)"}
          onMouseLeave={(e) => e.currentTarget.style.color = "var(--ink-3)"}
        >
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Status bar */}
      <div style={{ padding: "10px 16px", background: "var(--bg)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: "8px" }}>
        <div className="animate-pulse-dot" style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--green)", flexShrink: 0 }} />
        <span style={{ fontSize: "11px", color: "var(--green)", fontWeight: 600, flex: 1 }}>AGENT ACTIVE</span>
        <Activity size={11} color="var(--ink-3)" />
        <span style={{ fontSize: "10px", color: "var(--ink-3)" }} className="mono">every 1h</span>
      </div>

      {/* Info */}
      <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
        <p style={{ fontSize: "11px", color: "var(--ink-3)", lineHeight: "1.65", margin: 0 }}>
          The SURGE Lens <span style={{ color: "var(--amber)" }}>OpenClaw</span> agent monitors token launches and posts AI-generated investment briefs to{" "}
          <strong style={{ color: "var(--ink-2)" }}>r/aitools</strong> on Moltbook.
        </p>
        <div style={{ display: "flex", gap: "5px", marginTop: "8px", flexWrap: "wrap" }}>
          {[
            { label: "OpenClaw",   color: "var(--amber)",  bg: "var(--amber-bg)", border: "var(--amber-dim)" },
            { label: "Gemini AI",  color: "var(--blue)",   bg: "var(--blue-bg)",  border: "var(--blue-dim)" },
            { label: "Moltbook",   color: "var(--purple)", bg: "var(--purple-bg)", border: "#3b2a66" },
          ].map(({ label, color, bg, border }) => (
            <span key={label} style={{ fontSize: "9px", padding: "2px 7px", borderRadius: "3px", background: bg, color, border: `1px solid ${border}`, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase" }}>
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Posts list */}
      <div style={{ maxHeight: "360px", overflowY: "auto" }}>
        {loading ? (
          <div style={{ padding: "32px 16px", textAlign: "center" }}>
            <div style={{ width: "20px", height: "20px", border: "2px solid var(--border)", borderTop: "2px solid var(--amber)", borderRadius: "50%", margin: "0 auto 10px" }} className="animate-spin" />
            <p style={{ fontSize: "11px", color: "var(--ink-3)", margin: 0 }}>Loading agent activity…</p>
          </div>
        ) : posts.length === 0 ? (
          <div style={{ padding: "20px 16px" }}>
            <div style={{ textAlign: "center", marginBottom: "14px" }}>
              <Bot size={28} color="var(--border-2)" style={{ margin: "0 auto 8px" }} />
              <p style={{ fontSize: "12px", color: "var(--ink-3)", margin: 0 }}>No posts yet</p>
              <p style={{ fontSize: "11px", color: "var(--ink-4)", marginTop: "3px" }}>Analyze a token and post it to Moltbook</p>
            </div>
            {/* Sample */}
            <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: "8px", padding: "12px" }}>
              <div style={{ fontSize: "9px", fontWeight: 700, color: "var(--ink-4)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "6px" }}>Sample Agent Post</div>
              <div style={{ fontSize: "11px", color: "var(--amber)", fontWeight: 700, marginBottom: "3px" }}>🟠 $TOKEN — Watch | Risk 6/10</div>
              <div style={{ fontSize: "11px", color: "var(--ink-3)", lineHeight: "1.5" }}>
                AI brief posted to r/aitools on Moltbook with full analysis, metrics, and verdict.
              </div>
            </div>
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id}
              style={{ padding: "11px 16px", borderBottom: "1px solid var(--border)", transition: "background 0.1s", cursor: "default" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-2)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--ink)", marginBottom: "3px", lineHeight: "1.4" }}>{post.title}</div>
              {post.content && (
                <p style={{ fontSize: "11px", color: "var(--ink-3)", lineHeight: "1.5", margin: "0 0 6px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {post.content}
                </p>
              )}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span className="mono" style={{ fontSize: "10px", color: "var(--ink-4)" }}>
                  {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : "Recently"} · r/{post.submolt ?? "aitools"}
                </span>
                {post.upvotes !== undefined && (
                  <span className="mono" style={{ fontSize: "10px", color: "var(--amber)" }}>↑ {post.upvotes}</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div style={{ padding: "10px 16px", borderTop: "1px solid var(--border)", background: "var(--bg-2)", display: "flex", gap: "12px" }}>
        <a href="https://www.moltbook.com/r/lablab" target="_blank" rel="noopener noreferrer"
          style={{ fontSize: "11px", fontWeight: 600, color: "var(--amber)", textDecoration: "none", display: "flex", alignItems: "center", gap: "4px", transition: "opacity 0.15s" }}
          onMouseEnter={(e) => e.currentTarget.style.opacity = "0.75"}
          onMouseLeave={(e) => e.currentTarget.style.opacity = "1"}
        >
          <Zap size={10} /> r/lablab <ExternalLink size={9} />
        </a>
        <a href="https://www.moltbook.com/u/surgelensagent" target="_blank" rel="noopener noreferrer"
          style={{ fontSize: "11px", fontWeight: 600, color: "var(--ink-3)", textDecoration: "none", display: "flex", alignItems: "center", gap: "4px", transition: "opacity 0.15s" }}
          onMouseEnter={(e) => e.currentTarget.style.opacity = "0.75"}
          onMouseLeave={(e) => e.currentTarget.style.opacity = "1"}
        >
          @surgelensagent <ExternalLink size={9} />
        </a>
      </div>
    </div>
  );
}
