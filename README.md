# GitHub Vibe Stats

**I speak natural language. AI speaks the rest.**

SVG cards for your GitHub profile README. Keep the real language breakdown and add a few self-reported details about how you code with AI.

[![Tests](https://github.com/OpenBigc/github-vibe-stats/actions/workflows/test.yml/badge.svg)](https://github.com/OpenBigc/github-vibe-stats/actions/workflows/test.yml)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FOpenBigc%2Fgithub-vibe-stats&project-name=github-vibe-stats&env=GITHUB_TOKEN&envDescription=GitHub%20token%20with%20read%20access%20to%20public%20repositories&envLink=https%3A%2F%2Fgithub.com%2FOpenBigc%2Fgithub-vibe-stats%23deploy-to-vercel)

## Preview

| Light | Dark |
| --- | --- |
| ![Combined card with real OpenBigc language data in the default theme](previews/combined-light.svg) | ![Combined card with real OpenBigc language data in GitHub Dark](previews/combined-dark.svg) |
| ![Compact most used languages card in the default theme](previews/ai-top-langs-light.svg) | ![Standalone GitHub Vibe Stats card in GitHub Dark](previews/vibe-stats-dark.svg) |

## Cards

| Endpoint | Default content | GitHub username required |
| --- | --- | --- |
| `/api/ai-top-langs` | Language breakdown and Most Proficient Language | Yes |
| `/api/vibe-stats` | Most Proficient Language, Favorite Compiler, and Programming Paradigm | Optional |
| `/api/combined` | Compact language breakdown, Most Proficient Language, and Favorite Compiler | Yes |

Language percentages are based on the GitHub-reported bytes in the selected top languages across the user's public, owned, non-fork repositories. Each share uses the sum of the languages displayed by the card. The playful fields sit outside that calculation and describe whatever you choose to put on the card.

## README examples

Replace `YOUR-DEPLOYMENT` with your Vercel project hostname and `OpenBigc` with your GitHub login.

**Compact language card**

```markdown
![Most used languages](https://YOUR-DEPLOYMENT.vercel.app/api/ai-top-langs?username=OpenBigc&layout=compact&langs_count=6&hide_border=true)
```

**Standalone card with custom fields**

```markdown
![My vibe stats](https://YOUR-DEPLOYMENT.vercel.app/api/vibe-stats?show_fields=code_written_by,bugs_introduced_by,debugging_strategy&debugging_strategy=Ask%20with%20a%20screenshot&theme=tokyonight)
```

**Combined donut card**

```markdown
![Languages and vibe stats](https://YOUR-DEPLOYMENT.vercel.app/api/combined?username=OpenBigc&layout=donut&theme=radical&custom_title=How%20I%20Code&show_fields=proficient_language,favorite_ide&favorite_ide=Whatever%20has%20a%20chat%20box)
```

**All playful fields**

```markdown
![My AI coding profile](https://YOUR-DEPLOYMENT.vercel.app/api/vibe-stats?show_fields=*&hide_fields=code_review_strategy)
```

**Switch themes with the reader's GitHub color scheme**

```html
<picture>
  <source media="(prefers-color-scheme: dark)"
          srcset="https://YOUR-DEPLOYMENT.vercel.app/api/combined?username=OpenBigc&amp;theme=github_dark">
  <img alt="GitHub languages and vibe stats"
       src="https://YOUR-DEPLOYMENT.vercel.app/api/combined?username=OpenBigc&amp;theme=default">
</picture>
```

## API options

| Parameter | Values |
| --- | --- |
| `username` | GitHub login, required for cards with language data |
| `theme` | A [GitHub Stats theme](src/upstream/themes.js), such as `default`, `dark`, `github_dark`, `github_dark_dimmed`, `tokyonight`, `dracula`, or `radical` |
| `layout` | `normal`, `compact`, `donut`, `donut-vertical`, or `pie`. The language card defaults to `normal` and the combined card defaults to `compact`. |
| `langs_count` | 1–20. Defaults to 5 in `normal` and `donut` and to 6 in other layouts. |
| `hide_border`, `hide_title` | `true` or `false` |
| `custom_title` | Up to 120 Unicode code points |
| `title_color`, `text_color`, `border_color` | Hex RGB or RGBA, for example `c9d1d9` |
| `bg_color` | Hex RGB/RGBA or a gradient of the form `angle,stop,stop`, for example `30,0d1117,21262d` |
| `cache_seconds` | Response cache lifetime in seconds. Defaults to 36,000 (10 hours). Clamped to 14,400–864,000. |
| `show_fields` | Comma-separated field keys in display order, `*` for all, or `none` for an empty list |
| `hide_fields` | Comma-separated field keys to remove after selection, or `*` to hide all |

URL-encode spaces and reserved characters. For example, use `%23` for a literal `#`. Unknown theme names use the default theme. Invalid color overrides use the selected theme's color. A custom field value changes the text of a selected field. Select fields outside the default set with `show_fields`.

| Field key | Label | Default |
| --- | --- | --- |
| `proficient_language` | Most Proficient Language | Natural Language |
| `favorite_compiler` | Favorite Compiler | AI |
| `programming_paradigm` | Programming Paradigm | Vibe Coding |
| `debugging_strategy` | Debugging Strategy | Ask AI Again |
| `code_written_by` | Code Written By | AI |
| `bugs_introduced_by` | Bugs Introduced By | Me |
| `favorite_ide` | Favorite IDE | Chat Window |
| `stack_overflow_replacement` | Stack Overflow Replacement | LLM |
| `primary_skill` | Primary Skill | Prompt Engineering |
| `code_review_strategy` | Code Review Strategy | Looks Good to Me |

Each field accepts up to 160 Unicode code points. Empty values use their defaults. Long titles and values wrap to fit the SVG.

## Deploy to Vercel

Use the deployment button and set `GITHUB_TOKEN` in the project environment. Use a GitHub personal access token with read access to public repositories. The language routes use the authenticated GitHub GraphQL API, and the standalone card works without a token. The token stays in the server environment.

After deployment, verify all three endpoints with a GitHub account that owns at least one public repository with detected code.

```sh
npm run smoke -- https://YOUR-DEPLOYMENT.vercel.app OpenBigc
```

## Run locally

Use Node.js 22 and npm. Copy `.env.example` to `.env` and set `GITHUB_TOKEN` for language cards.

```sh
npm ci
npm test
npm start
```

In a second terminal, run the live API check.

```sh
npm run smoke -- http://127.0.0.1:3000 OpenBigc
```

Unit and HTTP integration tests use fixtures and run without credentials. To refresh the committed SVG previews using real data, run `npm run previews -- OpenBigc` with `GITHUB_TOKEN` set in the environment.

## API behavior

All three endpoints support `GET` and `HEAD`. Responses are SVG, including error cards. Invalid input returns `400`, an unknown GitHub account returns `404`, and GitHub rate limits return `429` with `Retry-After` when cached data is unavailable. Errors use `Cache-Control: no-store`.

Successful SVG responses use HTTP caching. Warm server instances also cache language data per username for an hour, share concurrent lookups, and can reuse data up to 24 hours old during GitHub API failures. Stale responses include `X-Vibe-Data: stale` and cache for 60 seconds.

## Credits and license

MIT licensed. The theme catalog and cache conventions come from [github-stats-extended](https://github.com/stats-organization/github-stats-extended/tree/efe757c2fd2f4fdc60f026ad9d00655df3d549bf). The card frame, theme override behavior, and language byte aggregation are adapted from [GitHub Readme Stats](https://github.com/anuraghazra/github-readme-stats/tree/54a7985aeefda00d5eadb55b80c17c7f976c37d2). [License and upstream copyright notice](LICENSE).
