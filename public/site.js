const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const root = document.documentElement
const theme = $('#theme')
const systemTheme = matchMedia('(prefers-color-scheme: dark)')
function readMode(){
  try {
    const saved=localStorage.getItem('blog-theme')
    if(saved==='light'||saved==='dark')return saved
  }catch{}
  return 'system'
}
let mode=readMode()
function syncTheme(){
  root.dataset.theme=mode==='system'?(systemTheme.matches?'dark':'light'):mode
  const label=root.dataset.theme==='dark'?'Switch to light mode':'Switch to dark mode'
  theme.setAttribute('aria-label',label)
  theme.title=mode==='system'?label+' · Following system':label
  $('#system-mode small').hidden=mode!=='system'
  $('#system-mode').setAttribute('aria-label',mode==='system'?'Use system theme (active)':'Use system theme')
}
function setMode(next){
  mode=next
  try{
    if(mode==='system')localStorage.removeItem('blog-theme')
    else localStorage.setItem('blog-theme',mode)
  }catch{}
  syncTheme()
}
theme.onclick=()=>setMode(root.dataset.theme==='dark'?'light':'dark')
$('#switch-mode').onclick=()=>theme.click()
$('#system-mode').onclick=()=>setMode('system')
systemTheme.addEventListener('change',syncTheme)
window.addEventListener('storage',e=>{
  if(e.key==='blog-theme'||e.key===null){mode=readMode();syncTheme()}
})
window.addEventListener('pageshow',e=>{
  if(e.persisted){mode=readMode();syncTheme()}
})
syncTheme()

// Let the browser navigate immediately. A fade on the old document cannot
// cover the new page or intercept clicks, and gently resets on a slow request.
const main=$('main')
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
  const link=e.target.closest('a[href]')
  if(!link||link.target||link.hasAttribute('download')||link.origin!==location.origin)return
  if(link.pathname!==location.pathname&&link.pathname.endsWith('.html'))main.classList.add('departing')
})
window.addEventListener('pageshow',()=>main.classList.remove('departing'))

for(const dialog of $$('dialog')){
  dialog.querySelector('[data-close]').onclick=()=>dialog.close()
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }
}
const finder=$('#finder')
const query=$('#finder input')
const box=$('#results')
const index=JSON.parse($('#search-data').textContent)
const postGroup=$('#post-group')
const commands=$('#commands')
const articles=$$('#post-group a').map((el,i)=>{
  const post=index[i]
  return {el,terms:[post.title,post.category,post.summary,post.text].join(' ').toLowerCase()}
})
const actions=$$('#commands [role=option]').map(el=>({
  el,terms:[el.textContent,el.dataset.keys].join(' ').toLowerCase()
}))
let matches=[],activeOption
function selectOption(el,scroll=false){
  if(activeOption===el)return
  activeOption?.setAttribute('aria-selected','false')
  activeOption=el
  if(!el){query.removeAttribute('aria-activedescendant');return}
  el.setAttribute('aria-selected','true')
  query.setAttribute('aria-activedescendant',el.id)
  if(scroll)el.scrollIntoView({block:'nearest'})
}
function results(){
  const term=query.value.toLowerCase().trim()
  const words=term.split(/\s+/)
  function filter(options,group){
    const found=[]
    for(const {el,terms} of options){
      el.hidden=!words.every(word=>terms.includes(word))
      if(!el.hidden)found.push(el)
    }
    group.hidden=!found.length
    return found
  }
  const posts=filter(articles,postGroup),quick=filter(actions,commands)
  // An explicit command such as "GitHub" beats a mention in an article body.
  const actionFirst=term && quick.some(el=>el.textContent.toLowerCase().includes(term))
  const firstGroup=actionFirst?commands:postGroup
  if(box.firstElementChild!==firstGroup)box.prepend(firstGroup)
  matches=actionFirst?[...quick,...posts]:[...posts,...quick]
  $('#no-results').hidden=matches.length>0
  box.scrollTop=0
  selectOption(matches[0])
}
$('#search').onclick=()=>{
  query.value=''
  results()
  finder.showModal()
  query.focus()
}
query.oninput=results
box.addEventListener('pointermove',e=>{
  const option=e.target.closest('[role=option]')
  if(option&&e.pointerType==='mouse')selectOption(option)
})
box.addEventListener('click',e=>{
  if(e.target.closest('[role=option]'))finder.close()
})
query.addEventListener('keydown',e=>{
  if(!matches.length||e.isComposing)return
  if(e.key==='Enter'){e.preventDefault();activeOption.click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const next=matches.indexOf(activeOption)+(e.key==='ArrowDown'?1:-1)
  selectOption(matches[(next+matches.length)%matches.length],true)
})
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault()
    if(finder.open)finder.close()
    else if(!$('dialog[open]'))$('#search').click()
  }
})
const filters=$$('.filters button')
filters.forEach((button,i)=>{
  button.onclick=()=>{
    filters.forEach(other=>other.setAttribute('aria-pressed',String(other===button)))
    for(const post of $$('.entry'))post.hidden=i!==0&&post.dataset.category!==button.textContent
  }
})

const contents=$('details.contents')
if(contents){
  const desktop=matchMedia('(min-width: 1080px)')
  const links=$$('.contents a')
  const sections=links.map(link=>document.getElementById(link.hash.slice(1)))
  let current,scheduled=false
  function highlight(){
    scheduled=false
    const atEnd=scrollY>0 && scrollY+innerHeight>=root.scrollHeight-2
    const threshold=Math.min(innerHeight*.23,160)
    let index=0
    sections.forEach((heading,i)=>{
      if(atEnd||heading.getBoundingClientRect().top<=threshold)index=i
    })
    if(links[index]===current)return
    current?.removeAttribute('aria-current')
    current=links[index]
    current.setAttribute('aria-current','location')
    if(desktop.matches&&contents.open){
      const list=current.closest('ol')
      const bounds=list.getBoundingClientRect(),row=current.getBoundingClientRect()
      if(row.top<bounds.top)list.scrollTop+=row.top-bounds.top
      if(row.bottom>bounds.bottom)list.scrollTop+=row.bottom-bounds.bottom
    }
  }
  function schedule(){
    if(!scheduled){scheduled=true;requestAnimationFrame(highlight)}
  }
  function layout(){contents.open=desktop.matches;schedule()}
  layout()
  desktop.addEventListener('change',layout)
  contents.addEventListener('click',e=>{
    if(!desktop.matches&&e.target.closest('a'))contents.open=false
  })
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',schedule)
  new ResizeObserver(schedule).observe($('article'))
}

const compactCode=matchMedia('(max-width: 720px)')
for(const button of $$('[data-wrap]')){
  const block=button.closest('.code')
  let preference
  function wrap(){
    const on=preference??compactCode.matches
    block.classList.toggle('wrapped',on)
    button.setAttribute('aria-pressed',String(on))
    button.title=on?'Stop wrapping lines':'Wrap lines'
    block.querySelector('pre').scrollLeft=0
  }
  button.onclick=()=>{
    preference=!block.classList.contains('wrapped')
    wrap()
  }
  compactCode.addEventListener('change',wrap)
  wrap()
}
async function copyText(value,button){
  const label=button.querySelector('span')||button
  if(!label.dataset.original)label.dataset.original=label.textContent
  try{
    await navigator.clipboard.writeText(value)
    button.classList.add('copied')
    label.textContent='Copied!'
  }catch{
    window.prompt('Copy this text:',value)
    return
  }
  clearTimeout(button.resetTimer)
  button.resetTimer=setTimeout(()=>{
    button.classList.remove('copied')
    label.textContent=label.dataset.original
  },1800)
}
$$('[data-copy]').forEach(button=>{
  button.onclick=()=>copyText(button.closest('.code').querySelector('code').textContent,button)
})
if($('#share'))$('#share').onclick=()=>copyText(location.href.split('#')[0],$('#share'))
$$('[data-rss]').forEach(link=>{
  link.onclick=e=>{
    e.preventDefault()
    const input=$('#subscribe input')
    input.value=link.href
    $('#subscribe').showModal()
    input.select()
  }
})
$('#subscribe .primary').onclick=()=>copyText($('#subscribe input').value,$('#subscribe .primary'))

// The diagram in the SVG article is redrawn only when its slider moves.
for(const figure of $$('.surface')){
  const range=figure.querySelector('input')
  const graph=figure.querySelector('svg')
  const draw=()=>{
    const width=Number(range.value)/100
    figure.querySelector('output').value=width.toFixed(2)
    const project=(u,v)=>{
      const z=Math.exp(-(((u-.5)/width)**2+((v-.5)/.3)**2))
      return [125+390*u-100*v,124+98*v-140*z].map(x=>x.toFixed(2)).join(' ')
    }
    const lines=[]
    for(let row=0;row<=28;row++){
      const line=document.createElementNS('http://www.w3.org/2000/svg','polyline')
      const points=Array.from({length:91},(_,i)=>project(i/90,row/28))
      line.setAttribute('points',points.join(' '))
      line.setAttribute('stroke','currentColor')
      line.setAttribute('stroke-width','1.12')
      line.setAttribute('fill','none')
      lines.push(line)
    }
    graph.replaceChildren(...lines)
  }
  range.oninput=draw
  draw()
}

// Keep the pointer native even when scripts are blocked or animation is off.
function setupCursor(){
  const enabled=matchMedia('(hover:hover) and (pointer:fine) and (forced-colors:none) and (prefers-reduced-motion:no-preference)')
  const orbit=document.createElement('div')
  orbit.className='cursor-orbit'
  orbit.setAttribute('aria-hidden','true')
  orbit.hidden=true
  document.body.append(orbit)
  let target,mode,timer
  function hide(){
    clearTimeout(timer)
    orbit.hidden=true
  }
  function follow(e){
    if(e.pointerType!=='mouse')return hide()
    if(e.target!==target){
      target=e.target
      mode=getComputedStyle(target).getPropertyValue('--orbit').trim()
      if(mode==='link'||mode==='move')orbit.dataset.mode=mode
      else return hide()
    }
    if(mode!=='move'&&mode!=='link')return
    orbit.style.translate=`${e.clientX}px ${e.clientY}px`
    orbit.hidden=false
    orbit.classList.remove('idle')
    clearTimeout(timer)
    if(mode==='move')timer=setTimeout(()=>orbit.classList.add('idle'),420)
  }
  function pulse(e){
    follow(e)
    if(!orbit.hidden && e.button===0){
      orbit.animate([{scale:1},{scale:.67,offset:.28},{scale:1.28,offset:.68},{scale:1}],
        {duration:300,easing:'ease-out'})
    }
  }
  function syncCursor(){
    hide()
    target=null
    if(enabled.matches){
      document.addEventListener('pointermove',follow,{passive:true})
      document.addEventListener('pointerdown',pulse,{passive:true})
    }else{
      document.removeEventListener('pointermove',follow)
      document.removeEventListener('pointerdown',pulse)
    }
  }
  document.documentElement.addEventListener('pointerleave',hide)
  document.addEventListener('pointercancel',hide)
  document.addEventListener('scroll',hide,{capture:true,passive:true})
  document.addEventListener('keydown',hide)
  document.addEventListener('visibilitychange',hide)
  window.addEventListener('blur',hide)
  document.addEventListener('close',hide,true)
  enabled.addEventListener('change',syncCursor)
  syncCursor()
}
if(CSS.supports('translate','1px 1px'))setupCursor()
