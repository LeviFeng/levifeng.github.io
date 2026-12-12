import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {parse} from 'yaml'
import MarkdownIt from 'markdown-it'

const folder='dist-live'
const load=path=>readFileSync(folder+'/'+path,'utf8')
const pages=readdirSync(folder,{recursive:true}).filter(f=>f.endsWith('.html'))
test('Every local destination and fragment exists',()=>{
  for(const page of pages){
    const html=load(page)
    assert.match(html,/<html lang="en">/)
    assert.doesNotMatch(html,/127\.0\.0\.1|localhost:|class="katex-error"/)
    for(const [,url] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
      if(/^(?:[a-z]+:|\/\/)/i.test(url))continue
      const [path,fragment]=url.split('#')
      const dest=path?resolve(dirname(folder+'/'+page),decodeURIComponent(path.split('?')[0])):resolve(folder,page)
      assert.ok(existsSync(dest),page+' → '+url)
      if(fragment)assert.ok(readFileSync(dest,'utf8').includes('id="'+fragment+'"'),page+' → '+url)
    }
  }
})
test('Cursor hotspots fall inside the published SVGs',()=>{
  const cursors=[...load('style.css').matchAll(/cursor:url\("([^"]+\.svg)"\) (\d+) (\d+),(auto|pointer)/g)]
  assert.deepEqual(cursors.map(c=>c[4]).sort(),['auto','pointer'])
  for(const [,file,x,y] of cursors){
    const svg=load(file)
    const [,width,height]=svg.match(/<svg[^>]+width="(\d+)" height="(\d+)"/)
    assert.ok(Number(x)<Number(width)&&Number(y)<Number(height),file)
  }
})
test('Only the homepage animates the fallback landscape',()=>{
  const home=load('index.html')
  assert.match(home,/<script src="terrain\.js\?v=[a-f0-9]+" defer>/)
  assert.match(home,/<button hidden [^>]*class="motion" [^>]*aria-label="Pause animation"/)
  assert.match(home,/<canvas [^>]*aria-hidden="true"/)
  assert.match(home,/<div class="coordinates" aria-hidden="true">/)
  assert.match(home,/<g class="static-mesh"/)
  const rows=[...home.matchAll(/<polyline points="([^"]+)" class="ridge"/g)]
  assert.ok(rows.length>1)
  const widths=rows.map(row=>row[1].split(' ').length)
  assert.ok(widths[0]>1 && widths.every(w=>w===widths[0]))
  for(const page of pages){
    if(page!=='index.html')assert.doesNotMatch(load(page),/<script src="[^"]*terrain\.js/)
  }
})
test('The command palette links match the searchable posts on each page',()=>{
  for(const path of pages){
    const html=load(path)
    const entries=JSON.parse(html.match(/id="search-data">(.+?)<\/script>/)[1])
    const links=[...html.matchAll(/<a href="([^"]+)" role="option" tabindex="-1" id="result-\d+"/g)]
    const prefix=path.startsWith('posts/')||path.startsWith('posts\\')?'../':''
    assert.deepEqual(links.map(m=>m[1]),entries.map(item=>prefix+item.path))
    assert.match(html,/role="combobox"[^>]*aria-controls="results"/)
    for(const id of ['switch-mode','system-mode','go-home'])assert.ok(html.includes(`id="${id}"`))
  }
})
test('Reading times, section links and code samples survive the Markdown build',()=>{
  const md=new MarkdownIt()
  for(const path of pages.filter(p=>/^posts[\\/]/.test(p))){
    const html=load(path)
    assert.match(html,/<span class="duration">[1-9]\d* min read<\/span>/)
    const headings=[...html.matchAll(/<h2 id="(section-\d+)">/g)].map(m=>m[1])
    const links=[...html.matchAll(/<a href="#(section-\d+)">/g)].map(m=>m[1])
    assert.deepEqual(links,headings.length>1?headings:[])
    const source=readFileSync(path.replace(/\.html$/,'.md'),'utf8').replace(/\r\n/g,'\n')
      .replace(/^\uFEFF?---\n[\s\S]*?\n---\n/,'')
    const fences=md.parse(source,{}).filter(t=>t.type==='fence')
    const blocks=[...html.matchAll(/<div class="code">[\s\S]*?<pre><code>([\s\S]*?)<\/code><\/pre>/g)]
    assert.equal(blocks.length,fences.length)
    blocks.forEach(([block,code],i)=>{
      assert.match(block,/data-wrap/)
      assert.match(block,/data-copy/)
      // Line numbers and highlighting must never change the text being copied.
      const copied=code.replace(/<\/?span\b[^>]*>/g,'').replace(/&(amp|lt|gt|quot|#39|#x27);/g,(_,k)=>
        ({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'",'#x27':"'"})[k])
      assert.equal(copied,fences[i].content)
      for(const line of code.split('\n')){
        assert.equal((line.match(/<span\b/g)||[]).length,(line.match(/<\/span>/g)||[]).length)
      }
    })
  }
})
test('Feed, sitemap and search cover only public posts',()=>{
  const sitemap=load('sitemap.xml'), rss=load('feed.xml')
  const posts=pages.filter(p=>p.startsWith('posts/')||p.startsWith('posts\\'))
  const data=JSON.parse(load('index.html').match(/id="search-data">(.+?)<\/script>/)[1])
  assert.equal(data.length,posts.length)
  assert.equal((rss.match(/<item>/g)||[]).length,posts.length)
  assert.match(load('robots.txt'),/Sitemap: https:\/\//)
  for(const p of posts){
    const path=p.replaceAll('\\','/')
    assert.ok(rss.includes('/'+path+'</link>'))
    assert.ok(sitemap.includes('/'+path+'</loc>'))
    assert.ok(data.some(d=>d.path===path))
    assert.ok(load(p).includes('rel="canonical"'))
  }
  if(existsSync('examples'))for(const name of readdirSync('examples')){
    if(!existsSync('posts/'+name))assert.ok(!existsSync(folder+'/posts/'+name.replace(/\.md$/,'.html')))
  }
})
test('The deploy workflow publishes only dist-live',()=>{
  const file=readFileSync('.github/workflows/pages.yml','utf8')
  const steps=parse(file).jobs.publish.steps
  assert.equal(steps.find(step=>step.uses?.startsWith('actions/upload-pages-artifact')).with.path,folder)
})
