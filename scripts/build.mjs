import {cpSync,copyFileSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync,lstatSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import MarkdownIt from 'markdown-it'
import {katex} from '@mdit/plugin-katex'
import hljs from 'highlight.js'
import {parse} from 'yaml'
import {illustration} from './art.mjs'
import {templates,escape,icon} from './views.mjs'
import {editDates,validDate,pageInfo} from './metadata.mjs'
import {shareCard} from './cards.mjs'
import {enableExperiments,experiment} from './experiments.mjs'

const read = f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
const md = MarkdownIt({html:false, linkify:true}).use(katex,{trust:false,throwOnError:false}).use(enableExperiments)
// Preserve syntax styling across line breaks in strings and multiline comments.
// The actual newlines stay in textContent so Copy always returns the source.
function numberLines(code){
  const stack=[]
  return code.split('\n').map((line,i,lines)=>{
    if(!line && i===lines.length-1)return ''
    const start=stack.join('')
    for(const [tag] of line.matchAll(/<\/?span\b[^>]*>/g)){
      if(tag==='</span>')stack.pop()
      else stack.push(tag)
    }
    return `<span class="code-line" data-line="${i+1}">${start}${line}${'</span>'.repeat(stack.length)}</span>`
  }).join('\n')
}
md.renderer.rules.fence = (tokens,i)=>{
  const t=tokens[i], lang=t.info.trim().split(' ')[0]
  const code = hljs.getLanguage(lang)?hljs.highlight(t.content,{language:lang}).value:escape(t.content)
  return `<div class="code"><div><span>${escape(lang||'text')}</span>
    <button type="button" data-wrap aria-pressed="false" aria-label="Wrap lines" title="Wrap lines">${icon('wrap',17)}</button>
    <button type="button" aria-label="Copy code" data-copy>${icon('copy',15)}${icon('check',16)}<span>Copy</span></button></div><pre><code>${numberLines(code)}</code></pre></div>`
}
md.renderer.rules.table_open=()=>'<div class="table-wrap"><table>'
md.renderer.rules.table_close=()=>'</table></div>'
function readingMinutes(tokens){
  // Allow 210 words per minute plus three seconds per non-empty line of code.
  let words=0, lines=0
  for(const t of tokens){
    if(t.type==='fence'||t.type==='code_block')lines+=t.content.split('\n').filter(s=>s.trim()).length
    if(t.type==='inline'){
      for(const part of t.children){
        if(part.type==='text'||part.type==='code_inline')words+=part.content.match(/\S+/g)?.length||0
      }
    }
  }
  return Math.max(1,Math.ceil(words/210+lines/20))
}
function parseArticle(file, demo, edited) {
  const source=read(file)
  const head=source.match(/^---\n([\s\S]*?)\n---\n/)
  if (!head) throw Error(file+' 缺少文首信息')
  const data=parse(head[1])
  if(data.draft) return null
  const {title,summary,date,category}=data
  if (![title,summary,date,category].every(v=>typeof v==='string' && v.trim()) ||
    !validDate(date) || category==='All')
    throw Error(file+' 请检查 title、summary、date 和 category')
  const updated=data.updated ?? (edited>date?edited:date)
  if(!validDate(updated)||updated<date) throw Error(file+' 请检查 updated 日期')
  const slug=file.split('/').pop().slice(0,-3)
  if(!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw Error(file+' 请使用小写字母、数字和连字符命名')
  const content=source.slice(head[0].length)
  const env={},tokens=md.parse(content,env),toc=[]
  tokens.forEach((t,i)=>{
    if(t.type==='heading_open'&&t.tag==='h2'){
      const id='section-'+(toc.length+1)
      t.attrSet('id',id); toc.push([id,tokens[i+1].content])
    }
  })
  const html=md.renderer.render(tokens,md.options,env)
  const cover=data.cover||'network'
  const builtin=['network','gradient','layers','chip','hill'].includes(cover)
  if(!builtin && (!/^images\/[\w-]+\.(png|webp|jpg|jpeg|svg)$/.test(cover)||!existsSync('public/'+cover))) throw Error('找不到封面 '+cover)
  return {title,summary,date,updated,category,demo,minutes:readingMinutes(tokens),cover:builtin?cover+'.svg':cover,
    path:'posts/'+slug+'.html',html,toc,text:content.replace(/\s+/g,' ')}
}
function getArticles(preview){
  const items=[]
  const used=new Set()
  const edits=editDates()
  for(const dir of preview?['posts','examples']:['posts']){
    if(!existsSync(dir)) continue
    for(const name of readdirSync(dir).filter(x=>x.endsWith('.md'))){
      const a=parseArticle(dir+'/'+name,dir==='examples',edits.get(dir+'/'+name))
      if(!a||used.has(a.path))continue
      items.push(a);used.add(a.path)
    }
  }
  return items.sort((a,b)=>b.date.localeCompare(a.date))
}
function feed(site,articles){
  const url=escape(site.url)
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${escape(site.name)}</title><link>${url}/</link><description>${escape(site.intro)}</description><language>en</language>
<atom:link href="${url}/feed.xml" rel="self" type="application/rss+xml"/>
${articles.map(a=>`<item><title>${escape(a.title)}</title><link>${url}/${a.path}</link><guid>${url}/${a.path}</guid><description>${escape(a.summary)}</description><pubDate>${new Date(a.date).toUTCString()}</pubDate></item>`).join('\n')}
</channel></rss>`
}
export function build(baseUrl=process.env.SITE_URL, demos=process.argv.includes('--examples')) {
  const site=JSON.parse(read('site.json'))
  site.preview=!baseUrl
  site.url=(site.preview ? 'http://127.0.0.1:'+(process.env.PORT||4176) : site.url || baseUrl).replace(/\/+$/,'')
  if(!site.preview&&new URL(site.url).protocol!=='https:')throw Error('线上站点需要 HTTPS 网址')
  const out=site.preview?(demos?'dist-examples':'dist'):'dist-live'
  const write=(file,content)=>writeFileSync(out+'/'+file,content)
  const articles=getArticles(site.preview && demos)
  // Keep offline paths plain. On Pages, changing an asset gives it a fresh URL.
  site.assets = {}
  for(const file of ['style.css','site.js','terrain.js','experiments.js','analytics.js']){
    const hash=createHash('sha256').update(read('public/'+file)).digest('hex').slice(0,12)
    site.assets[file]=site.preview?file:file+'?v='+hash
  }
  const mark=read('public/mark.svg').replace('<svg ','<svg aria-hidden="true" ')
  const views=templates(site,articles,mark,md.render(read('about.md')))
  if(existsSync(out)){
    if(lstatSync(out).isSymbolicLink()||!existsSync(out+'/.generated'))throw Error('请将已有的 '+out+' 目录另存后再构建')
    rmSync(out,{recursive:true})
  }
  mkdirSync(out+'/posts',{recursive:true})
  write('.generated','Generated site. Edit the Markdown source.')
  cpSync('public',out,{recursive:true})
  for (const font of ['geist','geist-mono']){
    const root='node_modules/@fontsource-variable/'+font
    copyFileSync(root+'/files/'+font+'-latin-wght-normal.woff2',out+'/'+font+'.woff2')
    copyFileSync(root+'/LICENSE',out+'/'+font+'-LICENSE.txt')
  }
  if(articles.some(a=>a.html.includes('class="katex'))){
    mkdirSync(out+'/math',{recursive:true})
    cpSync('node_modules/katex/dist/fonts',out+'/math/fonts',{recursive:true})
    copyFileSync('node_modules/katex/dist/katex.min.css',out+'/math/katex.min.css')
    copyFileSync('node_modules/katex/LICENSE',out+'/math/LICENSE.txt')
  }
  for(const k of ['network','gradient','layers','chip','hill'])write(k+'.svg',illustration(k))
  write('index.html',views.home())
  write('posts.html',views.archive())
  write('about.html',views.about())
  write('404.html',views.missing())
  articles.forEach((a,i)=>write(a.path,views.post(a,i)))
  if (site.preview && demos) {
    write('experiments.html',views.labPreview(['softmax','gradient-descent','hill'].map(experiment).join('')))
  }
  const pages=[['index.html'],['posts.html'],['about.html'],...articles.map(a=>[a.path,a])]
  if(!site.preview) {
    mkdirSync(out+'/share/posts',{recursive:true})
    for (const [path,article] of pages) {
      const {card,title,label}=pageInfo(site,path,article)
      write(card,shareCard(site,title,label))
    }
  }
  const locations=pages.map(([path,article])=>{
    const last=article?`<lastmod>${article.updated}</lastmod>`:''
    const {url}=pageInfo(site,path,article)
    return `<url><loc>${escape(url)}</loc>${last}</url>`
  })
  write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations.join('\n')}\n</urlset>`)
  write('feed.xml',feed(site,articles))
  write('robots.txt',site.preview?'User-agent: *\nDisallow: /':'User-agent: *\nAllow: /\nSitemap: '+site.url+'/sitemap.xml\n')
  write('.nojekyll','')
  console.log(`${site.preview?'Local preview':'Production'} · ${articles.length} posts · ${out}/index.html`)
  return out
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  build(process.argv.includes('--check') ? 'https://example.org/blog' : process.env.SITE_URL)
}
