import assert from "node:assert/strict";
import { characters } from "../src/avatars.js";

const args = process.argv.slice(2);
const [base = "http://127.0.0.1:3000", username = "OpenBigc"] = args.filter((arg) => arg !== "--local");
const local = args.includes("--local");
const distributions = new Map();

async function check(card, params, expected, avatar) {
  const url = new URL("/api/" + card, base);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  const svg = await response.text();
  assert.equal(response.status, 200, card + " returned " + response.status + ": " + svg.slice(0, 350));
  assert.match(response.headers.get("content-type") ?? "", /^image\/svg\+xml\b/);
  assert.match(response.headers.get("cache-control") ?? "", /\bmax-age=\d+/);
  assert.match(svg, /Most Proficient Language/);
  assert.match(svg, /Natural Language/);
  assert.ok(svg.includes('<text x="25"') && svg.includes(">" + expected + "</text>"));
  assert.equal(svg.includes("data:image/png;base64,"), avatar);
  assert.doesNotMatch(svg, /Favorite Compiler|Debugging Strategy|data-language="Natural Language"/);
  const languages = [...svg.matchAll(/data-language="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(languages.length > 0);
  assert.match(svg, /Most Used Languages/);
  assert.match(svg, /\d+\.\d{2}%/);
  console.log([card, expected, response.status, avatar ? "avatar" : "text", languages.join(", ")].join(" | "));
  return languages;
}

for (const card of ["vibe-stats", "ai-top-langs", "combined"]) {
  const params = { username, layout: "compact", langs_count: 6, most_used_ai: "deepseek" };
  distributions.set(card, await check(card, params, "DeepSeek", true));
}
assert.deepEqual(distributions.get("vibe-stats"), distributions.get("ai-top-langs"));
assert.deepEqual(distributions.get("vibe-stats"), distributions.get("combined"));

for (const { id, name, licenseUrl } of characters) {
  await check("vibe-stats", { username, most_used_ai: id, theme: "dark_github" }, name, local || Boolean(licenseUrl));
}
await check("vibe-stats", { username, most_used_ai: "deepseek", show_avatar: false }, "DeepSeek", false);
