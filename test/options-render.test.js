import assert from "node:assert/strict";
import test from "node:test";
import { fields } from "../src/fields.js";
import { parseOptions } from "../src/options.js";
import { renderCard } from "../src/render.js";
import { escapeXml, measure, wrap } from "../src/text.js";

const data = [
  { name: "TypeScript", color: "#3178c6", size: 750 },
  { name: "Python", color: "#3572A5", size: 250 },
  { name: "Shell", color: "#89e051", size: 100 },
];
const options = (type, query = "") => parseOptions(type, new URLSearchParams(query));

test("cards have distinct, small default field sets", () => {
  assert.deepEqual(options("ai-top-langs", "username=OpenBigc").fields.map(({ key }) => key), ["proficient_language"]);
  assert.deepEqual(options("vibe-stats").fields.map(({ key }) => key), ["proficient_language", "favorite_compiler", "programming_paradigm"]);
  assert.deepEqual(options("combined", "username=OpenBigc").fields.map(({ key }) => key), ["proficient_language", "favorite_compiler"]);
});

test("all fields can be selected and overridden, and hiding wins", () => {
  const params = new URLSearchParams({ show_fields: "*", hide_fields: "debugging_strategy,favorite_ide" });
  for (const key of Object.keys(fields)) params.set(key, "Custom " + key);
  const selected = parseOptions("vibe-stats", params).fields;
  assert.deepEqual(selected.map(({ key }) => key), Object.keys(fields).filter((key) => !["debugging_strategy", "favorite_ide"].includes(key)));
  for (const { key, value } of selected) assert.equal(value, params.get(key));
  assert.deepEqual(options("vibe-stats", "show_fields=none").fields, []);
  assert.deepEqual(options("vibe-stats", "hide_fields=*").fields, []);
  assert.deepEqual(options("vibe-stats", "show_fields=code_written_by,code_written_by,bugs_introduced_by").fields.map(({ key }) => key),
    ["code_written_by", "bugs_introduced_by"]);
});

test("invalid options produce input errors and numeric limits are clamped", () => {
  for (const query of ["username=a--b", "username=foo&username=bar", "username=", "username=foo&layout=doughnut",
    "username=foo&hide_title=maybe", "username=foo&show_fields=__proto__", "username=foo&proficient_language=%00",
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
  assert.match(styled, /fill: #ffffff/);
  assert.match(styled, /stroke-opacity="0"/);
  assert.doesNotMatch(styled, /<text class="header"/);
});

test("text is escaped in the title, values, description, and language attributes", () => {
  const attack = '</text><script href="x"> & &#0;';
  const params = new URLSearchParams({
    username: "OpenBigc", custom_title: attack, proficient_language: attack,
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
    custom_title: "W".repeat(120), show_fields: "stack_overflow_replacement", stack_overflow_replacement: amount,
  })));
  assert.match(expanded, /width="520"/);
  assert.ok(Number(expanded.match(/height="(\d+)"/)[1]) > Number(defaults.match(/height="(\d+)"/)[1]));
  assert.ok([...expanded.matchAll(/<text class="header"/g)].length > 1);
});
