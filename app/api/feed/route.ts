import { NextResponse } from "next/server";
import { fetchAgentPosts } from "@/lib/moltbook";

const CORS = { "Access-Control-Allow-Origin": "*" };

export async function GET() {
  try {
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) return NextResponse.json({ posts: [] }, { headers: CORS });

    const posts = await fetchAgentPosts(apiKey, 10);
    return NextResponse.json({ posts }, { headers: CORS });
  } catch {
    return NextResponse.json({ posts: [] }, { headers: CORS });
  }
}
