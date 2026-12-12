---
title: How this blog goes from Markdown to HTML
date: 2026-12-12
category: Engineering
summary: Build a working page from a Markdown file with Node.js and two small packages.
cover: layers
---

What happens to a personal blog when the laptop that built it goes to sleep? The answer depends on where the pages live. The laptop can make the files. A web host can keep serving them long after the lid closes.

That separation shaped the design of this site. Here's the path a sentence takes from a text editor to a reader's browser.

## One file per post

Each article starts in a plain text file. A short block at the top holds the title, date, topic, and summary. Below it is the article itself. Here's a tiny example of the format.

```markdown
---
title: Why loss curves wiggle
date: 2026-12-12
category: Machine Learning
summary: What changes when we train on small batches?
cover: gradient
---

## A tiny experiment

Start with four numbers and split them into two batches.
```

The filename gives the article its address. That lets me edit a title later without breaking a link someone has saved.

## Build a page you can open

Save the example above as `note.md` in an empty directory. With Node.js installed, run the following commands in that directory.

```sh
npm init -y
npm install markdown-it yaml
```

Save this small script as `build.mjs`. The first step is easy to miss. The block between the dashed lines is metadata, so the script needs to separate it from the body before rendering the Markdown.

```js {6,12}
import { readFileSync, writeFileSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { parse } from 'yaml'

const source = readFileSync('note.md', 'utf8').replace(/\r\n/g, '\n')
const header = source.match(/^---\n([\s\S]*?)\n---\n/)
if (!header) throw new Error('Expected a metadata block')

const { title } = parse(header[1])
const md = new MarkdownIt({ html: false })
const safeTitle = md.utils.escapeHtml(title)
const body = md.render(source.slice(header[0].length))
writeFileSync('index.html', `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>${safeTitle}</title>
<h1>${safeTitle}</h1>
${body}
</html>`)
```

Run `node build.mjs` and open `index.html`. You should see “Why loss curves wiggle” at the top, followed by the smaller heading “A tiny experiment” and a single paragraph.

Now change the title in `note.md` and refresh the page. Nothing changes until you run the script again. That's the difference between the source on your desk and the copy a reader sees.

## One edit, several places

A new article also needs a place on the home page, a result in search, and an entry in the RSS feed. The build script creates them from the same set of posts. An edit to a summary carries through to all three.

There's a cost to this approach. Searching the article text in the browser means downloading the search index. For a small collection of notes, that keeps the site simple. If the index ever gets bulky, the first change I'd make is to load it only when someone opens search.

## After the build

The output is a directory of ordinary files. It can be opened on a laptop or hosted on a static service such as GitHub Pages. Once the host has a copy, the browser fetches the finished page from there.

On this blog, a push to the main branch starts a [GitHub Actions workflow](https://github.com/LeviFeng/levifeng.github.io/blob/main/.github/workflows/pages.yml). It runs the [full build script](https://github.com/LeviFeng/levifeng.github.io/blob/main/scripts/build.mjs), checks the links and feeds, and publishes the finished directory. That last step is what lets the laptop go to sleep.
