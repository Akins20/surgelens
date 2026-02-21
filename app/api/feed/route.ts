import { NextResponse } from "next/server";

const MOLTBOOK_BASE = "https://www.moltbook.com/api/v1";
const CORS = { "Access-Control-Allow-Origin": "*" };

export async function GET() {
  try {
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ posts: [] }, { headers: CORS });
    }

    const res = await fetch(`${MOLTBOOK_BASE}/agents/me/posts?limit=10`, {
      headers: { "Authorization": `Bearer ${apiKey}` },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      return NextResponse.json({ posts: [] }, { headers: CORS });
    }

    const data = await res.json();
    return NextResponse.json({ posts: data.posts ?? data ?? [] }, { headers: CORS });
  } catch {
    return NextResponse.json({ posts: [] }, { headers: CORS });
  }
}
