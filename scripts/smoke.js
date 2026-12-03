import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const username = process.argv[3] ?? "OpenBigc";
const endpoints = {
  "ai-top-langs": { username, layout: "compact", langs_count: 6 },
  "vibe-stats": { theme: "github_dark", debugging_strategy: "One more prompt", show_fields: "debugging_strategy" },
  combined: { username, theme: "github_dark", layout: "donut", hide_fields: "favorite_compiler" },
};
const distributions = new Map();

for (const [card, params] of Object.entries(endpoints)) {
  const url = new URL("/api/" + card, base);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  const svg = await response.text();
  assert.equal(response.status, 200, card + " returned " + response.status + ": " + svg.slice(0, 350));
  assert.match(response.headers.get("content-type") ?? "", /^image\/svg\+xml\b/);
  assert.match(response.headers.get("cache-control") ?? "", /\bmax-age=\d+/);
  if (card === "vibe-stats") {
    assert.match(svg, /One more prompt/);
    assert.doesNotMatch(svg, /data-language=|Most Proficient Language/);
    console.log(card + " " + response.status + " (custom field)");
    continue;
  }
  const languages = [...svg.matchAll(/data-language="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(languages.length > 0);
  assert.ok(!languages.includes("Natural Language"));
  assert.match(svg, /Most Proficient Language/);
  assert.match(svg, /Natural Language/);
  assert.doesNotMatch(svg, /Favorite Compiler/);
  assert.match(svg, /\d+\.\d{2}%/);
  distributions.set(card, languages);
  console.log(card + " " + response.status + " (" + languages.join(", ") + ")");
}
assert.deepEqual(distributions.get("ai-top-langs").slice(0, 5), distributions.get("combined"));
