# GitHub Vibe Stats

[English](README.md) | [简体中文](README.zh-CN.md)

SVG cards for your GitHub profile. Show your most proficient language, your self-reported most used AI, and the real language breakdown of your public repositories.

[![Tests](https://github.com/OpenBigc/github-vibe-stats/actions/workflows/test.yml/badge.svg)](https://github.com/OpenBigc/github-vibe-stats/actions/workflows/test.yml)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FOpenBigc%2Fgithub-vibe-stats&project-name=github-vibe-stats&env=GITHUB_TOKEN&envDescription=GitHub%20token%20with%20read%20access%20to%20public%20repositories&envLink=https%3A%2F%2Fgithub.com%2FOpenBigc%2Fgithub-vibe-stats%23deploy-to-vercel)

## Quick start

Paste this into your GitHub profile README and replace `YOUR-GITHUB-USERNAME` with your GitHub username. The hosted API updates the language data. You can use it without deploying a server or creating a token.

```markdown
![GitHub Vibe Stats](https://github-vibe-stats.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&most_used_ai=deepseek)
```

Change `most_used_ai` to your preferred AI. Use `/api/profile` in place of `/api/vibe-stats` for a wide card that also shows GitHub activity and rank.

## Preview

![DeepSeek on the light theme](previews/light/deepseek.svg)

![DeepSeek on the dark theme](previews/dark/deepseek.svg)

The cards show real GitHub language data. The other public previews show the AI name, with the character artwork linked in the table. Local import produces avatar cards for all seven characters in both themes.

| AI | Accepted names | Light card | Dark card | Artwork |
| --- | --- | --- | --- | --- |
| GPT | `gpt`, `chatgpt`, `openai`, `codex` | [Light](previews/light/openai.svg) | [Dark](previews/dark/openai.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#openai), local import |
| Claude | `claude`, `claude-code`, `anthropic` | [Light](previews/light/claude.svg) | [Dark](previews/dark/claude.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#claude), local import |
| DeepSeek | `deepseek`, `deep-seek` | [Light](previews/light/deepseek.svg) | [Dark](previews/dark/deepseek.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#deepseek), bundled |
| Gemini | `gemini`, `google-gemini` | [Light](previews/light/gemini.svg) | [Dark](previews/dark/gemini.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#gemini), local import |
| Kimi | `kimi`, `moonshot`, `moonshot-ai` | [Light](previews/light/kimi.svg) | [Dark](previews/dark/kimi.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#kimi), local import |
| Qwen | `qwen`, `tongyi`, `tongyi-qianwen` | [Light](previews/light/qwen.svg) | [Dark](previews/dark/qwen.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#qwen), local import |
| GLM | `glm`, `zhipu`, `zhipu-ai`, `z-ai` | [Light](previews/light/glm.svg) | [Dark](previews/dark/glm.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#glm), local import |

## Set up with an agent

Copy the prompt below and fill in your username and most used AI.

```text
Add GitHub Vibe Stats to my GitHub profile README.
Project: https://github.com/OpenBigc/github-vibe-stats
GitHub username: YOUR-GITHUB-USERNAME
Most used AI: YOUR-MOST-USED-AI
Hosted API: https://github-vibe-stats.vercel.app/api/vibe-stats

1. Read the project README. Use my GitHub access to find the public
   YOUR-GITHUB-USERNAME/YOUR-GITHUB-USERNAME profile repository and its
   default branch. Create the public profile repository if it is missing.
2. Use the hosted API with my username and most_used_ai as query parameters.
   URL-encode the values and embed the live SVG URL directly in the README.
3. Check that the endpoint returns HTTP 200 and an SVG card with my chosen AI
   and language breakdown or the expected empty state.
4. Update the profile README, creating README.md if needed. Replace an existing
   Vibe Stats card or add it once alongside any existing stats. Preserve the rest.
   Commit and push the update, or open a PR if the default branch is protected.
5. Verify the rendered README and report the profile URL, the commit or PR,
   and the live card URL.
```

## Embed a card

Use `/api/vibe-stats` for new embeds. The `/api/ai-top-langs` and `/api/combined` routes also render the card.

```markdown
![GitHub Vibe Stats](https://github-vibe-stats.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&most_used_ai=claude&theme=default)
```

Show the bundled DeepSeek avatar in the reader's preferred color scheme.

```html
<picture>
  <source media="(prefers-color-scheme: dark)"
          srcset="https://github-vibe-stats.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&amp;most_used_ai=deepseek&amp;theme=dark_github">
  <img alt="GitHub Vibe Stats"
       src="https://github-vibe-stats.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&amp;most_used_ai=deepseek&amp;theme=default">
</picture>
```

```markdown
![GitHub Vibe Stats](https://github-vibe-stats.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&most_used_ai=Claude%20Code&show_avatar=false&langs_count=5&hide_border=true)
```

## API options

| Parameter | Default and accepted values |
| --- | --- |
| `username` | GitHub login. On `/api/vibe-stats`, omit this to show the profile fields alone. All other routes require a username. |
| `most_used_ai` | `Claude`. Accepts the aliases above or a custom display name of up to 80 Unicode code points. Aliases are case-insensitive and accept spaces, hyphens, or underscores between words. |
| `proficient_language` | `Natural Language`. Up to 160 Unicode code points. |
| `show_avatar` | `true`. Set `false` for a text-only card. With `true`, the avatar appears when the matching artwork is available on the server. |
| `theme` | `default`. See the [GitHub Stats theme list](src/upstream/themes.js) for choices including `dark_github`, `github_dark`, `tokyonight`, and `dracula`. |
| `layout` | `compact`. Also accepts `normal`, `donut`, `donut-vertical`, and `pie`. |
| `langs_count` | `6` for `compact`, `donut-vertical`, and `pie`; `5` for other layouts. Clamped to 1–20. |
| `hide_border`, `hide_title` | `false`. Set `true` to hide the border or title. |
| `custom_title` | `GitHub Vibe Stats`. Up to 120 Unicode code points. |
| `title_color`, `text_color`, `border_color` | Hex RGB or RGBA, such as `c9d1d9`. |
| `bg_color` | Hex RGB/RGBA or a gradient such as `30,0d1117,21262d`. |
| `cache_seconds` | 36,000 seconds. Clamped to 14,400–864,000. |

GitHub reports language bytes for the user's public, owned, non-fork repositories. The card sums bytes by language and calculates each share using the total bytes of the displayed languages. The `most_used_ai` and `proficient_language` fields display user-provided values. Custom AI names and unavailable avatars use text only.

All routes support `GET` and `HEAD`. Errors return SVG with their HTTP status and `Cache-Control: no-store`. When GitHub reaches its rate limit, the app can serve previously cached language data, or return `429` with `Retry-After`.

## Deploy to Vercel

For optional self-hosting, use the deploy button and set `GITHUB_TOKEN` to a GitHub token with read access to public repositories. The deployment includes the DeepSeek avatar. The other six avatars are available through local import.

```sh
npm run smoke -- https://YOUR-DEPLOYMENT.vercel.app YOUR-GITHUB-USERNAME
```

## Run locally

Use Node.js 22. Copy `.env.example` to `.env` and set `GITHUB_TOKEN` for real language data.

```sh
npm ci
npm test
npm start
```

### Import the full avatar set locally

Use Python 3.12 with the image processing requirements. The script verifies each downloaded sheet against the Atlas manifest, isolates the leftmost connected full-body figure, removes the white background, and writes a 240 × 240 transparent PNG. The source sheets, six local-only crops, and combined contact sheet are stored under the ignored `assets/local/` directory.

```sh
python -m pip install -r scripts/requirements-assets.txt
python scripts/prepare-avatars.py --local
```

Set `VIBE_LOCAL_AVATARS=1` in `.env` and restart the local server to use all seven avatars. For previews, pass your GitHub token in the environment or keep it in `.env`.

```sh
node --env-file-if-exists=.env scripts/previews.js YOUR-GITHUB-USERNAME --local
node scripts/smoke.js http://127.0.0.1:3000 YOUR-GITHUB-USERNAME --local
```

Open `assets/local/cards/index.html` to see the actual SVG cards in both themes and `assets/local/avatars-all.png` to inspect the individual crops. Running the preview script without `--local` regenerates the public README previews.

## Sources

- SelinLee created the chibi turnaround sheets. [AI Moe Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/)
- ZipZipPipe designed the GPT character. [Original artwork](https://www.pixiv.net/artworks/148186519)
- The SVG frame and language aggregation come from [GitHub Readme Stats](https://github.com/anuraghazra/github-readme-stats/tree/54a7985aeefda00d5eadb55b80c17c7f976c37d2).
- The themes and cache rules come from [github-stats-extended](https://github.com/stats-organization/github-stats-extended/tree/efe757c2fd2f4fdc60f026ad9d00655df3d549bf).

[Code license](LICENSE) | [Artwork credits and licenses](assets/LICENSE-ARTWORK.md)
