import {execFileSync} from 'node:child_process'

// Use the last commit touching each post, never the time of an unrelated rebuild.
export function editDates() {
  const dates=new Map()
  const localDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'})
  let history
  try {
    history=execFileSync('git',['log','--format=@%ct','--name-only','--','posts/'],{
      encoding:'utf8',stdio:['ignore','pipe','ignore']
    })
  } catch { return dates } // A standalone source download may have no Git history.
  let date
  for (const line of history.split(/\r?\n/)) {
    if (line.startsWith('@')) date=localDate.format(Number(line.slice(1))*1000)
    else if (line && date && !dates.has(line)) dates.set(line,date)
  }
  return dates
}

export function validDate(value) {
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
}

export function pageInfo(site,path,article) {
  const home=path==='index.html', about=path==='about.html'
  const url=site.url+'/'+(home?'':path)
  const title=article?.title || (home?'Machine learning & software engineering':about?'About me':'All posts')
  const description=article?.summary || (home?site.intro:about
    ? 'Meet '+site.name+', read about the ideas behind this blog, and get in touch.'
    : 'Browse '+site.name+'’s technical articles, interactive experiments and code examples by topic.')
  const label=article ? article.category+'  /  '+article.minutes+' min read'
    : home?'Personal blog':about?'About '+site.name:'Writing by '+site.name
  const card='share/'+path.replace(/\.html$/,'.png')
  return {url,title,description,label,card}
}

export function metadata(site,path,article,escape) {
  if (site.preview || path==='404.html') return '<meta name="robots" content="noindex">'
  const {url,title,description,card}=pageInfo(site,path,article)
  const image=site.url+'/'+card
  const alt=title+' · '+site.name+' — blue wireframe hills'
  const about=site.url+'/about.html'
  const author={'@type':'Person','@id':about+'#author',name:site.name,url:about,
    sameAs:site.github?['https://github.com/'+site.github]:undefined}
  const type=article?'BlogPosting':path==='about.html'?'ProfilePage':path==='posts.html'?'CollectionPage':'WebSite'
  const schema={
    '@context':'https://schema.org','@type':type,url,inLanguage:'en',description,
    name:type==='WebSite'?site.name:title,image,
    ...(type==='ProfilePage'?{mainEntity:author}:{author}),
    ...(article?{headline:article.title,articleSection:article.category,
      mainEntityOfPage:url,datePublished:article.date,dateModified:article.updated}:{}),
  }
  const social={
    'og:title':title+' · '+site.name,'og:description':description,'og:site_name':site.name,
    'og:type':article?'article':'website','og:url':url,'og:locale':'en_US',
    'og:image':image,'og:image:type':'image/png','og:image:width':1200,'og:image:height':630,'og:image:alt':alt,
    ...(article?{'article:published_time':article.date,'article:modified_time':article.updated,
      'article:author':about,'article:section':article.category}:{}),
    'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,
    'twitter:image':image,'twitter:image:alt':alt
  }
  const tags=Object.entries(social).map(([k,v])=>
    `<meta ${k.startsWith('twitter:')?'name':'property'}="${k}" content="${escape(v)}">`)
  return [`<link rel="canonical" href="${escape(url)}">`,
    '<meta name="robots" content="max-image-preview:large">',...tags,
    '<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'].join('\n')
}
