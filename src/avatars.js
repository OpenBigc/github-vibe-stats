import { readFile } from "node:fs/promises";
import catalog from "../assets/characters.json" with { type: "json" };

const aliases = new Map(catalog.flatMap((bot) => bot.aliases.map((alias) => [alias, bot])));
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const atlas = "https://selinlee.github.io/ai-moe-atlas/zh/chibi/";

export { catalog as characters };

export function findCharacter(name) {
  return aliases.get(name.toLowerCase().replace(/[\s_]+/g, "-"));
}

export function createAvatarLoader({
  includeLocal = !process.env.VERCEL && process.env.VIBE_LOCAL_AVATARS === "1",
} = {}) {
  const cache = new Map();

  async function readAvatar(character) {
    const published = character.rights === "CC-BY-NC-SA-4.0";
    if (!published && !includeLocal) return;
    const folder = published ? "../assets/public/" : "../assets/local/avatars/";
    const png = await readFile(new URL(folder + character.id + ".png", import.meta.url)).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
    if (!png || png.length > 256_000 || !png.subarray(0, 8).equals(signature)) return;

    const attribution = [
      character.name + " front-view chibi",
      ...character.credits.map(({ name, url }) => name + " " + url),
      "Turnaround adaptation: SelinLee / AI Moe Atlas " + atlas,
      "Source: " + character.source,
      character.reference,
      character.licenseUrl ? "License: " + character.licenseUrl : character.rights,
      "Changes: front-view isolation, background removal, and resampling",
    ].filter(Boolean).join("\n");
    return { data: "data:image/png;base64," + png.toString("base64"), attribution };
  }

  return function loadAvatar(character) {
    if (!character) return;
    if (!cache.has(character.id)) cache.set(character.id, readAvatar(character));
    return cache.get(character.id);
  };
}

export function createProfileAvatarLoader(source = process.env.VIBE_PROFILE_AVATAR_SOURCE) {
  const match = source?.match(/^https:\/\/raw\.githubusercontent\.com\/([\w-]+)\/\1\/[\da-f]{40}\/assets\/[\w-]+\.svg$/i);
  const owner = match?.[1].toLowerCase();
  let artwork;

  async function fetchPortrait() {
    const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const svg = await response.text();
    const data = svg.match(/<image\b[^>]*\bdata-avatar="true"[^>]*\bhref="data:image\/png;base64,([\w+/=]+)"[^>]*\/>/)?.[1];
    if (!data || data.length > 342_000) return;
    const png = Buffer.from(data, "base64");
    if (png.subarray(0, 8).equals(signature)) return { data: "data:image/png;base64," + png.toString("base64") };
  }

  return async function loadProfileAvatar(username, character) {
    if (!owner || username.toLowerCase() !== owner || character?.id !== "openai") return;
    artwork ??= fetchPortrait().catch(() => undefined);
    const avatar = await artwork;
    if (!avatar) artwork = undefined;
    return avatar;
  };
}
