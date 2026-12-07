import { CardError } from "./errors.js";
import { createAvatarLoader, createProfileAvatarLoader } from "./avatars.js";
import { createGitHubFetcher } from "./github.js";
import { createLanguageCache } from "./language-cache.js";
import { parseOptions } from "./options.js";
import { renderCard, renderError } from "./render.js";
import { setCacheHeaders } from "./upstream/cache-headers.js";

const getGitHubLanguages = createLanguageCache(createGitHubFetcher());
const getGitHubProfile = createLanguageCache(createGitHubFetcher({ includeActivity: true }));
const getAvatar = createAvatarLoader();
const getProfileAvatar = createProfileAvatarLoader();
const defaultColors = parseOptions("vibe-stats", new URLSearchParams()).colors;
const MAX_URL_LENGTH = 8192;

export function createHandler(type, {
  getLanguages = getGitHubLanguages,
  getProfile = getGitHubProfile,
  loadAvatar = getAvatar,
  loadProfileAvatar = getProfileAvatar,
} = {}) {
  const profile = type === "profile";
  return async function handle(request, response) {
    response.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Security-Policy", "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");

    let options;
    let svg;
    try {
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.setHeader("Allow", "GET, HEAD");
        throw new CardError(405, "Method not allowed");
      }
      const url = request.url ?? "";
      if (url.length > MAX_URL_LENGTH) throw new CardError(414, "Request URL too long");
      const query = url.indexOf("?");
      options = parseOptions(type, new URLSearchParams(query === -1 ? "" : url.slice(query + 1)));
      const accountData = profile ? getProfile(options.username) : options.layout ? getLanguages(options.username) : {};
      const avatarData = async () => {
        if (!options.showAvatar) return;
        const portrait = profile ? await loadProfileAvatar(options.username, options.character) : undefined;
        return portrait ?? loadAvatar(options.character);
      };
      const [{ data, stale }, avatar] = await Promise.all([
        accountData, avatarData(),
      ]);
      svg = profile ? renderCard(options, data.languages, avatar, data.activity) : renderCard(options, data, avatar);
      if (stale) {
        response.setHeader("X-Vibe-Data", "stale");
        response.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
      } else {
        setCacheHeaders(response, options.cacheSeconds);
      }
      response.statusCode = 200;
    } catch (error) {
      const failure = error instanceof CardError ? error : new CardError(500, "Card unavailable");
      response.statusCode = failure.status;
      response.setHeader("Cache-Control", "no-store");
      if (failure.retryAfter) response.setHeader("Retry-After", String(failure.retryAfter));
      svg = renderError(failure.message, options?.colors ?? defaultColors);
    }

    response.setHeader("Content-Length", Buffer.byteLength(svg));
    response.end(request.method === "HEAD" ? undefined : svg);
  };
}
