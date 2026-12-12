// Only these named, first-party components can be embedded in Markdown.
const labs = new Map([
  ['hill', {
    title:'Gaussian hill', control:'Width', min:0.08, max:0.48, step:0.01, initial:0.22,
    description:'A wireframe hill with a fixed peak and adjustable width.',
    fallback:'A wider hill has gentler slopes. Its peak stays at the same height.'
  }],
  ['softmax', {
    title:'Softmax temperature', control:'Temperature', min:0.1, max:4, step:0.05, initial:1,
    description:'Probabilities for four logits at the selected temperature.',
    fallback:'At temperature 1, the logits 2, 1, 0 and −1 give probabilities of about 64%, 24%, 9% and 3%.'
  }],
  ['gradient-descent', {
    title:'Gradient descent', control:'Learning rate', min:0.05, max:1.25, step:0.05, initial:0.25,
    description:'Position over eight steps on the loss curve L(x) = x², starting from x = 4.',
    fallback:'For L(x) = x², a learning rate of 0.25 halves the distance to zero at each step.'
  }]
])

export function experiment(name) {
  const lab=labs.get(name)
  if (!lab) throw Error('Unknown experiment: '+name)
  const {title,control,min,max,step,initial,description,fallback}=lab
  return `<figure class="surface" data-experiment="${name}">
    <figcaption>${title}<button type="button" hidden>Reset</button></figcaption>
    <div class="plot" hidden><svg viewBox="0 0 540 236" role="img" aria-label="${description}"></svg></div>
    <label hidden>${control}<input aria-label="${control}" type="range" min="${min}" max="${max}" value="${initial}" step="${step}"><output>${initial.toFixed(2)}</output></label>
    <p class="observation">${fallback}</p>
  </figure>`
}

export function enableExperiments(md) {
  md.core.ruler.after('inline','experiments',state=>{
    const tokens=state.tokens
    for (let i=1;i<tokens.length-1;i++) {
      const t=tokens[i]
      if (t.type!=='inline'||tokens[i-1].type!=='paragraph_open'||tokens[i+1].type!=='paragraph_close') continue
      const hit=t.content.trim().match(/^\[(?:hill-demo|experiment:([a-z0-9-]+))\]$/)
      if (!hit) continue
      const block=new state.Token('html_block','',0)
      block.content=experiment(hit[1]||'hill')+'\n'
      tokens.splice(i-1,3,block)
    }
  })
}
