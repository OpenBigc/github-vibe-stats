// Cache bounds and stale-while-revalidate policy from github-stats-extended (MIT).
export function setCacheHeaders(response, seconds) {
  response.setHeader(
    "Cache-Control",
    "public, max-age=" + seconds + ", s-maxage=" + seconds + ", stale-while-revalidate=86400",
  );
}
