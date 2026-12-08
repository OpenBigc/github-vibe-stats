import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { CardError } from "../src/errors.js";
import { createHandler } from "../src/handler.js";
import standalone from "../api/vibe-stats.js";

const sample = [
  { name: "JavaScript", color: "#f1e05a", size: 600 },
  { name: "Python", color: "#3572A5", size: 400 },
];

async function serverFor(t, handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  return "http://127.0.0.1:" + server.address().port;
}

test("both language endpoints return embeddable SVG with real-data shares in the mock", async (t) => {
  const getLanguages = async (username) => {
    assert.equal(username, "OpenBigc");
    return { data: sample, stale: false };
  };
  const handlers = Object.fromEntries(["ai-top-langs", "combined"].map((type) => [
    "/api/" + type, createHandler(type, { getLanguages }),
  ]));
  const url = await serverFor(t, (req, res) => handlers[req.url.split("?")[0]](req, res));
  for (const path of Object.keys(handlers)) {
    const response = await fetch(url + path + "?username=OpenBigc&cache_seconds=60000");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/svg+xml; charset=utf-8");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.match(response.headers.get("content-security-policy"), /default-src 'none'/);
    assert.equal(response.headers.get("cache-control"), "public, max-age=60000, s-maxage=60000, stale-while-revalidate=86400");
    const svg = await response.text();
    assert.match(svg, /JavaScript[\s\S]*60\.00%/);
    assert.match(svg, /Python[\s\S]*40\.00%/);
    assert.match(svg, /data-field="proficient_language"/);
    assert.doesNotMatch(svg, /data-language="Natural Language"/);
  }
});

test("standalone endpoint works without a GitHub user or token and supports HEAD", async (t) => {
  const url = await serverFor(t, standalone);
  const link = url + "/api/vibe-stats?most_used_ai=claude-code&proficient_language=Mandarin&show_avatar=false";
  const response = await fetch(link);
  assert.equal(response.status, 200);
  const svg = await response.text();
  assert.match(svg, /Mandarin[\s\S]*Claude/);
  assert.doesNotMatch(svg, /Favorite Compiler|data-language=|<image/);
  const head = await fetch(link, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-length"), response.headers.get("content-length"));
  assert.equal(await head.text(), "");
});

test("vibe-stats uses real language data when a user is supplied and embeds only available artwork", async (t) => {
  const url = await serverFor(t, createHandler("vibe-stats", {
    getLanguages: async () => ({ data: sample, stale: false }),
  }));
  const path = url + "/api/vibe-stats?username=OpenBigc&most_used_ai=";
  const publicCard = await fetch(path + "deepseek");
  assert.equal(publicCard.status, 200);
  assert.match(publicCard.headers.get("content-security-policy"), /img-src data:/);
  const svg = await publicCard.text();
  assert.match(svg, /Most Used Languages[\s\S]*data-language="JavaScript"/);
  assert.match(svg, /href="data:image\/png;base64,iVBORw0KGgo/);
  assert.match(svg, /creativecommons.org\/licenses\/by-nc-sa\/4.0/);
  assert.doesNotMatch(await (await fetch(path + "deepseek&show_avatar=false")).text(), /<image|<metadata/);
  assert.doesNotMatch(await (await fetch(path + "unlisted")).text(), /<image|<metadata/);
});

test("malformed inputs and unsupported methods return uncached SVG errors", async (t) => {
  let calls = 0;
  const url = await serverFor(t, createHandler("ai-top-langs", {
    getLanguages: async () => { calls++; return { data: sample }; },
  }));
  const inputs = [
    ["/api/ai-top-langs", undefined, 400, "username is required"],
    ["/api/ai-top-langs?username=a&username=b", undefined, 400, "Invalid username"],
    ["/api/ai-top-langs?extra=" + "x".repeat(8300), undefined, 414, "Request URL too long"],
    ["/api/ai-top-langs?username=a", { method: "POST" }, 405, "Method not allowed"],
  ];
  for (const [path, options, status, message] of inputs) {
    const response = await fetch(url + path, options);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    if (status === 405) assert.equal(response.headers.get("allow"), "GET, HEAD");
    assert.ok((await response.text()).includes(message));
  }
  assert.equal(calls, 0);
});

test("profile combines GitHub activity and languages with a right-side portrait", async (t) => {
  const url = await serverFor(t, createHandler("profile", {
    getProfile: async (username) => {
      assert.equal(username, "OpenBigc");
      return { data: { languages: sample, activity: {
        stars: 933, commits: 212, prs: 8, issues: 4, contributedTo: 5, reviews: 0, followers: 5,
      } } };
    },
    loadProfileAvatar: async () => ({ data: "data:image/png;base64,aGVsbG8=" }),
  }));
  const response = await fetch(url + "/api/profile?username=OpenBigc&most_used_ai=gpt&hide_title=true");
  assert.equal(response.status, 200);
  const svg = await response.text();
  assert.match(svg, /<svg[^>]+width="832"/);
  assert.doesNotMatch(svg, /<text class="header"/);
  assert.equal([...svg.matchAll(/<path aria-hidden="true" fill="#4c71f2"/g)].length, 5);
  assert.match(svg, /data-stat="commits"[^\n]+>212<\/text>/);
  assert.match(svg, /data-rank="B"/);
  assert.doesNotMatch(svg, />Rank<\/text>/);
  assert.match(svg, /font-size="14" font-weight="700" fill="#2f80ed"[^>]*>Most Used Language<\/text>/);
  assert.match(svg, /font-size="14" font-weight="700" fill="#2f80ed"[^>]*>Most Used AI<\/text>/);
  assert.doesNotMatch(svg, /Most Proficient Language|>Most Used Languages<\/text>/);
  assert.match(svg, /data-language="JavaScript"[^\n]*>[\s\S]*60\.00%/);
  const [, width] = svg.match(/<clipPath id="language-bar"><rect x="25" y="\d+" width="(\d+)"/);
  const [, avatarX] = svg.match(/<image data-avatar="true" x="(\d+)"/);
  assert.ok(25 + Number(width) <= Number(avatarX));
  assert.equal((await fetch(url + "/api/profile")).status, 400);
});

test("stale data has a short cache lifetime and rate limits signal a retry", async (t) => {
  const url = await serverFor(t, createHandler("combined", {
    getLanguages: async (username) => {
      if (username === "limited") throw new CardError(429, "GitHub rate limit reached", 60);
      return { data: sample, stale: true };
    },
  }));
  const stale = await fetch(url + "/api/combined?username=OpenBigc");
  assert.equal(stale.status, 200);
  assert.equal(stale.headers.get("x-vibe-data"), "stale");
  assert.match(stale.headers.get("cache-control"), /s-maxage=60/);
  assert.match(await stale.text(), /data-language="JavaScript"/);

  const limited = await fetch(url + "/api/combined?username=limited");
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "60");
  assert.equal(limited.headers.get("cache-control"), "no-store");
  assert.match(await limited.text(), /GitHub rate limit reached/);
});
