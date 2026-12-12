import {createCanvas, GlobalFonts, Path2D} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
import {project} from './art.mjs'

const blue = '#245afa'
const ink = '#101828'
const mono = 'BlogMono'
const sans = 'BlogGeist'
const mark = new Path2D(readFileSync('public/mark.svg','utf8').match(/ d="([^"]+)"/)[1])
for (const [font, alias] of [['geist',sans],['geist-mono',mono]]) {
  const path = 'node_modules/@fontsource-variable/'+font+'/files/'+font+'-latin-wght-normal.woff2'
  if (!GlobalFonts.registerFromPath(path, alias)) throw Error('Cannot load '+font+' for share cards')
}

// The same projection as the home page, drawn back to front at card resolution.
function terrain(ctx) {
  ctx.save()
  ctx.translate(537, 270)
  ctx.scale(1.47, 1.47)
  ctx.strokeStyle = '#3971ff'
  ctx.lineWidth = .86
  ctx.lineJoin = 'round'
  ctx.fillStyle = '#f6f9ff'
  let last = []
  for (let row=0; row<=43; row++) {
    const points = Array.from({length:72}, (_,i)=>project(i/71,row/43))
    if (last.length) {
      ctx.beginPath()
      for (const p of [...points,...last.slice().reverse()]) ctx.lineTo(...p)
      ctx.fill()
      ctx.beginPath()
      points.forEach((p,i)=>{ctx.moveTo(...last[i]);ctx.lineTo(...p)})
      ctx.globalAlpha=.62
      ctx.stroke()
      ctx.globalAlpha=1
    }
    ctx.beginPath()
    for (const p of points) ctx.lineTo(...p)
    ctx.stroke()
    last=points
  }
  for (const [u,v] of [[.635,.41],[.305,.3],[.44,.72]]) {
    const p = project(u,v)
    for (const [radius,color] of [[10,'#225aff2b'],[5.5,'white'],[4,blue]]) {
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.arc(...p,radius,0,Math.PI*2)
      ctx.fill()
    }
  }
  ctx.restore()
  const fade=ctx.createLinearGradient(525,0,950,0)
  fade.addColorStop(0,'white')
  fade.addColorStop(1,'#ffffff00')
  ctx.fillStyle=fade
  ctx.fillRect(0,0,1200,630)
}

function headline(ctx,title) {
  // Measure actual glyphs and reduce the size before shortening unusually long titles.
  for (let size=70;size>=42;size-=2) {
    ctx.font='700 '+size+'px '+sans
    const lines=['']
    const fits = s=>ctx.measureText(s).width<=700
    for (const word of title.trim().split(/\s+/)) {
      const joined=(lines.at(-1)+' '+word).trim()
      if (fits(joined)) lines[lines.length-1]=joined
      else {
        if (lines.at(-1)) lines.push('')
        for (const char of word) {
          if (!fits(lines.at(-1)+char)) lines.push('')
          lines[lines.length-1]+=char
        }
      }
      if (lines.length>5) break
    }
    const limit=Math.floor(254/(size*1.1))
    if (lines.length>limit && size>42) continue
    if (lines.length>1 && !lines.at(-1).includes(' ')) {
      const words=lines.at(-2).split(' ')
      const pair=words.at(-1)+' '+lines.at(-1)
      if (words.length>1 && fits(pair)) {
        lines[lines.length-2]=words.slice(0,-1).join(' ')
        lines[lines.length-1]=pair
      }
    }
    if (lines.length>limit) {
      lines.length=limit
      let last=Array.from(lines.at(-1))
      while (!fits(last.join('')+'…')) last.pop()
      lines[limit-1]=last.join('').trimEnd()+'…'
    }
    const y=304-(lines.length-1)*size*.55
    ctx.fillStyle=ink
    lines.forEach((line,i)=>ctx.fillText(line,72,y+i*size*1.1))
    return y+(lines.length-1)*size*1.1+69
  }
}

export function shareCard(site, title, label) {
  const canvas=createCanvas(1200,630)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#f6f9ff'
  ctx.fillRect(0,0,1200,630)
  ctx.fillStyle='#bed2ff'
  for(let y=20;y<630;y+=24)for(let x=520;x<1200;x+=24)ctx.fillRect(x,y,2,2)
  terrain(ctx)
  ctx.save()
  ctx.translate(72,58)
  ctx.fillStyle=blue
  ctx.fill(mark)
  ctx.restore()
  ctx.fillStyle=ink
  ctx.font='600 34px '+sans
  ctx.fillText(site.name,126,90,650)
  ctx.fillStyle=blue
  for (const [x,y] of [[813,111],[1110,78],[756,535]]) {
    ctx.fillRect(x-7,y,16,2)
    ctx.fillRect(x,y-7,2,16)
  }
  const labelY=headline(ctx,title)
  ctx.fillStyle=blue
  ctx.font='500 25px '+mono
  ctx.fillText(label,74,labelY,650)
  ctx.fillStyle='#52617b'
  ctx.font='400 23px '+mono
  ctx.fillText(new URL(site.url).host,74,568,525)
  return canvas.toBuffer('image/png')
}
