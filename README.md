# Levi Feng

An English-language static blog. Posts are Markdown files, the homepage illustration is generated SVG, and search runs in the browser. Fonts, interface scripts, styles, and math assets are served locally. The live site uses Umami Cloud for pageview statistics.

## Read and edit

Open `dist/index.html` in a browser after a local build. The prebuilt copy works offline. On a machine with Node.js 24 and pnpm 11.25.0, these commands start a development preview from the project root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Visit [the preview](http://127.0.0.1:4176/). Save a post and refresh the tab to see changes. Stop with Ctrl+C. If packages are already installed, `node scripts/preview.mjs` works directly. After changing the build scripts themselves, restart the preview process.

- Edit `site.json` for the name, introduction, and optional GitHub login, email, or canonical URL. Only use details you want readers to see. An empty URL uses the address supplied by GitHub Pages.
- Edit `about.md` for your bio.
- Create `posts/my-first-post.md` to write a post. Use lowercase ASCII letters, digits, and hyphens for its filename. The filename sets its permanent link. Keep private notes in the ignored `drafts/` directory.
- Use `node scripts/build.mjs` to regenerate `dist` without running a server. Generated output is replaced on each build. Edit the source files instead of the output.

## Post template

```markdown
---
title: "A question about attention"
date: 2026-12-12
summary: "What can three small vectors tell us about a language model?"
category: Machine Learning
cover: network
draft: true
---

Write the opening paragraph here.

## The example

Inline math uses $x^2$. Place display equations between two lines of $$.
```

Remove `draft: true` when ready. A draft inside `posts/` is omitted from the site but its source is still public if committed to a public repository. The date controls sorting, not scheduling.

Choose `network`, `hill`, `gradient`, `chip`, or `layers` for a built-in cover. For a custom cover, put a file in `public/images/` and set `cover: images/my-cover.webp`. Use `![An accessible description](../images/my-cover.webp)` inside a post. Use fenced code blocks with a language name for highlighting. Two or more second-level headings generate a table of contents.

## Interactive experiments

Put any of these markers in its own paragraph with a blank line on each side. The reader can drag the slider, use arrow keys, or reset the experiment. Each instance runs independently, including multiple copies in one post.

| Markdown | What the reader can explore |
| --- | --- |
| `[experiment:softmax]` | Change temperature and compare the probabilities of four fixed logits. |
| `[experiment:gradient-descent]` | Follow eight iterations on $L(x)=x^2$ starting at 4. Try learning rates of 0.25, 0.75, 1, and 1.25. |
| `[experiment:hill]` | Vary the width of a Gaussian hill. The original `[hill-demo]` marker still works. |

Run `pnpm examples` and open `dist-examples/experiments.html` to try all three without publishing a post. To add a component, register its controls and text fallback in `scripts/experiments.mjs` and its drawing function in `public/experiments.js`. Markdown cannot run arbitrary scripts.

## Sharing and search metadata

Production builds create 1200 × 630 PNG previews under `dist-live/share/` automatically, including `share/posts/my-first-post.png` for each article. The images use the same Geist fonts and terrain as the home page. Share the article URL. The page includes Open Graph and social card tags, plus structured data for search engines.

The `date` field records publication. The most recent Git commit for the Markdown file supplies the modification date in Shanghai time. To specify the last substantial edit yourself, add `updated: 2026-12-15` to the front matter. It must be on or after the publication date. Later dates appear beside the byline and in the sitemap. Without Git history or a specified edit, the build uses the publication date.

The About page uses the public `email` value in `site.json` for its mail link and copy button. Set it to an empty string to hide both.

## Reading and navigation

- Press Ctrl+K or ⌘K to search post titles, topics and full text. Use the arrow keys and Enter to pick a result. Escape closes the panel.
- The first visit follows the device theme. The icon in the header saves a manual choice. Choose **Use system theme** in search to follow the device again.
- Hover over the homepage grid or touch a point to inspect its coordinates. Pause the surface to compare points on a fixed shape.
- The table of contents tracks sections in the right margin on wide screens. On smaller displays, open **On this page** below the title. Reading time is estimated at 210 words per minute plus three seconds per nonempty code line.
- Narrow screens wrap long lines by default. The wrap icon toggles that setting for a single block. **Copy** keeps the original line breaks and omits the displayed numbers.

## Preview and check

`pnpm examples` builds a separate preview in `dist-examples/` with the optional example posts from the local, ignored `examples/` folder. These posts never enter the public build. To adapt an example for your blog, copy its Markdown file to `posts/` and edit the contents there.

`pnpm test` builds against a reserved test URL in `dist-live/` and checks local links, search entries, RSS, and sitemap contents. This is a test artifact, not a published site.

## GitHub Pages

The workflow at `.github/workflows/pages.yml` expects a repository with a `main` branch. Enable **GitHub Actions** as the source under **Settings → Pages**. Push to `main` or run **Publish blog** manually. The workflow takes the actual Pages URL, builds the site, checks the output, and publishes only `dist-live/`.

The default Pages address includes the repository owner's username. Review the username and all tracked files before creating a public repository. Never include local drafts, credentials, or personal data in a public repository.

For another host, set the environment variable `SITE_URL` to the final HTTPS address and run `node scripts/build.mjs`. Deploy only `dist-live/`. For discovery, submit the published `sitemap.xml` URL to your search engine of choice. The RSS feed is at `feed.xml`.

## Private traffic reports

Sign in to [Umami Cloud](https://cloud.umami.is/login) with GitHub. Open **Websites → Levi Feng → Overview** and select **Today** or **Last 7 days**. **Visitors** estimates unique visitors and **Views** counts page loads. Use **Pages → Path** to compare posts, **Sources → Referrers** for referring sites, **Countries** for approximate locations, and **Realtime** for recent activity. No public share link is needed.

Only published pages on `https://levifeng.github.io/` load the external tracker. The blog sends the canonical page path, page title, host, public site ID and external referring origin. Query strings, fragments, clicks, searches and recordings are excluded. Visits may be missed when tracking is blocked. The loader skips Do Not Track and Global Privacy Control opt-outs. To exclude your own browser, follow [Umami's instructions](https://docs.umami.is/docs/exclude-my-own-visits).

The `umamiWebsiteId` field in `site.json` is a public tracker identifier. Clear it and redeploy to disable analytics. Keep dashboard access credentials and API keys out of this repository.

## Search updates

On the main branch of this repository, **Publish blog** compares the production sitemap and page content against the previous deployment. The public `indexnow-pages.json` contains only current page paths and content hashes. The workflow generates a fresh IndexNow verification file for each deployment. Local builds and tests send no notifications.

After GitHub Pages goes live, the workflow checks the verification file and sends Bing one [IndexNow](https://www.indexnow.org/documentation) batch for new, edited, and removed pages. With no changes to titles, descriptions, or main content, it skips the request. Check the run summary for the receipt. HTTP 200 means received and HTTP 202 means key verification is pending. Search engines decide when to crawl and index pages. A notification failure leaves the site online.
