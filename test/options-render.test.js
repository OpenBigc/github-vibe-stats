import assert from "node:assert/strict";
import test from "node:test";
import { characters } from "../src/avatars.js";
import { parseOptions } from "../src/options.js";
import { renderCard } from "../src/render.js";
import { escapeXml, measure, wrap } from "../src/text.js";

const data = [
  { name: "TypeScript", color: "#3178c6", size: 750 },
  { name: "Python", color: "#3572A5", size: 250 },
  { name: "Shell", color: "#89e051", size: 100 },
];
const options = (type, query = "") => parseOptions(type, new URLSearchParams(query));

test("all routes share the two fields and compact language layout", () => {
  for (const route of ["vibe-stats", "ai-top-langs", "combined"]) {
    const card = options(route, "username=OpenBigc&show_fields=debugging_strategy&favorite_compiler=AI");
    assert.equal(card.layout, "compact");
    assert.equal(card.title, "GitHub Vibe Stats");
    assert.equal(card.showAvatar, true);
    assert.deepEqual(card.fields.map(({ key, value }) => [key, value]), [
      ["proficient_language", "Natural Language"], ["most_used_ai", "Claude"],
    ]);
  }
});

test("aliases normalize to the same character and unknown AI names remain available", () => {
  for (const character of characters) {
    for (const alias of character.aliases) {
      const params = new URLSearchParams({ most_used_ai: alias.replaceAll("-", " ").toUpperCase() });
      const card = parseOptions("vibe-stats", params);
      assert.equal(card.character.id, character.id);
      assert.equal(card.fields[1].value, character.name);
    }
  }
  const custom = options("vibe-stats", "most_used_ai=Local+Model&proficient_language=Mandarin&show_avatar=false");
  assert.equal(custom.character, undefined);
  assert.equal(custom.showAvatar, false);
  assert.deepEqual(custom.fields.map(({ value }) => value), ["Mandarin", "Local Model"]);
  assert.equal(options("vibe-stats", "most_used_ai=chatgpt").fields[1].value, "GPT");
});

test("invalid options produce input errors and numeric limits are clamped", () => {
  for (const query of ["username=a--b", "username=foo&username=bar", "username=", "username=foo&layout=doughnut",
    "username=foo&hide_title=maybe", "username=foo&show_avatar=maybe", "username=foo&proficient_language=%00",
    "username=foo&most_used_ai=claude&most_used_ai=gpt", "username=foo&most_used_ai=" + "a".repeat(81),
    "username=foo&langs_count=2x", "username=foo&custom_title=" + "a".repeat(121)]) {
    assert.throws(() => options("combined", query), { status: 400 });
  }
  assert.equal(options("combined", "username=user&langs_count=500&cache_seconds=0").langsCount, 20);
  assert.equal(options("combined", "username=user&langs_count=500&cache_seconds=0").cacheSeconds, 14400);
  assert.equal(options("combined", "username=user&cache_seconds=2000000").cacheSeconds, 864000);
});

test("all language layouts show shares with a denominator based on displayed languages", () => {
  for (const layout of ["normal", "compact", "pie", "donut", "donut-vertical"]) {
    const svg = renderCard(options("combined", "username=OpenBigc&langs_count=2&layout=" + layout), data);
    assert.deepEqual([...svg.matchAll(/data-language="([^"]+)"/g)].map((match) => match[1]), ["TypeScript", "Python"]);
    assert.match(svg, />75\.00%</);
    assert.match(svg, />25\.00%</);
    assert.match(svg, /data-field="proficient_language"[\s\S]*Natural Language/);
    assert.doesNotMatch(svg, /data-language="Natural Language"/);
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
  const svg = renderCard(options("combined", "username=OpenBigc&layout=pie&langs_count=1"), data);
  assert.match(svg, />100\.00%</);
  assert.match(svg, /<circle .*r="45"/);
});

test("renders empty real data as an empty state with the requested humor", () => {
  const svg = renderCard(options("ai-top-langs", "username=OpenBigc"), []);
  assert.match(svg, /No public languages/);
  assert.match(svg, /Natural Language/);
  assert.doesNotMatch(svg, /data-language=|NaN/);
});

test("standalone rendering ignores repository data", () => {
  assert.equal(renderCard(options("vibe-stats"), data), renderCard(options("vibe-stats")));
});

test("theme colors, overrides, gradients, and hidden title/border are applied", () => {
  const dark = renderCard(options("vibe-stats", "theme=github_dark"));
  assert.match(dark, /fill="#0d1117"/i);
  const styled = renderCard(options("vibe-stats", "title_color=abcdef&text_color=ffffff&bg_color=30,102030,405060&hide_title=true&hide_border=true"));
  assert.match(styled, /linearGradient[^>]*rotate\(30/);
  assert.match(styled, /stop-color="#405060"/);
  assert.match(styled, /fill: #abcdef/);
  assert.match(styled, /fill="#ffffff"/);
  assert.match(styled, /stroke-opacity="0"/);
  assert.doesNotMatch(styled, /<text class="header"/);
});

test("text is escaped in the title, values, description, and language attributes", () => {
  const attack = '</text><script href="x"> & &#0;';
  const params = new URLSearchParams({
    username: "OpenBigc", custom_title: attack, proficient_language: attack, most_used_ai: attack,
    theme: "__proto__", title_color: 'red; } @import "attacker"',
    bg_color: '0)" onload="evil,123456,654321',
  });
  const sample = [{ name: attack, color: "#3178c6", size: 1 }];
  const svg = renderCard(parseOptions("combined", params), sample);
  assert.ok(svg.includes(escapeXml(attack)));
  assert.doesNotMatch(svg, /<script|@import| onload=|&#0;/);
  assert.match(svg, /fill="#fffefe"/);
  assert.equal(escapeXml("👨‍💻 \u0000"), "👨‍💻 �");
});

test("long titles and wide multilingual values wrap on grapheme boundaries", () => {
  const part = "👨‍💻漢字";
  const amount = part.repeat(22);
  const lines = wrap(amount, 160, 13);
  assert.equal(lines.join(""), amount);
  assert.ok(lines.every((line) => measure(line, 13) <= 160));
  const defaults = renderCard(options("vibe-stats"));
  const expanded = renderCard(parseOptions("vibe-stats", new URLSearchParams({
    custom_title: "W".repeat(120), proficient_language: amount,
  })));
  assert.match(expanded, /width="520"/);
  assert.ok(Number(expanded.match(/height="(\d+)"/)[1]) > Number(defaults.match(/height="(\d+)"/)[1]));
  assert.ok([...expanded.matchAll(/<text class="header"/g)].length > 1);
});

test("the avatar spans the right column and the language chart ends before it", () => {
  const card = options("vibe-stats", "username=OpenBigc&most_used_ai=deepseek");
  const svg = renderCard(card, data, { data: "data:image/png;base64,aGVsbG8=", attribution: "Rights <here>" });
  assert.match(svg, /<metadata>Rights &lt;here&gt;<\/metadata>/);
  assert.match(svg, /data-field="most_used_ai"[\s\S]*Most Used Languages[\s\S]*data-language="TypeScript"/);
  const [, avatarX, avatarY, avatarSize] = svg.match(/<image data-avatar="true" x="(\d+)" y="(\d+)" width="(\d+)"/).map(Number);
  const [, barX, barY, barWidth] = svg.match(/<clipPath id="language-bar"><rect x="(\d+)" y="(\d+)" width="(\d+)"/).map(Number);
  assert.ok(barX + barWidth < avatarX);
  assert.ok(avatarY < barY && barY + 8 < avatarY + avatarSize);
  assert.ok(avatarSize > 132);
  assert.match(svg, /href="data:image\/png;base64,aGVsbG8="/);
  assert.doesNotMatch(renderCard({ ...card, showAvatar: false }, data, { data: "data:image/png;base64,aGVsbG8=", attribution: "Rights" }), /<image|<metadata/);
});
