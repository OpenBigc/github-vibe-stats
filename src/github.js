import { CardError } from "./errors.js";

const ENDPOINT = "https://api.github.com/graphql";
const RATE_LIMIT_MESSAGE = /rate.limit|abuse detection/i;

// Public, owned, non-fork repositories, following the upstream language query.
const repositoriesQuery = (includeActivity) => `
  query PublicRepositoryLanguages($login: String!, $after: String) {
    user(login: $login) {
      repositories(
        ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100, after: $after
      ) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id${includeActivity ? "\n          stargazerCount" : ""}
          languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
            pageInfo { hasNextPage endCursor }
            edges { size node { name color } }
          }
        }
      }
    }
  }
`;
const activityQuery = `
  query PublicProfileActivity($login: String!, $prs: String!, $issues: String!) {
    user(login: $login) {
      login
      followers { totalCount }
      contributionsCollection {
        commits: commitContributionsByRepository(maxRepositories: 100) {
          repository { nameWithOwner visibility }
          contributions { totalCount }
        }
        pullRequests: pullRequestContributionsByRepository(maxRepositories: 100) {
          repository { nameWithOwner visibility }
        }
        issues: issueContributionsByRepository(maxRepositories: 100) {
          repository { nameWithOwner visibility }
        }
        reviews: pullRequestReviewContributionsByRepository(maxRepositories: 100) {
          repository { nameWithOwner visibility }
          contributions { totalCount }
        }
      }
    }
    prs: search(query: $prs, type: ISSUE, first: 1) { issueCount }
    issues: search(query: $issues, type: ISSUE, first: 1) { issueCount }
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
  return new CardError(502, "GitHub data unavailable");
}

export function createGitHubFetcher({
  includeActivity = false,
  token = process.env.GITHUB_TOKEN,
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  const repoQuery = repositoriesQuery(includeActivity);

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

  async function fetchActivity(username, signal) {
    const filter = `author:${username} is:public`;
    const { user, prs, issues } = await graphql(activityQuery, {
      login: username, prs: `${filter} is:pr`, issues: `${filter} is:issue`,
    }, signal);
    if (user === null) throw new CardError(404, "GitHub user not found");
    if (!user?.contributionsCollection || typeof user.login !== "string") throw githubUnavailable();

    const owner = user.login.toLowerCase() + "/";
    const repos = new Set();
    const counts = {};
    for (const key of ["commits", "pullRequests", "issues", "reviews"]) {
      const entries = user.contributionsCollection[key];
      if (!Array.isArray(entries)) throw githubUnavailable();
      counts[key] = 0;
      for (const entry of entries) {
        const repo = entry.repository;
        if (repo?.visibility !== "PUBLIC") continue;
        const name = repo.nameWithOwner.toLowerCase();
        if (!name.startsWith(owner)) repos.add(name);
        counts[key] += entry.contributions?.totalCount ?? 0;
      }
    }
    const followers = user.followers?.totalCount;
    if (![prs?.issueCount, issues?.issueCount, followers].every(Number.isSafeInteger)) throw githubUnavailable();
    return {
      commits: counts.commits, reviews: counts.reviews, prs: prs.issueCount,
      issues: issues.issueCount, followers, contributedTo: repos.size,
    };
  }

  return async function fetchGitHubData(username) {
    if (!token) throw new CardError(503, "GitHub credentials unavailable");
    const signal = AbortSignal.timeout(12_000);
    const totals = new Map();
    let stars = 0;

    const getRepositories = async (after) => {
      const data = await graphql(repoQuery, { login: username, after }, signal);
      if (data.user === null && after === null) throw new CardError(404, "GitHub user not found");
      return data.user?.repositories;
    };

    const collectRepositories = async () => visitPages(await getRepositories(null), getRepositories, async (page) => {
      if (!Array.isArray(page.nodes)) throw githubUnavailable();
      for (const repo of page.nodes) {
        if (includeActivity) {
          if (!Number.isSafeInteger(repo?.stargazerCount)) throw githubUnavailable();
          stars += repo.stargazerCount;
        }
        const getLanguages = async (after) => {
          const data = await graphql(languagesQuery, { id: repo.id, after }, signal);
          if (data.node?.visibility !== "PUBLIC") throw githubUnavailable();
          return data.node.languages;
        };
        await visitPages(repo?.languages, getLanguages, (languages) => addLanguages(totals, languages));
      }
    });

    const [, activity] = await Promise.all([
      collectRepositories(), includeActivity ? fetchActivity(username, signal) : undefined,
    ]);
    const languages = [...totals.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name, "en"));
    return includeActivity ? { languages, activity: { ...activity, stars } } : languages;
  };
}
