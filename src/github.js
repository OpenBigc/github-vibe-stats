import { CardError } from "./errors.js";

const ENDPOINT = "https://api.github.com/graphql";
const RATE_LIMIT_MESSAGE = /rate.limit|abuse detection/i;

// Public, owned, non-fork repositories, following the upstream language query.
const repositoriesQuery = `
  query PublicRepositoryLanguages($login: String!, $after: String) {
    user(login: $login) {
      repositories(
        ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100, after: $after
      ) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
            pageInfo { hasNextPage endCursor }
            edges { size node { name color } }
          }
        }
      }
    }
  }
`;
const languagesQuery = `
  query RemainingRepositoryLanguages($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository {
        visibility
        languages(first: 100, after: $after, orderBy: { field: SIZE, direction: DESC }) {
          pageInfo { hasNextPage endCursor }
          edges { size node { name color } }
        }
      }
    }
  }
`;

function retryDelay(headers, now) {
  const retryAfter = headers.get("retry-after");
  if (/^\d+$/.test(retryAfter ?? "")) return Math.max(1, Number(retryAfter));
  const date = Date.parse(retryAfter);
  if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - now()) / 1000));
  const reset = Number(headers.get("x-ratelimit-reset"));
  if (headers.get("x-ratelimit-remaining") === "0" && reset > now() / 1000) {
    return Math.ceil(reset - now() / 1000);
  }
  return 60;
}

function githubUnavailable() {
  return new CardError(502, "GitHub language data unavailable");
}

export function createGitHubFetcher({
  token = process.env.GITHUB_TOKEN,
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  async function graphql(query, variables, signal) {
    let response;
    let payload;
    try {
      response = await fetchImpl(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "github-vibe-stats",
        },
        body: JSON.stringify({ query, variables }),
        signal,
      });
      payload = await response.json().catch(() => null);
    } catch {
      throw githubUnavailable();
    }
    const errors = Array.isArray(payload?.errors) ? payload.errors : [];
    if (
      response.status === 429 ||
      (response.status === 403 && (response.headers.get("x-ratelimit-remaining") === "0" ||
        response.headers.has("retry-after") || RATE_LIMIT_MESSAGE.test(payload?.message ?? ""))) ||
      errors.some((error) => error?.type === "RATE_LIMITED" || RATE_LIMIT_MESSAGE.test(error?.message ?? ""))
    ) {
      throw new CardError(429, "GitHub rate limit reached", retryDelay(response.headers, now));
    }
    if (response.status === 401) throw new CardError(503, "GitHub credentials unavailable");
    if (errors.some((error) => error?.type === "NOT_FOUND" && error.path?.[0] === "user")) {
      throw new CardError(404, "GitHub user not found");
    }
    if (!response.ok || errors.length || !payload?.data || (payload.errors && !Array.isArray(payload.errors))) {
      throw githubUnavailable();
    }
    return payload.data;
  }

  function addLanguages(totals, languages) {
    if (!Array.isArray(languages?.edges)) throw githubUnavailable();
    for (const edge of languages.edges) {
      const name = edge?.node?.name;
      if (typeof name !== "string" || !name || !Number.isSafeInteger(edge.size) || edge.size < 1) continue;
      const color = /^#[a-f\d]{6}$/i.test(edge.node.color ?? "") ? edge.node.color : "#858585";
      const existing = totals.get(name);
      totals.set(name, { name, color: existing?.color ?? color, size: (existing?.size ?? 0) + edge.size });
    }
  }

  async function visitPages(firstPage, getPage, visit) {
    let page = firstPage;
    const seen = new Set();
    for (;;) {
      if (typeof page?.pageInfo?.hasNextPage !== "boolean") throw githubUnavailable();
      await visit(page);
      if (!page.pageInfo.hasNextPage) return;
      const cursor = page.pageInfo.endCursor;
      if (typeof cursor !== "string" || !cursor || seen.has(cursor)) throw githubUnavailable();
      seen.add(cursor);
      page = await getPage(cursor);
    }
  }

  return async function fetchLanguages(username) {
    if (!token) throw new CardError(503, "GitHub credentials unavailable");
    const signal = AbortSignal.timeout(12_000);
    const totals = new Map();

    const getRepositories = async (after) => {
      const data = await graphql(repositoriesQuery, { login: username, after }, signal);
      if (data.user === null && after === null) throw new CardError(404, "GitHub user not found");
      return data.user?.repositories;
    };

    await visitPages(await getRepositories(null), getRepositories, async (page) => {
      if (!Array.isArray(page.nodes)) throw githubUnavailable();
      for (const repo of page.nodes) {
        const getLanguages = async (after) => {
          const data = await graphql(languagesQuery, { id: repo.id, after }, signal);
          if (data.node?.visibility !== "PUBLIC") throw githubUnavailable();
          return data.node.languages;
        };
        await visitPages(repo?.languages, getLanguages, (languages) => addLanguages(totals, languages));
      }
    });

    return [...totals.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name, "en"));
  };
}
