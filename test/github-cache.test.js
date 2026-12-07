import assert from "node:assert/strict";
import test from "node:test";
import { CardError } from "../src/errors.js";
import { createGitHubFetcher } from "../src/github.js";
import { createLanguageCache } from "../src/language-cache.js";

const pageInfo = (cursor) => ({ hasNextPage: Boolean(cursor), endCursor: cursor ?? null });
const languages = (entries, cursor) => ({
  edges: entries.map(([name, size, color]) => ({ size, node: { name, color } })),
  pageInfo: pageInfo(cursor),
});
const repos = (nodes, cursor) => ({ data: { user: { repositories: { nodes, pageInfo: pageInfo(cursor) } } } });

test("GraphQL requests only public owned non-forks and paginates repositories and languages", async () => {
  const calls = [];
  const responses = [
    repos([{ id: "repo1", languages: languages([["Python", 25, "#3572A5"], ["JavaScript", 20, "#f1e05a"]], "lang-next") }], "repo-next"),
    { data: { node: { visibility: "PUBLIC", languages: languages([["Rust", 10, "invalid"], ["__proto__", 4, null]]) } } },
    repos([{ id: "repo2", languages: languages([["JavaScript", 40, "#f1e05a"], ["Empty", 0, null]]) }]),
  ];
  const fetchLanguages = createGitHubFetcher({
    token: "test-token",
    fetchImpl: async (url, request) => {
      calls.push(JSON.parse(request.body));
      assert.equal(url, "https://api.github.com/graphql");
      assert.equal(request.method, "POST");
      assert.equal(request.headers.Authorization, "Bearer test-token");
      assert.ok(request.signal instanceof AbortSignal);
      return Response.json(responses[calls.length - 1]);
    },
  });

  assert.deepEqual(await fetchLanguages("OpenBigc"), [
    { name: "JavaScript", color: "#f1e05a", size: 60 },
    { name: "Python", color: "#3572A5", size: 25 },
    { name: "Rust", color: "#858585", size: 10 },
    { name: "__proto__", color: "#858585", size: 4 },
  ]);
  assert.match(calls[0].query, /ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false/);
  assert.deepEqual(calls.map(({ variables }) => variables), [
    { login: "OpenBigc", after: null }, { id: "repo1", after: "lang-next" }, { login: "OpenBigc", after: "repo-next" },
  ]);
});

test("GitHub errors map to stable statuses and retry times", async () => {
  const run = (response) => createGitHubFetcher({
    token: "test-token", now: () => 100_000, fetchImpl: async () => response,
  })("unknown");
  await assert.rejects(run(Response.json({ errors: [{ type: "NOT_FOUND", path: ["user"] }] })), { status: 404 });
  await assert.rejects(run(Response.json({ errors: [{ type: "RATE_LIMITED" }] }, {
    headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "175" },
  })), { status: 429, retryAfter: 75 });
  await assert.rejects(run(Response.json({ message: "You have exceeded a secondary rate limit" }, {
    status: 403, headers: { "retry-after": "120" },
  })), { status: 429, retryAfter: 120 });
  await assert.rejects(run(Response.json({ errors: [{ type: "RATE_LIMITED" }] }, {
    headers: { "x-ratelimit-remaining": "1", "x-ratelimit-reset": "3700" },
  })), { status: 429, retryAfter: 60 });
  await assert.rejects(run(Response.json({ message: "Bad credentials" }, { status: 401 })), { status: 503 });
  await assert.rejects(run(new Response("unexpected", { status: 502 })), { status: 502 });
  await assert.rejects(run(Response.json({ errors: {} })), { status: 502 });
  await assert.rejects(run(Response.json({ data: { user: { repositories: {} } } })), { status: 502 });
  await assert.rejects(createGitHubFetcher({ token: "" })("any"), { status: 503 });
});

test("profile aggregates public activity without counting private contribution groups", async () => {
  const group = (nameWithOwner, visibility, totalCount) => ({
    repository: { nameWithOwner, visibility }, contributions: { totalCount },
  });
  const own = group("OpenBigc/own", "PUBLIC", 7);
  const shared = group("someone/project", "PUBLIC", 5);
  const hidden = group("someone/private", "PRIVATE", 12);
  const get = createGitHubFetcher({
    token: "test-token", includeActivity: true,
    fetchImpl: async (_url, request) => {
      const { query, variables } = JSON.parse(request.body);
      if (query.includes("PublicRepositoryLanguages")) {
        assert.match(query, /stargazerCount/);
        return Response.json(repos([{ stargazerCount: 43, languages: languages([["Rust", 50, "#dea584"]]) }]));
      }
      assert.equal(variables.prs, "author:OpenBigc is:public is:pr");
      assert.equal(variables.issues, "author:OpenBigc is:public is:issue");
      return Response.json({ data: {
        user: { login: "OPENBIGC", followers: { totalCount: 3 }, contributionsCollection: {
          commits: [own, shared, hidden], pullRequests: [shared, hidden], issues: [], reviews: [],
        } },
        prs: { issueCount: 2 }, issues: { issueCount: 1 },
      } });
    },
  });
  assert.deepEqual(await get("OpenBigc"), {
    languages: [{ name: "Rust", color: "#dea584", size: 50 }],
    activity: { stars: 43, commits: 12, prs: 2, issues: 1, contributedTo: 1, reviews: 0, followers: 3 },
  });
});

test("the cache coalesces case-insensitive requests and refreshes after expiry", async () => {
  let time = 0;
  const calls = [];
  const get = createLanguageCache(async (user) => {
    calls.push(user);
    return [time];
  }, { now: () => time, freshFor: 100, serveFor: 500 });
  const [first, second] = await Promise.all([get("OpenBigc"), get("openbigc")]);
  assert.deepEqual(first, { data: [0], stale: false });
  assert.deepEqual(second, first);
  time = 50;
  assert.deepEqual(await get("OPENBIGC"), first);
  time = 100;
  assert.deepEqual(await get("openbigc"), { data: [100], stale: false });
  assert.deepEqual(calls, ["OpenBigc", "openbigc"]);
});

test("cached data remains available during a rate limit; new users wait for reset", async () => {
  let time = 0;
  let calls = 0;
  let fail = false;
  const get = createLanguageCache(async () => {
    calls++;
    if (fail) throw new CardError(429, "Rate limited", 10);
    return ["cached"];
  }, { now: () => time, freshFor: 100, serveFor: 2000 });

  await get("first");
  time = 120;
  fail = true;
  assert.deepEqual(await get("first"), { data: ["cached"], stale: true });
  assert.deepEqual(await get("first"), { data: ["cached"], stale: true });
  await assert.rejects(get("second"), { status: 429, retryAfter: 10 });
  assert.equal(calls, 2);
  time = 2500;
  await assert.rejects(get("first"), { status: 429 });
  fail = false;
  time = 10_120;
  assert.deepEqual(await get("second"), { data: ["cached"], stale: false });
  assert.equal(calls, 3);
});

test("a confirmed missing user clears stale data before subsequent failures", async () => {
  let time = 0;
  let failure;
  const get = createLanguageCache(async () => {
    if (failure) throw new CardError(failure, "Unavailable");
    return ["cached"];
  }, { now: () => time, freshFor: 100, serveFor: 500 });
  await get("account");
  time = 100;
  failure = 404;
  await assert.rejects(get("account"), { status: 404 });
  failure = 502;
  await assert.rejects(get("account"), { status: 502 });
});
