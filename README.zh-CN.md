# GitHub Vibe Stats

[English](README.md) | [简体中文](README.zh-CN.md)

为 GitHub 个人主页生成 SVG 卡片，展示最擅长的语言、自填的常用 AI，以及公开仓库的真实编程语言分布。

[![测试](https://github.com/OpenBigc/github-vibe-stats/actions/workflows/test.yml/badge.svg)](https://github.com/OpenBigc/github-vibe-stats/actions/workflows/test.yml)
[![部署到 Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FOpenBigc%2Fgithub-vibe-stats&project-name=github-vibe-stats&env=GITHUB_TOKEN&envDescription=GitHub%20token%20with%20read%20access%20to%20public%20repositories&envLink=https%3A%2F%2Fgithub.com%2FOpenBigc%2Fgithub-vibe-stats%23deploy-to-vercel)

## 预览

| 浅色 | 深色 |
| --- | --- |
| ![DeepSeek 浅色卡片](previews/light/deepseek.svg) | ![DeepSeek 深色卡片](previews/dark/deepseek.svg) |

预览使用真实 GitHub 语言数据。其他公开预览显示 AI 名称，角色原图可从表中查看。本地导入后可生成全部七个带头像的角色卡片，支持浅色和深色主题。

| AI | 参数别名 | 浅色卡片 | 深色卡片 | 素材 |
| --- | --- | --- | --- | --- |
| GPT | `gpt`、`chatgpt`、`openai`、`codex` | [查看](previews/light/openai.svg) | [查看](previews/dark/openai.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#openai)，本地导入 |
| Claude | `claude`、`claude-code`、`anthropic` | [查看](previews/light/claude.svg) | [查看](previews/dark/claude.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#claude)，本地导入 |
| DeepSeek | `deepseek`、`deep-seek` | [查看](previews/light/deepseek.svg) | [查看](previews/dark/deepseek.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#deepseek)，随项目提供，限非商用 |
| Gemini | `gemini`、`google-gemini` | [查看](previews/light/gemini.svg) | [查看](previews/dark/gemini.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#gemini)，本地导入 |
| Kimi | `kimi`、`moonshot`、`moonshot-ai` | [查看](previews/light/kimi.svg) | [查看](previews/dark/kimi.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#kimi)，本地导入 |
| Qwen | `qwen`、`tongyi`、`tongyi-qianwen` | [查看](previews/light/qwen.svg) | [查看](previews/dark/qwen.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#qwen)，本地导入 |
| GLM | `glm`、`zhipu`、`zhipu-ai`、`z-ai` | [查看](previews/light/glm.svg) | [查看](previews/dark/glm.svg) | [Atlas](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#glm)，本地导入 |

## 让 Agent 配置 GitHub 主页

复制下方指令，填入三个值后发给你的 Agent。部署地址填 `none` 时，Agent 会用当前 GitHub 数据生成静态 SVG。

```text
请把 GitHub Vibe Stats 卡片加到我的 GitHub 个人主页 README。
项目地址：https://github.com/OpenBigc/github-vibe-stats
GitHub 用户名：YOUR-GITHUB-USERNAME
最常用的 AI：YOUR-MOST-USED-AI
部署地址：YOUR-DEPLOYMENT-URL 或 none

1. 阅读项目 README。使用我的 GitHub 权限找到公开的个人主页仓库
   YOUR-GITHUB-USERNAME/YOUR-GITHUB-USERNAME，确认默认分支。
   如果该仓库不存在，请创建同名的公开仓库。
2. 如果我提供了部署地址，使用该地址的 /api/vibe-stats 接口，
   传入我的 username 和 most_used_ai，并对参数值做 URL 编码。
   如果我填写 none，按项目说明启动本地服务，请求同一个接口，
   把生成的 SVG 保存到主页仓库的 assets/github-vibe-stats.svg。
   在 README 中引用线上地址或本地 SVG 的相对路径。凭据仅放在环境变量中。
3. 确认接口返回 HTTP 200 和 SVG 卡片，检查所选 AI 和语言分布
   或预期的空状态。按项目的素材使用条件发布图片，并保留所需署名。
4. 更新个人主页 README，缺少 README.md 时创建。已有 Vibe Stats 卡片
   则替换，否则在已有统计附近添加一次。保留 README 的其他内容。提交并推送，
   如果默认分支受保护，则创建 PR。
5. 验证渲染后的 README，告诉我主页地址、提交或 PR 链接，
   以及卡片使用的是线上接口还是静态 SVG。
```

## 嵌入卡片

将 `YOUR-DEPLOYMENT` 替换为你的 Vercel 项目名，将 `YOUR-GITHUB-USERNAME` 替换为你的 GitHub 用户名。新卡片使用 `/api/vibe-stats`，原有的 `/api/ai-top-langs` 和 `/api/combined` 也能生成同一张卡片。

```markdown
![GitHub Vibe Stats](https://YOUR-DEPLOYMENT.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&most_used_ai=claude&theme=default)
```

用 `<picture>` 跟随访问者的深浅色偏好。

```html
<picture>
  <source media="(prefers-color-scheme: dark)"
          srcset="https://YOUR-DEPLOYMENT.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&amp;most_used_ai=deepseek&amp;theme=dark_github">
  <img alt="GitHub Vibe Stats"
       src="https://YOUR-DEPLOYMENT.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&amp;most_used_ai=deepseek&amp;theme=default">
</picture>
```

```markdown
![GitHub Vibe Stats](https://YOUR-DEPLOYMENT.vercel.app/api/vibe-stats?username=YOUR-GITHUB-USERNAME&most_used_ai=Claude%20Code&show_avatar=false&langs_count=5&hide_border=true)
```

## API 参数

| 参数 | 默认值和可选值 |
| --- | --- |
| `username` | GitHub 用户名。`/api/vibe-stats` 可省略此参数，此时只显示个人字段。两个旧接口都要求提供用户名。 |
| `most_used_ai` | `Claude`。支持上表的别名，也可填写最多 80 个 Unicode 码点的自定义名称。别名不区分大小写，词间可用空格、连字符或下划线。 |
| `proficient_language` | `Natural Language`。最多 160 个 Unicode 码点。 |
| `show_avatar` | `true`。服务器有对应素材时显示角色图。设为 `false` 可隐藏角色图。 |
| `theme` | `default`。可选 `dark_github`、`github_dark`、`tokyonight`、`dracula` 等。见 [GitHub Stats 主题列表](src/upstream/themes.js)。 |
| `layout` | `compact`。也支持 `normal`、`donut`、`donut-vertical`、`pie`。 |
| `langs_count` | `compact`、`donut-vertical`、`pie` 默认 6 种，其余布局默认 5 种。取值范围为 1–20。 |
| `hide_border`、`hide_title` | `false`。设为 `true` 隐藏边框或标题。 |
| `custom_title` | `GitHub Vibe Stats`。最多 120 个 Unicode 码点。 |
| `title_color`、`text_color`、`border_color` | 十六进制 RGB 或 RGBA，例如 `c9d1d9`。 |
| `bg_color` | 十六进制 RGB、RGBA 或渐变，例如 `30,0d1117,21262d`。 |
| `cache_seconds` | 默认 36,000 秒，取值范围为 14,400–864,000 秒。 |

卡片汇总该用户拥有的公开非 Fork 仓库中的语言字节数，并按卡片上显示的语言计算百分比。`most_used_ai` 和 `proficient_language` 显示用户填写的内容。自定义 AI 名称或缺少对应头像时显示文字。

所有接口支持 `GET` 和 `HEAD`。错误响应包含对应的 HTTP 状态码、SVG 和 `Cache-Control: no-store`。GitHub 限流时会尝试使用缓存数据，否则返回 `429` 和 `Retry-After`。

## 部署到 Vercel

点击文档顶部的部署按钮，并将 `GITHUB_TOKEN` 设置为可读取公开仓库的 GitHub 令牌。公开部署自带 DeepSeek 头像，适用 CC BY-NC-SA 4.0，限非商用。其余六个头像可在本地导入。

```sh
npm run smoke -- https://YOUR-DEPLOYMENT.vercel.app YOUR-GITHUB-USERNAME
```

## 本地运行

使用 Node.js 22。将 `.env.example` 复制为 `.env`，填写 `GITHUB_TOKEN` 以读取真实语言数据。

```sh
npm ci
npm test
npm start
```

### 本地导入全部角色

使用 Python 3.12 安装图像处理依赖。脚本校验下载文件，裁出最左侧的正面全身形象，去除白底后输出 240 × 240 的透明 PNG。三视图原图、六个本地头像和合览图保存在 Git 与 Vercel 均忽略的 `assets/local/` 目录。

```sh
python -m pip install -r scripts/requirements-assets.txt
python scripts/prepare-avatars.py --local
```

在 `.env` 中设置 `VIBE_LOCAL_AVATARS=1` 并重启本地服务，即可使用全部七个角色。生成预览时，可从 `.env` 或环境变量读取 GitHub 令牌。

```sh
node --env-file-if-exists=.env scripts/previews.js YOUR-GITHUB-USERNAME --local
node scripts/smoke.js http://127.0.0.1:3000 YOUR-GITHUB-USERNAME --local
```

打开 `assets/local/cards/index.html` 查看深浅色 SVG 卡片，打开 `assets/local/avatars-all.png` 检查角色裁切效果。执行预览脚本时省略 `--local`，可重新生成公开 README 的预览图。

## 许可证与署名

代码采用 [MIT 许可证](LICENSE)。PNG 及 SVG 内嵌角色图适用各自的素材条件，三视图来自 SelinLee 的 AI Moe Atlas。[逐件素材许可证及署名](assets/LICENSE-ARTWORK.md) [AI Moe Atlas 项目](https://github.com/selinlee/ai-moe-atlas)

GPT 角色由 ZipZipPipe 设计，Q 版三视图由 SelinLee 制作。头像从三视图中裁取正面并去除背景。原作者要求署名和非商用。[原画及作者使用条件](https://www.pixiv.net/artworks/148186519) [AI Moe Atlas 三视图与来源](https://selinlee.github.io/ai-moe-atlas/zh/chibi/#openai)

主题与缓存规则来自 github-stats-extended。SVG 卡片框架和语言统计方式参考 GitHub Readme Stats。[github-stats-extended](https://github.com/stats-organization/github-stats-extended/tree/efe757c2fd2f4fdc60f026ad9d00655df3d549bf) [GitHub Readme Stats](https://github.com/anuraghazra/github-readme-stats/tree/54a7985aeefda00d5eadb55b80c17c7f976c37d2)
