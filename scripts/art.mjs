// Project a sampled height field onto a slanted grid. Draw the far rows first.
const n = v => +v.toFixed(2)
const range = length => Array.from({length}, (_, i) => i)
const points = ps => ps.map(([x,y])=>`${n(x)},${n(y)}`).join(' ')
const line = (ps, extra='') => `<polyline points="${points(ps)}" ${extra}/>`
const path = (d, extra='') => `<path d="${d}" ${extra}/>`
const dot = (x,y,r,extra='') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" ${extra}/>`
export function project(u, v) {
  const bump = (x,y,w,h) => Math.exp(-(((u-x)/w)**2+((v-y)/h)**2))
  const z = 166*bump(.635,.42,.174,.35) + 69*bump(.302,.28,.2,.28)
    + 48*bump(.94,.86,.175,.29) + 30*bump(.35,1,.21,.22)
    - 37*bump(.24,.73,.205,.27) - 15*bump(.82,.22,.14,.23)
  return [107 + 530*u - 146*v, 137 + v*150 - 19*u - z]
}
export function landscape() {
  const rows = 49, cols = 79
  const mesh = range(rows+1).map(i=> range(cols+1).map(j=>project(j/cols,i/rows)))
  const strips = mesh.map((row,i)=>{
    const sides = i?row.map(([x,y],j)=>`M${points([mesh[i-1][j],[x,y]])}`).join(''):''
    const mask = i?line([...mesh[i-1],...row.slice().reverse()],'stroke="none" fill="var(--paper)" opacity=".94"'):''
    return mask + path(sides,'opacity=".65"') + line(row,'class="ridge"')
  }).join('\n')
  const markers = [[.63,.35],[.303,.31],[.82,.8],[.43,.74]].map(([u,v],i)=>{
    const [x,y] = project(u,v)
    return dot(x,y,6.8,'fill="var(--blue)" opacity=".1"')+dot(x,y,3.3,'fill="var(--blue)" stroke="var(--paper)" stroke-width="1.2"')
  }).join('')
  return `<svg aria-hidden="true" viewBox="0 0 600 318">
    <defs>
      <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="var(--blue)" opacity=".26"/></pattern>
      <radialGradient id="halo" cx=".54" cy=".49" r=".53"><stop offset="0.47" stop-color="white"/><stop offset=".78" stop-color="white" stop-opacity=".72"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
      <mask id="fade"><rect width="100%" height="100%" fill="url(#halo)"/></mask>
    </defs>
    <g mask="url(#fade)">
      <rect width="600" height="318" fill="url(#dots)"/>
      <g class="static-mesh" stroke="var(--lineart)" stroke-width=".82" stroke-linejoin="round" fill="none">${strips}</g>
    </g>
    <g fill="none" stroke="var(--blue)" opacity=".55" stroke-width="1.1">${[[128,74],[486,47],[559,200],[235,288],[51,183]].map(([x,y])=>path(`M${x-4} ${y}h8m-4 -4v8`)).join('')}</g>
    <g class="static-mesh">${markers}</g>
  </svg>`
}

export function illustration(kind) {
  let art='', color='#2559ec', bg='#ecf3ff'
  if(kind==='hill'){
    const pos=(u,v)=>[46+125*u-37*v,50+41*v-54*Math.exp(-(((u-.53)/.235)**2+((v-.43)/.33)**2))]
    const grid=range(19).map(i=>range(37).map(j=>pos(j/36,i/18)))
    art=grid.map((row,i)=>{
      const fill=i?line([...grid[i-1],...row.slice().reverse()],'fill="#ecf3ff" stroke="none"'):''
      const sides=i?path(row.map((p,j)=>`M${points([grid[i-1][j],p])}`).join(''),'opacity=".46"'):''
      return fill+sides+line(row)
    }).join('')
  } else if(kind==='gradient') {
    color='#7355d9'; bg='#f2efff'
    const curve=(t,r)=>[90+70*r*Math.cos(t),87+23*r*Math.sin(t)-46*r*r+10*r*r*Math.sin(t*2)]
    art=range(14).map(i=>line(range(85).map(k=>curve(k*Math.PI/42,(i+1)/14)))).join('')
    art+=range(32).map(k=>line(range(21).map(i=>curve(k*Math.PI/16,i/20)),'opacity=".58"')).join('')
    const steps=range(6).map(i=>curve(-2.77+i*.27,1-i*.176))
    art+=line(steps,'stroke-width="1.6"')+steps.map(([x,y])=>dot(x,y,2.7,'fill="currentColor" stroke="white"')).join('')
  } else if(kind==='layers') {
    color='#047e77'; bg='#e3f7f4'
    art=[0,1,2].map(i=>`<g transform="translate(0 ${i*-16})">${path('M90 43 136 67 90 91 44 67Z','fill="currentColor" fill-opacity=".13" stroke-width="1.3"')}
    ${path('M44 67v4L90 95 136 71v-4M90 91v4')}
    ${i===2?range(5).map(k=>line([[59+7*k,66-3.65*k],[90+7*k,82-3.65*k]])).join(''):''}</g>`).join('')
  } else if(kind==='chip') {
    color='#ce670c'; bg='#fff3e7'
    art=range(4).map(i=>`<g transform="rotate(${i*90} 90 54)">${range(7).map(k=>path(`M${72+6*k} 28v-7l${4*(k-3)} -8v-5`)+dot(72+6*k+4*(k-3),8,1.5,'fill="currentColor"')).join('')}</g>`).join('')
    art+='<rect x="64" y="28" width="52" height="52" rx="6" fill="currentColor" fill-opacity=".12"/><rect x="72" y="36" width="36" height="36" rx="3"/>'
  } else {
    const nodes=[4,6,6,3].map((count,j)=>range(count).map(i=>[32+j*39,54+(i-(count-1)/2)*14]))
    art=nodes.slice(1).map((col,j)=>col.map(a=>nodes[j].map(b=>line([a,b],'opacity=".48"')).join('')).join('')).join('')
    art+=nodes.flat().map(([x,y],idx)=>dot(x,y,3.65,`fill="${idx%3===0?'currentColor':'white'}" stroke-width="1.4"`)).join('')
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 108" color="${color}">
    <defs><pattern id="dot" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".63" fill="currentColor" opacity=".2"/></pattern></defs>
    <rect width="180" height="108" fill="${bg}"/><rect width="180" height="108" fill="url(#dot)"/>
    <g fill="none" stroke="currentColor" stroke-width=".85" stroke-linejoin="round">${art}</g></svg>`
}
