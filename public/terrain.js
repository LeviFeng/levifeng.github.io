// Animate the same points that the static SVG uses. The SVG stays visible
// until a frame is ready, and remains the fallback for print and no JS.
(() => {
  const area = document.querySelector('.terrain')
  const canvas = area?.querySelector('canvas')
  const ctx = canvas?.getContext('2d')
  if (!ctx) return

  const toggle = area.querySelector('.motion')
  const coordinates = area.querySelector('.coordinates')
  const values = coordinates.querySelectorAll('b')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ridges = [...area.querySelectorAll('.ridge')]
  if (!ridges.length) return
  const rows = ridges.length - 1
  const cols = ridges[0].points.numberOfItems - 1
  const grid = ridges.map((line, i) => Array.from({length: cols+1}, (_, j) => {
    const {x,y} = line.points.getItem(j)
    const u = j / cols, v = i / rows
    const a = 8*u + 3*v, b = 5*u - 5*v
    return {
      x, y, u, v, originX: x, originY: y,
      // Precompute the spatial terms of two crossing waves.
      ax: Math.sin(a), ay: Math.cos(a), bx: Math.sin(b), by: Math.cos(b),
      lift: Math.max(0, Math.min(1, (y-10)/45)),
      height: (137 + 150*v - 19*u - y)/166
    }
  }))
  const pointer = {x: 300, y: 159, strength: 0, active: false}
  let paused = reduced.matches, visible = false, frame = 0, last = 0, time = 0
  let paper, accent, lineColor, glow, weight
  try { paused ||= localStorage.getItem('blog-motion') === 'paused' } catch {}

  function project(dt) {
    const rise = Math.min(1, time / 1.2)
    const a = 9 * rise * Math.cos(.86*time), b = 9 * rise * Math.sin(.86*time)
    const c = 5 * rise * Math.cos(.54*time), d = 5 * rise * Math.sin(.54*time)
    const drift = 14 * Math.sin(.57*time)
    pointer.strength += (Number(pointer.active)-pointer.strength) * (1-Math.exp(-6*dt))
    for (const row of grid) {
      for (const p of row) {
        p.x = p.originX + drift*p.height
        const dx = p.x-pointer.x, dy = p.originY-pointer.y
        const radius = Math.max(0, 1-(dx*dx+dy*dy)/12544)
        const push = 26 * pointer.strength * radius**3
        const wave = p.ax*a - p.ay*b + p.bx*c + p.by*d
        p.y = p.originY + (wave-push)*p.lift
      }
    }
  }

  // Cover the portions of distant rows that fall behind each ridge.
  function drawRow(row, previous) {
    ctx.beginPath()
    for (const p of row) ctx.lineTo(p.x,p.y)
    if (previous) {
      for (let j=cols;j>=0;j--) ctx.lineTo(previous[j].x,previous[j].y)
      ctx.fillStyle = paper
      ctx.fill()
      ctx.beginPath()
      for (let j=0;j<=cols;j++) {
        ctx.moveTo(previous[j].x,previous[j].y)
        ctx.lineTo(row[j].x,row[j].y)
      }
      ctx.globalAlpha = .61
      ctx.stroke()
      ctx.beginPath()
      for (const p of row) ctx.lineTo(p.x,p.y)
    }
    ctx.globalAlpha = .95
    ctx.stroke()
  }

  function node(x,y,radius,intensity) {
    ctx.globalAlpha = intensity
    ctx.drawImage(glow,x-15,y-15,30,30)
    ctx.beginPath()
    ctx.arc(x,y,radius,0,Math.PI*2)
    ctx.fillStyle = accent
    ctx.fill()
    ctx.lineWidth = 1.2
    ctx.strokeStyle = paper
    ctx.stroke()
  }

  // Draw a short luminous trace along a row, interpolating between vertices.
  function trace(row,phase) {
    const t = phase % 1, position = t*cols
    const end = Math.floor(position), start = Math.max(0,end-10)
    const p = row[end], next = row[end+1], f = position-end
    const x = p.x + (next.x-p.x)*f, y = p.y + (next.y-p.y)*f
    const alpha = Math.min(1,t*6,(1-t)*6)
    ctx.lineWidth = 1.7
    ctx.strokeStyle = accent
    for(let i=start;i<=end;i++){
      ctx.beginPath()
      ctx.moveTo(row[i].x,row[i].y)
      if(i===end)ctx.lineTo(x,y)
      else ctx.lineTo(row[i+1].x,row[i+1].y)
      ctx.globalAlpha = alpha*(1-(position-i)/11)
      ctx.stroke()
    }
    node(x,y,3.4,alpha)
  }

  // Rows run left to right. Check the slope in front of the sample at its
  // projected x so the readout doesn't jump to the far side of a ridge.
  function behindRidge(p, rowIndex) {
    for (let i=rowIndex+1;i<=rows;i++) {
      const row=grid[i]
      if (p.x<row[0].x || p.x>row[cols].x) continue
      let left=0, right=cols
      while (right-left>1) {
        const mid=(left+right)>>1
        if (row[mid].x<p.x) left=mid
        else right=mid
      }
      const a=row[left], b=row[right]
      const y=a.y+(b.y-a.y)*(p.x-a.x)/(b.x-a.x)
      if (y<p.y) return true
    }
    return false
  }

  // Sample the nearest visible vertex, using the same height scale as art.mjs.
  // Also works while paused, without starting a new animation loop.
  function probe() {
    let nearest, distance = 34**2
    if (pointer.active) {
      for (let i=rows;i>=0;i--) {
        for (const p of grid[i]) {
          const d = (p.x-pointer.x)**2 + (p.y-pointer.y)**2
          if (d<distance && !behindRidge(p,i)) { nearest=p; distance=d }
        }
      }
    }
    coordinates.classList.toggle('visible',!!nearest)
    if (!nearest) return
    const {u,v,x,y,originY,height} = nearest
    const z = height + (originY-y)/166
    const sample = [u,v,z]
    for(let i=0;i<3;i++){
      const label = sample[i].toFixed(3)
      if (values[i].textContent!==label) values[i].textContent=label
    }
    node(x,y,5.3,1)
    ctx.beginPath()
    ctx.arc(x,y,9,0,Math.PI*2)
    ctx.strokeStyle = accent
    ctx.globalAlpha = .65
    ctx.stroke()
  }

  function paint() {
    ctx.clearRect(0,0,600,318)
    ctx.lineWidth = weight
    ctx.lineJoin = 'round'
    ctx.strokeStyle = lineColor
    for (let i=0;i<=rows;i++) drawRow(grid[i],grid[i-1])
    for (const [u,v] of [[.63,.35],[.3,.31],[.82,.8],[.43,.74]]) {
      const p = grid[Math.round(v*rows)][Math.round(u*cols)]
      node(p.x,p.y,3.2,.96)
    }
    trace(grid[Math.round(.47*rows)],time/12+.16)
    trace(grid[Math.round(.81*rows)],time/16+.63)
    probe()
    ctx.globalAlpha = 1
  }

  function resize() {
    const scale = Math.min(3,Math.max(1.25,area.clientWidth/600 * devicePixelRatio * 1.4))
    canvas.width = Math.round(600*scale)
    canvas.height = Math.round(318*scale)
    ctx.setTransform(canvas.width/600,0,0,canvas.height/318,0,0)
    weight = area.clientWidth<440 ? 1 : .83
    const style = getComputedStyle(area)
    paper = style.getPropertyValue('--paper').trim()
    accent = style.getPropertyValue('--blue').trim()
    lineColor = style.getPropertyValue('--lineart').trim()
    glow = document.createElement('canvas')
    glow.width = glow.height = 60
    const brush = glow.getContext('2d')
    const grad = brush.createRadialGradient(30,30,0,30,30,30)
    grad.addColorStop(0,accent+'96')
    grad.addColorStop(1,accent+'00')
    brush.fillStyle = grad
    brush.fillRect(0,0,60,60)
    paint()
  }

  function update(now) {
    frame = requestAnimationFrame(update)
    // Limit the decorative animation to 30 fps, including on high-refresh displays.
    if (last && now-last < 32) return
    const dt = last ? Math.min(.08,(now-last)/1000) : 0
    last = now
    time += dt
    project(dt)
    paint()
  }
  function sync() {
    cancelAnimationFrame(frame)
    last = 0
    clearPoint()
    if (visible && !paused && !document.hidden && !document.querySelector('dialog[open]')) {
      frame = requestAnimationFrame(update)
    }
    toggle.classList.toggle('paused',paused)
    toggle.title = paused ? 'Play animation' : 'Pause animation'
    toggle.setAttribute('aria-label',toggle.title)
  }
  toggle.onclick = () => {
    paused = !paused
    try { localStorage.setItem('blog-motion',paused?'paused':'playing') } catch {}
    sync()
  }
  function point(event) {
    if (event.target.closest('button')) return clearPoint()
    const rect = area.getBoundingClientRect()
    pointer.x = (event.clientX-rect.left) * 600/rect.width
    pointer.y = (event.clientY-rect.top) * 318/rect.height
    pointer.active = true
    if (paused) paint()
  }
  function clearPoint() {
    if (!pointer.active) return
    pointer.active = false
    paint()
  }
  area.addEventListener('pointermove', point)
  area.addEventListener('pointerdown', point)
  area.addEventListener('pointerleave',clearPoint)
  area.addEventListener('pointercancel',clearPoint)
  area.addEventListener('pointerup',e=>{if(e.pointerType==='touch')clearPoint()})
  window.addEventListener('blur',clearPoint)
  window.addEventListener('scroll',clearPoint,{passive:true})
  reduced.addEventListener('change',()=>{
    if (reduced.matches) paused = true
    sync()
  })
  document.addEventListener('visibilitychange',sync)
  const modals = new MutationObserver(sync)
  document.querySelectorAll('dialog').forEach(d=>modals.observe(d,{attributes:true,attributeFilter:['open']}))
  new MutationObserver(resize).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
  new ResizeObserver(resize).observe(area)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(area)
  resize()
  sync()
  area.classList.add('enhanced')
  toggle.hidden = false
})()
