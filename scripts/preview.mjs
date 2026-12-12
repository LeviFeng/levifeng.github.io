import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
import {build} from './build.mjs'
const port=Number(process.env.PORT||4176)
let root=resolve(build())
// Windows may report sibling changes for a watched file. Compare source files
// only, so writing the output cannot trigger another build.
function snapshot(){
  const files=['site.json','about.md']
  for(const dir of ['posts','examples','public']){
    if(existsSync(dir))for(const item of readdirSync(dir,{recursive:true}))files.push(dir+'/'+item)
  }
  return files.sort().map(path=>{
    const info=statSync(path,{throwIfNoEntry:false})
    return [path,info?.mtimeMs,info?.size].join(':')
  }).join('|')
}
let previous=snapshot()
setInterval(()=>{
  try{
    const next=snapshot()
    if(next===previous)return
    previous=next
    root=resolve(build())
  }catch(e){console.error(e.message)}
},800)
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.xml':'application/xml','.txt':'text/plain','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}
createServer(async(req,res)=>{
  try{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    const file=resolve(root,'.'+(path==='/'?'/index.html':path))
    if(!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error()
    const content=await readFile(file)
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
    res.end(content)
  }catch{
    res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'})
    res.end(await readFile(root+'/404.html').catch(()=>'404'))
  }
}).listen(port,'127.0.0.1',()=>console.log('Blog preview · http://127.0.0.1:'+port+'/'))
