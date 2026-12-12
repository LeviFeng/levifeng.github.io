// All drawing inputs are numeric. Markdown only selects a named experiment.
;(()=>{
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const point=(x,y)=>x.toFixed(2)+','+y.toFixed(2)
  const text=(x,y,label,align='start')=>`<text x="${x}" y="${y}" text-anchor="${align}">${label}</text>`
  const line=points=>`<polyline points="${points.join(' ')}" fill="none" stroke="currentColor"/>`

  function hill(width) {
    const plot=range(29,row=>line(range(91,col=>{
      const u=col/90,v=row/28
      const z=Math.exp(-(((u-.5)/width)**2+((v-.5)/.3)**2))
      return point(125+390*u-100*v,124+98*v-140*z)
    }))).join('')
    return [plot,`The peak stays at 1. At u = ${(.5+width).toFixed(2)} on the centerline, the height is 0.37.`]
  }

  function softmax(temperature) {
    const logits=[2,1,0,-1]
    const weights=logits.map(x=>Math.exp((x-Math.max(...logits))/temperature))
    const sum=weights.reduce((a,b)=>a+b,0)
    const percentage=weights.map(w=>w*100/sum)
    const plot=text(14,24,'Logit')+text(528,24,'Probability','end')+percentage.map((p,i)=>{
      const y=i*48+48
      return text(38,y+18,logits[i],'middle')+
        `<rect x="82" y="${y}" width="338" height="23" rx="4" fill="var(--rule)"/>
        <rect x="82" y="${y}" width="${p*3.38}" height="23" rx="4" fill="var(--blue)"/>`+
        text(528,y+18,p.toFixed(1)+'%','end')
    }).join('')
    return [plot,`The top logit gets ${percentage[0].toFixed(1)}% of the probability. Higher temperatures spread it more evenly.`]
  }

  function descent(rate) {
    const values=range(9,i=>4*(1-2*rate)**i)
    const bound=Math.max(...values.map(Math.abs))
    const x=i=>88+53*i, y=v=>106-80*v/bound
    const plot=[-bound,0,bound].map(v=>
      text(76,y(v)+6,Number(v.toFixed(1)),'end')+
      `<path d="M84 ${y(v)}H518" stroke="var(--rule)"/>`).join('')+
      `<g stroke-width="2.5">${line(values.map((v,i)=>point(x(i),y(v))))}</g>`+
      values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="var(--blue)" stroke="var(--soft)" stroke-width="2"/>`+
        text(x(i),222,i,'middle')).join('')
    const trend=rate===1?'oscillates without converging':rate>1?'moves away from zero':
      rate===.5?'reaches zero in one step':rate>.5?'alternates as it approaches zero':'approaches zero'
    return [plot,`For L(x) = x², x ${trend}. After 8 steps, x = ${Number(values[8].toPrecision(4))}.`]
  }
  const renderers={hill,softmax,'gradient-descent':descent}
  for (const figure of document.querySelectorAll('[data-experiment]')) {
    const input=figure.querySelector('input')
    const reset=figure.querySelector('button')
    const render=renderers[figure.dataset.experiment]
    function draw() {
      const value=Number(input.value)
      const [svg,description]=render(value)
      figure.querySelector('svg').innerHTML=svg
      figure.querySelector('output').value=value.toFixed(2)
      figure.querySelector('.observation').textContent=description
      reset.disabled=input.value===input.defaultValue
    }
    draw()
    for (const node of figure.querySelectorAll('[hidden]')) node.hidden=false
    input.addEventListener('input',draw)
    reset.addEventListener('click',()=>{
      input.value=input.defaultValue
      draw()
      input.focus()
    })
  }
})()
