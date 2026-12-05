import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { characters, createAvatarLoader } from "../src/avatars.js";
import { createGitHubFetcher } from "../src/github.js";
import { parseOptions } from "../src/options.js";
import { renderCard } from "../src/render.js";

const args = process.argv.slice(2);
const local = args.includes("--local");
const username = args.find((arg) => arg !== "--local") ?? "OpenBigc";
const data = await createGitHubFetcher()(username);
assert.ok(data.length, "The preview account has no public languages");
const output = new URL(local ? "../assets/local/cards/" : "../previews/", import.meta.url);
const loadAvatar = createAvatarLoader({ includeLocal: local });

for (const [scheme, theme] of [["light", "default"], ["dark", "dark_github"]]) {
  await mkdir(new URL(scheme + "/", output), { recursive: true });
  for (const character of characters) {
    const options = parseOptions("vibe-stats", new URLSearchParams({ username, theme, most_used_ai: character.id }));
    const avatar = await loadAvatar(character);
    if (local) assert.ok(avatar, "Missing local avatar for " + character.name);
    const svg = renderCard(options, data, avatar);
    await writeFile(new URL(scheme + "/" + character.id + ".svg", output), svg + "\n");
  }
}

if (local) {
  const rows = characters.map(({ id, name }) =>
    `<section><img alt="${name} light" src="light/${id}.svg"><img alt="${name} dark" src="dark/${id}.svg"></section>`,
  ).join("\n");
  await writeFile(new URL("index.html", output), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>GitHub Vibe Stats</title>
<style>
  body { margin: 0; padding: 20px; background: #e8ebee; display: grid; grid-template-columns: repeat(4, max-content); gap: 20px; }
  section { display: grid; gap: 14px; }
  img { width: 350px; height: auto; display: block; }
</style>
${rows}
</html>`);
}
