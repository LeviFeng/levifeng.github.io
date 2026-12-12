// One pageview per published document. Skip the tracker entirely for opt-outs.
;(() => {
  if (location.origin !== 'https://levifeng.github.io' ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1') return
  try {
    if (localStorage.getItem('umami.disabled')) return
  } catch { return }

  const website = document.currentScript.dataset.websiteId
  const canonical = document.querySelector('link[rel="canonical"]')
  if (!website || !canonical) return
  const page = new URL(canonical.href)
  if (page.origin !== location.origin) return

  // Exclude foreign paths, query strings and fragments, including from referrers.
  let referrer = ''
  if (document.referrer) {
    try {
      const source = new URL(document.referrer)
      if (['http:', 'https:'].includes(source.protocol) && source.hostname !== page.hostname) {
        referrer = source.protocol + '//' + source.hostname + '/'
      }
    } catch { /* Treat unparseable sources as direct traffic. */ }
  }
  const script = document.createElement('script')
  script.src = 'https://cloud.umami.is/script.js'
  script.async = true
  script.referrerPolicy = 'no-referrer'
  script.dataset.websiteId = website
  script.dataset.domains = page.hostname
  script.dataset.autoTrack = 'false'
  script.dataset.fetchCredentials = 'omit'
  script.onload = () => {
    window.umami?.track({website, hostname: page.hostname, url: page.pathname, title: document.title, referrer})
  }
  document.head.append(script)
})()
