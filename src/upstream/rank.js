// Adapted from GitHub Readme Stats' calculateRank.js (MIT). See LICENSE.
const bands = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];
const levels = ["S", "A+", "A", "A-", "B+", "B", "B-", "C+", "C"];

export function calculateRank({ commits, prs, issues, reviews, stars, followers }) {
  const exponential = (value, median) => 1 - 2 ** (-value / median);
  const weighted = 2 * exponential(commits, 250) + 3 * exponential(prs, 50)
    + exponential(issues, 25) + exponential(reviews, 2)
    + 4 * stars / (50 + stars) + followers / (10 + followers);
  const progress = 100 * weighted / 12;
  return { level: levels[bands.findIndex((band) => 100 - progress <= band)], progress };
}
