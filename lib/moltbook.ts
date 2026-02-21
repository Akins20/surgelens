const MOLTBOOK_BASE = "https://www.moltbook.com/api/v1";

// Number words sorted longest-first so "seventeen" matches before "seven"
const NUM_WORDS: [string, number][] = [
  ["thousand", 1000], ["hundred", 100],
  ["nineteen", 19], ["eighteen", 18], ["seventeen", 17], ["sixteen", 16],
  ["fifteen", 15], ["fourteen", 14], ["thirteen", 13], ["twelve", 12],
  ["eleven", 11], ["seventy", 70], ["eighty", 80], ["ninety", 90],
  ["twenty", 20], ["thirty", 30], ["forty", 40], ["fifty", 50], ["sixty", 60],
  ["ten", 10], ["zero", 0], ["one", 1], ["two", 2], ["three", 3], ["four", 4],
  ["five", 5], ["six", 6], ["seven", 7], ["eight", 8], ["nine", 9],
];

// Build regex per word: each letter can be repeated (handles "thirrttyy" → "thirty")
const NUM_REGEXES: [RegExp, number][] = NUM_WORDS.map(([word, val]) => [
  new RegExp("^" + word.split("").map((c) => `${c}+`).join("")),
  val,
]);

function solveChallenge(challengeText: string): string {
  // Strip all non-letters, lowercase — handles spaces/punctuation inserted mid-word
  let remaining = challengeText.replace(/[^a-zA-Z]/g, "").toLowerCase();
  const values: number[] = [];

  while (remaining.length > 0) {
    let matched = false;
    for (const [re, val] of NUM_REGEXES) {
      const m = remaining.match(re);
      if (m) {
        values.push(val);
        remaining = remaining.slice(m[0].length);
        matched = true;
        break;
      }
    }
    if (!matched) remaining = remaining.slice(1);
  }

  return values.reduce((a, b) => a + b, 0).toFixed(2);
}

export async function verifyPost(
  verificationCode: string,
  challengeText: string,
  apiKey: string
): Promise<boolean> {
  try {
    const answer = solveChallenge(challengeText);
    const res = await fetch(`${MOLTBOOK_BASE}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ verification_code: verificationCode, answer }),
    });
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}

export async function postToMoltbook(
  apiKey: string,
  title: string,
  content: string,
  submoltName = "crypto"
): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const res = await fetch(`${MOLTBOOK_BASE}/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ submolt_name: submoltName, title, content }),
    });

    if (!res.ok) {
      const err = await res.text();
      return { success: false, error: `HTTP ${res.status}: ${err}` };
    }

    const data = await res.json();
    const post = data.post;

    // Auto-verify if challenge present
    if (post?.verification?.verification_code && post?.verification?.challenge_text) {
      await verifyPost(
        post.verification.verification_code,
        post.verification.challenge_text,
        apiKey
      );
    }

    return { success: true, id: post?.id };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

export async function fetchAgentPosts(apiKey: string, limit = 10) {
  try {
    const meRes = await fetch(`${MOLTBOOK_BASE}/agents/me`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const me = await meRes.json();
    const agentId = me.agent?.id;
    const agentName = me.agent?.name ?? me.agent?.username;

    // Try agent's own posts endpoint first
    const ownRes = await fetch(`${MOLTBOOK_BASE}/agents/me/posts?limit=${limit}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (ownRes.ok) {
      const ownData = await ownRes.json();
      const ownPosts = ownData.posts ?? ownData;
      if (Array.isArray(ownPosts) && ownPosts.length > 0) return ownPosts.slice(0, limit);
    }

    // Fall back: query both relevant submolts and filter by agent
    const [cryptoRes, ocRes] = await Promise.all([
      fetch(`${MOLTBOOK_BASE}/posts?sort=new&limit=100&submolt_name=crypto`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      fetch(`${MOLTBOOK_BASE}/posts?sort=new&limit=50&submolt_name=openclaw-explorers`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
    ]);
    const [cryptoData, ocData] = await Promise.all([cryptoRes.json(), ocRes.json()]);
    const allPosts = [...(cryptoData.posts ?? []), ...(ocData.posts ?? [])];
    const posts = allPosts
      .filter((p: { author_id?: string; author?: string }) =>
        (agentId && p.author_id === agentId) ||
        (agentName && p.author === agentName)
      )
      .sort((a: { created_at?: string }, b: { created_at?: string }) =>
        new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
      )
      .slice(0, limit);
    return posts;
  } catch {
    return [];
  }
}
