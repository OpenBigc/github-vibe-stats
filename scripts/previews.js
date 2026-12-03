import { writeFile } from "node:fs/promises";
import { createGitHubFetcher } from "../src/github.js";
import { parseOptions } from "../src/options.js";
import { renderCard } from "../src/render.js";

const username = process.argv[2] ?? "OpenBigc";
const data = await createGitHubFetcher()(username);
if (!data.length) throw new Error("The preview account has no public languages");

const previews = [
  ["ai-top-langs-light", "ai-top-langs", { username, layout: "compact" }],
  ["vibe-stats-dark", "vibe-stats", { theme: "dark_github" }],
  ["combined-light", "combined", { username }],
  ["combined-dark", "combined", { username, theme: "dark_github" }],
];
await Promise.all(previews.map(([name, type, params]) => {
  const svg = renderCard(parseOptions(type, new URLSearchParams(params)), data);
  return writeFile(new URL("../previews/" + name + ".svg", import.meta.url), svg + "\n");
}));
