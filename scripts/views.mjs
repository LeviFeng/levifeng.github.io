import {landscape} from './art.mjs'
import {metadata,pageInfo} from './metadata.mjs'
export const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const svgPaths = {
 mail:'<rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/>',
 wrap:'<path d="M3 6h18M3 11h14a4 4 0 1 1 0 8h-5m3-3-3 3 3 3M3 17h4"/>',
 page:'<path d="M6 3h8l5 5v13H5V3Zm8 0v6h5M9 13h6m-6 4h4"/>',
 home:'<path d="m3 10 9-7 9 7v10H3Zm7 10v-6h4v6"/>',
 monitor:'<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 play:'<path d="m7 4 12 8-12 8Z" fill="currentColor" stroke-width="1"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
 search:'<circle cx="10.8" cy="10.8" r="7.4"/><path d="m16.5 16.5 4.5 4.5"/>',
 moon:'<path d="M21 13a9 9 0 0 1-10-10A9.2 9.2 0 1 0 21 13Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 19l-1.5-1.5M5 19l1.5-1.5M19 5l-1.5 1.5"/>',
 rss:'<path d="M4 4a16 16 0 0 1 16 16M4 10.5a9.5 9.5 0 0 1 9.5 9.5"/><circle cx="5.2" cy="18.8" r="1.2" fill="currentColor"/>',
 right:'<path d="M3.5 12h17m-7-7 7 7-7 7"/>',
 northeast:'<path d="M5 19 19 5M6 5h13v13"/>',
 left:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 up:'<path d="M12 21V4m-7 7 7-7 7 7"/>',
 close:'<path d="M5 5 19 19M19 5 5 19"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 16H3V3h12v1"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 github:'<path d="M9 21.5v-3.2c0-1 .1-1.6.6-2.1-3.3-.4-6-1.5-6-6.2a4.8 4.8 0 0 1 1.3-3.4c-.2-.9-.4-2.2.2-3.6 1.6 0 3.3 1.1 4.1 1.5a14 14 0 0 1 5.6 0C15.6 4.1 17.3 3 18.9 3c.6 1.4.4 2.7.2 3.6a4.8 4.8 0 0 1 1.3 3.4c0 4.7-2.7 5.8-6 6.2.5.5.6 1.2.6 2.1v3.2M9 19c-3.8 1-4.5-1-5-2-.4-.8-1-1.2-2-1.5"/>'
}
export const icon = (name,s=20)=>`<svg class="i-${name}" aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${svgPaths[name]}</svg>`

export function templates(site, articles, mark, aboutText) {
 const name=escape(site.name),intro=escape(site.intro)
 const github = site.github ? `<a href="https://github.com/${escape(site.github)}" target="_blank" rel="noopener">${icon('github',18)} GitHub</a>`:''
 const searchIndex=JSON.stringify(articles.map(({title,category,path,summary,text})=>({title,category,path,summary,text}))).replaceAll('<','\\u003c')
 const dateLabel = date=>new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
 const meta = (a,detail=false) => `<div class="meta"><time datetime="${a.date}">${dateLabel(a.date)}</time><i></i><span>${escape(a.category)}</span><i class="duration"></i><span class="duration">${a.minutes} min read</span>${a.demo?'<i></i><span>Preview</span>':''}${detail&&a.updated>a.date?`<i></i><time datetime="${a.updated}">Updated ${dateLabel(a.updated)}</time>`:''}</div>`
 const list = items => items.map(a=>`<a class="entry" href="${a.path}" data-category="${escape(a.category)}">
   <img src="${escape(a.cover)}" alt="" width="180" height="108">
   <div class="entry-body"><h3>${escape(a.title)}</h3><p>${escape(a.summary)}</p>${meta(a)}</div>
   ${icon('northeast',20)}
 </a>`).join('')||'<p class="muted">The first post is on its way.</p>'
 const rss=`<a href="feed.xml" data-rss>${icon('rss',17)}RSS Feed</a>`
 function page(pagePath,title,content,article=null){
  const prefix=article?'../':''
  const desc=escape(pageInfo(site,pagePath,article).description)
  const fullTitle=title?escape(title)+' · '+name:name+' · Personal Blog'
  const active=article?'posts.html':pagePath
  const analytics=site.umamiWebsiteId && !site.preview && pagePath!=='404.html'
    && new URL(site.url).href==='https://levifeng.github.io/'
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="author" content="${name}">
<meta name="description" content="${desc}">
${metadata(site,pagePath,article,escape)}
<link rel="icon" href="${prefix}mark.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${name}" href="${prefix}feed.xml">
<script>
// Resolve the theme before loading CSS to avoid a flash on navigation.
{
  let mode
  try{mode=localStorage.getItem('blog-theme')}catch{}
  document.documentElement.dataset.theme=mode==='dark'||mode==='light'?mode:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
}
</script>
<link rel="stylesheet" href="${prefix}${site.assets['style.css']}">
${article?.html.includes('class="katex')?`<link rel="stylesheet" href="${prefix}math/katex.min.css">`:''}
<script src="${prefix}${site.assets['site.js']}" defer></script>
${content.includes('data-experiment=')?`<script src="${prefix}${site.assets['experiments.js']}" defer></script>`:''}
${pagePath==='index.html'?`<script src="${site.assets['terrain.js']}" defer></script>`:''}
${analytics?`<script defer src="${prefix}${site.assets['analytics.js']}" data-website-id="${escape(site.umamiWebsiteId)}"></script>`:''}
</head>
<body id="top" data-prefix="${prefix}">
<a class="skip" href="#main">Skip to content</a>
<header class="topbar"><div class="wrap bar">
<a class="brand" href="${prefix}index.html">${mark}${name}</a>
<nav aria-label="Main navigation">${[['index.html','Home'],['posts.html','Writing'],['about.html','About']].map(([file,label])=>`<a href="${prefix}${file}" ${active===file?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
<div class="tools">
<button class="icon" id="search" aria-label="Search posts and actions" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" title="Search posts and actions (Ctrl / ⌘ + K)">${icon('search',21)}</button>
<button class="icon" id="theme" aria-label="Toggle theme" title="Toggle theme">${icon('moon',20)}${icon('sun',21)}</button>
</div>
</div></header>
<main id="main" class="wrap">${content}</main>
<footer class="wrap"><span>© ${new Date().getFullYear()} ${name}</span>
<div>${rss.replace('href="feed','href="'+prefix+'feed')}<a href="#top" aria-label="Back to top" title="Back to top">${icon('up',17)}</a></div></footer>
<dialog id="finder" aria-label="Search posts and actions">
<div class="search-line">${icon('search',21)}<input type="text" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="results" placeholder="Search posts or run a command…" autocomplete="off" spellcheck="false" aria-label="Search posts and actions" autofocus><button class="icon" data-close aria-label="Close">${icon('close')}</button></div>
<div id="results" role="listbox" aria-label="Matches">
  <section role="group" aria-label="Articles" id="post-group">
    <h2>Articles</h2>
    ${articles.map((a,i)=>`<a href="${prefix}${a.path}" role="option" tabindex="-1" id="result-${i}">${icon('page',17)}<span>${escape(a.title)}</span><small>${escape(a.category)}</small></a>`).join('')}
  </section>
  <section role="group" aria-label="Quick actions" id="commands">
    <h2>Quick actions</h2>
    <button id="switch-mode" role="option" tabindex="-1" data-keys="dark light appearance">${icon('moon',17)}${icon('sun',17)}Toggle theme</button>
    <button id="system-mode" role="option" tabindex="-1" data-keys="auto automatic appearance">${icon('monitor',17)}Use system theme<small>${icon('check',16)}</small></button>
    ${site.github?`<a id="profile" role="option" tabindex="-1" href="https://github.com/${escape(site.github)}" target="_blank" rel="noopener">${icon('github',17)}GitHub<small>${icon('northeast',16)}</small></a>`:''}
    <a id="go-home" role="option" tabindex="-1" href="${prefix}index.html">${icon('home',17)}Go home</a>
  </section>
</div>
<p id="no-results" role="status" hidden>No matches. Try a different keyword.</p>
<div class="key-hints" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> Move</span><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>
</dialog>
<dialog id="subscribe" aria-label="RSS Feed">
<div class="dialog-heading"><h2>RSS Feed</h2><button class="icon" data-close aria-label="Close">${icon('close')}</button></div>
<p>${site.preview?'This feed is a local preview. The public feed URL will appear here after deployment.':'Add this address to your RSS reader to get new posts.'}</p>
<div class="feed-row"><input readonly aria-label="Feed address"><button class="primary">Copy</button></div>
<a href="${prefix}feed.xml">Open XML feed ${icon('northeast',14)}</a></dialog>
<script type="application/json" id="search-data">${searchIndex}</script>
</body></html>`
 }
 function home(){
  return page('index.html','',`<section class="hero">
   <div class="hero-copy"><h1>${name}<span>.</span></h1>
   <p>${intro}</p>
   <div class="links">${github||`<a href="about.html">About me ${icon('northeast',15)}</a>`}<b></b>${rss}</div></div>
   <div class="terrain">
     ${landscape()}
     <canvas width="600" height="318" aria-hidden="true"></canvas>
     <div class="coordinates" aria-hidden="true"><span>x <b></b></span><span>y <b></b></span><span>z <b></b></span></div>
     <button hidden type="button" class="motion" aria-label="Pause animation">${icon('pause',16)}${icon('play',16)}</button>
   </div>
  </section>
  <section class="latest"><div class="section-title"><h2>Latest posts</h2><a href="posts.html">View all posts ${icon('right',17)}</a></div>
  ${list(articles.slice(0,4))}</section>`)
 }
 function archive(){
  const tags = ['All',...new Set(articles.map(p=>p.category))]
  return page('posts.html','All posts',`<section class="archive"><h1>All posts</h1>
  <div class="filters" role="group" aria-label="Filter by topic">${tags.map((tag,i)=>`<button aria-pressed="${!i}">${escape(tag)}</button>`).join('')}</div>
  <div class="entries">${list(articles)}</div></section>`)
 }
 function about(){
  return page('about.html','About me',`<section class="about"><h1>About me<span>.</span></h1>
  <div class="prose">${aboutText}</div>
  ${site.email?`<div class="contact"><a href="mailto:${escape(site.email)}">${icon('mail',19)}${escape(site.email)}</a>
    <button type="button" id="copy-email" aria-label="Copy email address" hidden>${icon('copy',16)}${icon('check',16)}<span aria-live="polite">Copy</span></button></div>`:''}
  <div class="links">${github}${rss}</div>
  </section>`)
 }
 function post(a,index) {
  const next=articles[index+1]||articles[0]
  const toc=a.toc.length>1?`<details class="contents"><summary>On this page${icon('down',16)}</summary>
    <ol>${a.toc.map(([id,label])=>`<li><a href="#${id}">${escape(label)}</a></li>`).join('')}</ol></details>`:''
  return page(a.path,a.title,`<article${toc?' class="with-contents"':''}>
    <header><a class="back" href="../posts.html">${icon('left',16)}All posts</a>
    <h1>${escape(a.title)}</h1>${meta(a,true)}</header>
    ${toc}
    <div class="prose">${a.html}</div>
    <div class="end">${next===a?'':`<a href="../${next.path}">Read next · ${escape(next.title)} ${icon('right',16)}</a>`}<button id="share">${icon('copy',16)}<span>Copy link</span></button></div>
   </article>`,a)
 }
 const missing=()=> page('404.html','Page not found',`<section class="about"><h1>404<span>.</span></h1><p>This page could not be found.</p><a href="index.html">Back home ${icon('right',16)}</a></section>`).replace('<head>',`<head><base href="${escape(site.url)}/">`)
 const labPreview=content=>page('experiments.html','Experiments',`<article><h1>Experiments</h1><div class="prose">${content}</div></article>`)
 return {home,archive,about,post,missing,labPreview}
}
