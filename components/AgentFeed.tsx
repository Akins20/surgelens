"use client";

import { useEffect, useState } from "react";
import { Bot, ExternalLink, RefreshCw, Zap } from "lucide-react";

interface Post {
  id: string;
  title: string;
  content?: string;
  submolt?: string;
  createdAt?: string;
  upvotes?: number;
}

export default function AgentFeed() {
  const [posts, setPosts] = useState<Post[]>([]);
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
    <div style={{ background: "white", border: "1px solid #e8e3dc", borderRadius: "12px", overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "14px 16px", borderBottom: "1px solid #f0ede8", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "26px", height: "26px", borderRadius: "7px", background: "#f0ede8", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Bot size={13} color="#7a756e" />
          </div>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0c0b0a", letterSpacing: "-0.02em" }}>Agent Feed</div>
            <div style={{ fontSize: "10px", color: "#b8b2aa" }}>Posts to Moltbook autonomously</div>
          </div>
        </div>
        <button onClick={fetchFeed} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px" }}>
          <RefreshCw size={12} color="#b8b2aa" className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* How it works */}
      <div style={{ padding: "12px 16px", background: "#f8f7f4", borderBottom: "1px solid #f0ede8" }}>
        <p style={{ fontSize: "11px", color: "#7a756e", lineHeight: "1.6", margin: 0 }}>
          The SURGE Lens OpenClaw agent monitors new token launches hourly and posts AI-generated investment briefs to the{" "}
          <strong style={{ color: "#0c0b0a" }}>r/aitools</strong> submolt on Moltbook.
        </p>
        <div style={{ display: "flex", gap: "6px", marginTop: "8px", flexWrap: "wrap" }}>
          {["OpenClaw Runtime", "Moltbook API", "Every 1h"].map((tag) => (
            <span key={tag} style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "3px", background: "#e8e3dc", color: "#7a756e" }}>{tag}</span>
          ))}
        </div>
      </div>

      {/* Posts */}
      <div style={{ maxHeight: "400px", overflowY: "auto" }}>
        {loading ? (
          <div style={{ padding: "32px 16px", textAlign: "center", color: "#b8b2aa", fontSize: "12px" }}>
            Loading agent activity…
          </div>
        ) : posts.length === 0 ? (
          <div style={{ padding: "24px 16px" }}>
            <div style={{ textAlign: "center", marginBottom: "16px" }}>
              <Bot size={24} color="#e8e3dc" style={{ margin: "0 auto 8px" }} />
              <p style={{ fontSize: "12px", color: "#b8b2aa", margin: 0 }}>No posts yet</p>
              <p style={{ fontSize: "11px", color: "#d4cfc8", marginTop: "2px" }}>Analyze a token and post it to Moltbook</p>
            </div>
            {/* Sample of what agent posts look like */}
            <div style={{ background: "#f8f7f4", border: "1px solid #e8e3dc", borderRadius: "8px", padding: "12px" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#b8b2aa", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "6px" }}>Sample Agent Post</div>
              <div style={{ fontSize: "11px", color: "#7a756e", lineHeight: "1.6" }}>
                🟠 $TOKEN — Watch | Risk 6/10<br />
                <span style={{ color: "#b8b2aa" }}>AI brief posted to r/aitools on Moltbook with full analysis, metrics, and verdict.</span>
              </div>
            </div>
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id} style={{ padding: "12px 16px", borderBottom: "1px solid #f8f7f4" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#faf9f7")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "#0c0b0a", marginBottom: "4px", lineHeight: "1.4" }}>{post.title}</div>
              {post.content && (
                <p style={{ fontSize: "11px", color: "#7a756e", lineHeight: "1.5", margin: "0 0 6px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {post.content}
                </p>
              )}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "10px", color: "#b8b2aa" }}>
                  {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : "Recently"} · r/{post.submolt ?? "aitools"}
                </span>
                {post.upvotes !== undefined && (
                  <span style={{ fontSize: "10px", color: "#b8b2aa" }}>↑ {post.upvotes}</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div style={{ padding: "10px 16px", borderTop: "1px solid #f0ede8", background: "#faf9f7" }}>
        <a href="https://moltbook.com" target="_blank" rel="noopener noreferrer"
          style={{ fontSize: "11px", fontWeight: 600, color: "#7a756e", textDecoration: "none", display: "flex", alignItems: "center", gap: "4px" }}>
          <Zap size={10} /> View on Moltbook <ExternalLink size={9} />
        </a>
      </div>
    </div>
  );
}
