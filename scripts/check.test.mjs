import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {runInNewContext} from 'node:vm'
import {parse} from 'yaml'
import MarkdownIt from 'markdown-it'
import {changedPages, fingerprint, snapshot, submit} from './indexnow.mjs'
import {enableExperiments} from './experiments.mjs'
import {validDate,metadata} from './metadata.mjs'

const folder='dist-live'
const load=path=>readFileSync(folder+'/'+path,'utf8')
const googleProof='google63831300a30b3994.html'
const pages=readdirSync(folder,{recursive:true}).filter(f=>f.endsWith('.html') && f!==googleProof)
test('Analytics is included only on production pages, never the 404 page or site proof',()=>{
  const {umamiWebsiteId}=JSON.parse(readFileSync('site.json','utf8'))
  const production=load('robots.txt').toLowerCase().includes('sitemap: https://levifeng.github.io/sitemap.xml')
  for(const page of [...pages,googleProof]){
    const html=load(page)
    const enabled=!!umamiWebsiteId && production && page!=='404.html' && page!==googleProof
    assert.equal((html.match(/src="[^"]*analytics\.js\?v=[a-f0-9]+"/g)||[]).length,Number(enabled),page)
    assert.equal(html.includes('data-website-id="'+umamiWebsiteId+'"'),enabled,page)
    assert.ok(!html.includes('cloud.umami.is/analytics/'))
  }
})
test('Only one minimal canonical pageview is sent and visitors can opt out',()=>{
  const code=load('analytics.js')
  const origin='https://levifeng.github.io'
  const visit=({url=origin+'/index.html?private=1#test',path='/',referrer='',navigator={},disabled=false}={})=>{
    const calls=[],scripts=[]
    const document={
      referrer,title:'Public title',currentScript:{dataset:{websiteId:'site-id'}},
      querySelector:s=>s==='link[rel="canonical"]'?{href:origin+path}:null,
      createElement:()=>({dataset:{}}),head:{append:s=>scripts.push(s)}
    }
    const window={umami:{track:view=>calls.push({...view})}}
    runInNewContext(code,{URL,document,navigator,window,location:new URL(url),localStorage:{getItem:()=>disabled}})
    for(const script of scripts){
      assert.equal(script.src,'https://cloud.umami.is/script.js')
      assert.equal(script.dataset.autoTrack,'false')
      assert.equal(script.dataset.fetchCredentials,'omit')
      assert.equal(script.referrerPolicy,'no-referrer')
      script.onload()
    }
    assert.equal(scripts.length,calls.length)
    return calls
  }
  assert.deepEqual(visit({referrer:'https://www.google.com/search?q=private#here'}),[
    {website:'site-id',hostname:'levifeng.github.io',url:'/',title:'Public title',referrer:'https://www.google.com/'}
  ])
  const [post]=visit({path:'/posts/test.html',referrer:origin+'/about.html?private=1'})
  assert.equal(post.url,'/posts/test.html')
  assert.equal(post.referrer,'')
  for(const config of [{url:'http://localhost:4176/'},{url:'file:///dist/index.html'},
    {url:'https://another.github.io/'},{navigator:{globalPrivacyControl:true}},
    {navigator:{doNotTrack:'1'}},{disabled:true}])assert.deepEqual(visit(config),[])
})
test('Google Search Console proof stays at the site root and outside the sitemap',()=>{
  assert.equal(load(googleProof).trim(),'google-site-verification: '+googleProof)
  assert.equal(load(googleProof),readFileSync('public/'+googleProof,'utf8'))
  assert.ok(!load('sitemap.xml').includes(googleProof))
})
test('Social cards and structured data agree with the published page URLs',()=>{
  const root=load('robots.txt').match(/Sitemap: (https:\/\/[^\s]+)\/sitemap\.xml/)[1]
  const links=new Set()
  for(const path of pages){
    const html=load(path)
    if(path==='404.html'){
      assert.match(html,/name="robots" content="noindex"/)
      assert.doesNotMatch(html,/application\/ld\+json|og:image/)
      continue
    }
    const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
    const slug=path==='index.html'?'':path.replaceAll('\\','/')
    assert.equal(data.url,root+'/'+slug)
    assert.ok(html.includes('rel="canonical" href="'+data.url+'"'))
    assert.equal(data.image,root+'/share/'+(slug||'index.html').replace(/\.html$/,'.png'))
    assert.ok(html.includes('property="og:image" content="'+data.image+'"'))
    assert.ok(html.includes('name="twitter:image" content="'+data.image+'"'))
    const png=readFileSync(folder+data.image.slice(root.length))
    assert.equal(png.subarray(1,4).toString(),'PNG')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630])
    links.add(data.image)
    if(slug.startsWith('posts/')){
      assert.equal(data['@type'],'BlogPosting')
      assert.equal(data.author.url,root+'/about.html')
      assert.ok(validDate(data.datePublished)&&validDate(data.dateModified)&&data.dateModified>=data.datePublished)
      assert.ok(load('sitemap.xml').includes('<loc>'+data.url+'</loc><lastmod>'+data.dateModified+'</lastmod>'))
    }
  }
  assert.equal(links.size,pages.length-1)
  assert.equal(validDate('2025-02-29'),false)
  const test=metadata({name:'Blog',url:root},'posts/example.html',{title:'</script><script>',summary:'<','category':'Test'},s=>String(s).replaceAll('<','&lt;'))
  assert.equal((test.match(/<\/script>/g)||[]).length,1)
})
test('The public email only appears on About',()=>{
  const {email}=JSON.parse(readFileSync('site.json','utf8'))
  if(!email) return
  assert.ok(load('about.html').includes('href="mailto:'+email+'"'))
  assert.match(load('about.html'),/id="copy-email"/)
  for(const path of pages.filter(p=>p!=='about.html'))assert.ok(!load(path).includes(email))
})
test('Markdown experiments are isolated, repeatable and absent from code samples',()=>{
  const md=MarkdownIt({html:false}).use(enableExperiments)
  for(const kind of ['hill','softmax','gradient-descent']){
    const tag='[experiment:'+kind+']'
    const output=md.render(tag+'\n\n'+tag)
    assert.equal((output.match(/data-experiment=/g)||[]).length,2)
    assert.ok(output.includes('data-experiment="'+kind+'"'))
    assert.doesNotMatch(md.render('```text\n'+tag+'\n```'),/data-experiment=/)
    assert.doesNotMatch(md.render('`'+tag+'`'),/data-experiment=/)
  }
  assert.match(md.render('[hill-demo]'),/data-experiment="hill"/)
  assert.throws(()=>md.render('[experiment:unknown]'),/Unknown experiment/)
  assert.equal(existsSync(folder+'/experiments.html'),false)
  for(const path of pages)assert.equal(load(path).includes('experiments.js?v='),load(path).includes('data-experiment='))
})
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
  const ids=steps.map(step=>step.id)
  const upload=steps.findIndex(step=>step.uses?.startsWith('actions/upload-pages-artifact'))
  assert.ok(ids.indexOf('compare')>=0 && ids.indexOf('compare')<upload)
  assert.ok(upload<ids.indexOf('deployment') && ids.indexOf('deployment')<ids.indexOf('indexnow'))
})

const origin='https://levifeng.github.io'
test('IndexNow includes only production sitemap pages and skips unchanged deployments',()=>{
  const base=load('robots.txt').match(/Sitemap: (https:\/\/[^\s]+)\/sitemap\.xml/)[1]
  const xml=load('sitemap.xml').replaceAll(base,origin)
  const current=snapshot(xml)
  const all=changedPages({},current)
  assert.equal(all.length,pages.length-1)
  assert.ok(all.includes(origin+'/'))
  assert.ok(!all.includes(origin+'/404.html'))
  assert.deepEqual(changedPages(current,current),[])
  assert.throws(()=>snapshot(xml.replace(origin,'https://other.example')))
  assert.throws(()=>changedPages({'/drafts/secret.html':'hash'},current))
  const old={'/':'a','/about.html':'b','/posts/old.html':'c'}
  const next={'/':'a','/about.html':'d','/posts/new.html':'e'}
  assert.deepEqual(changedPages(old,next),['/about.html','/posts/new.html','/posts/old.html'].map(p=>origin+p))
})
test('IndexNow ignores global search and CSS changes but detects edited content',()=>{
  const html=load('index.html')
  const hash=fingerprint(html)
  assert.equal(hash,fingerprint(html.replace('style.css','new.css').replace(/id="search-data">.*?<\/script>/s,'id="search-data">[]</script>')))
  assert.notEqual(hash,fingerprint(html.replace('<title>','<title>New ')))
  assert.notEqual(hash,fingerprint(html.replace('name="description" content="','name="description" content="New ')))
  assert.notEqual(hash,fingerprint(html.replace('</main>','New content</main>')))
})
test('IndexNow verifies proof before sending one batch and distinguishes pending verification',async()=>{
  const key='a'.repeat(32),urlList=[origin+'/',origin+'/posts.html']
  for(const status of [200,202,403,429]){
    const calls=[]
    const request=async(url,options)=>{
      calls.push(url)
      if(!options.method)return new Response(key)
      assert.equal(options.method,'POST')
      assert.deepEqual(JSON.parse(options.body),{host:'levifeng.github.io',key,urlList})
      return new Response('',{status})
    }
    const result=submit({key,urlList},request)
    if(status<300)assert.equal(await result,status)
    else await assert.rejects(result,new RegExp('HTTP '+status))
    assert.deepEqual(calls,[origin+'/'+key+'.txt','https://www.bing.com/indexnow'])
  }
  const unexpected=()=>assert.fail('Unexpected HTTP request')
  await submit({key,urlList:[]},unexpected)
  await assert.rejects(submit({key,urlList:['https://another.example/']},unexpected),/Invalid IndexNow batch/)
})
