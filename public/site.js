const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const root = document.documentElement
const theme = $('#theme')
function syncTheme(){
  const label=root.dataset.theme==='dark'?'Switch to light mode':'Switch to dark mode'
  theme.setAttribute('aria-label',label)
  theme.title=label
}
syncTheme()
theme.onclick=()=>{
  root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
  try{localStorage.setItem('blog-theme',root.dataset.theme)}catch{}
  syncTheme()
}

for(const dialog of $$('dialog')){
  dialog.querySelector('[data-close]').onclick=()=>dialog.close()
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }
}
const items=JSON.parse($('#search-data').textContent)
const finder=$('#finder')
const query=$('#finder input')
function results(){
  const words=query.value.toLowerCase().trim().split(/\s+/)
  const box=$('#results')
  box.replaceChildren()
  for(const item of items){
    const corpus=[item.title,item.summary,item.text,item.category].join(' ').toLowerCase()
    if(!words.every(word=>corpus.includes(word)))continue
    const link=document.createElement('a')
    link.href=document.body.dataset.prefix+item.path
    link.textContent=item.title
    const desc=document.createElement('small')
    desc.textContent=item.summary
    link.append(desc)
    box.append(link)
  }
  if(!box.children.length){
    const empty=document.createElement('p')
    empty.textContent='No posts found. Try another keyword.'
    box.append(empty)
  }
}
$('#search').onclick=()=>{
  query.value=''
  results()
  finder.showModal()
  query.focus()
}
query.oninput=results
finder.addEventListener('keydown',e=>{
  const all=$$('#results a')
  if(!all.length)return
  if(e.key==='Enter'&&e.target===query){all[0].click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const pos=all.indexOf(e.target)
  if(e.key==='ArrowDown')all[(pos+1)%all.length].focus()
  else if(pos===0)query.focus()
  else all[pos<0?all.length-1:pos-1].focus()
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
