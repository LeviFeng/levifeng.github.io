---
title: How this blog goes from Markdown to HTML
date: 2026-12-12
category: Engineering
summary: A look at the small build script that turns a folder of notes into a website.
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

## Doing the work once

A Node.js script reads the files and turns their contents into HTML. The core operation is simple enough to try on its own.

```js
import MarkdownIt from 'markdown-it'

const md = new MarkdownIt()
const html = md.render('## A tiny experiment')
console.log(html)
```

The output is a heading wrapped in an `<h2>` element. The full script also builds a table of contents, highlights code, and typesets equations. It does that work once, when the site is built.

## One edit, several places

A new article also needs a place on the home page, a result in search, and an entry in the RSS feed. The build script creates them from the same set of posts. An edit to a summary carries through to all three.

There's a cost to this approach. Searching the article text in the browser means downloading the search index. For a small collection of notes, that keeps the site simple. If the index ever gets bulky, the first change I'd make is to load it only when someone opens search.

## After the build

The output is a directory of ordinary files. It can be opened on a laptop or hosted on a static service such as GitHub Pages. Once the host has a copy, the browser fetches the finished page from there.

That's the part I like most. The next time I have a question worth exploring, I can start with a blank text file.
