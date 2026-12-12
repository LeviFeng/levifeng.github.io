import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {parse} from 'yaml'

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
