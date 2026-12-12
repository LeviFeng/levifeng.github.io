import {createHash, randomBytes} from 'node:crypto'
import {appendFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'

const origin = 'https://levifeng.github.io'
const manifest = 'indexnow-pages.json'
const pending = '.cache/indexnow-batch.json'
const read = path => readFileSync('dist-live/' + path, 'utf8')
const page = /^\/(?:about\.html|posts\.html|posts\/[a-z0-9][a-z0-9-]*\.html)?$/

// The search dialog embeds every post on every page. Exclude it and asset versions.
export function fingerprint(html) {
  const parts = [/<title>.*?<\/title>/s, /<meta name="description" [^>]*>/, /<main\b.*?<\/main>/s]
  const content = parts.map(pattern => {
    const match = html.match(pattern)
    if (!match) throw Error('Missing page content for IndexNow')
    return match[0]
  })
  return createHash('sha256').update(content.join('\n').replaceAll('\r\n', '\n')).digest('hex')
}

export function snapshot(sitemap, load = read) {
  const hashes = {}
  for (const [, href] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(href)
    if (url.href !== origin + url.pathname || !page.test(url.pathname)) throw Error('Unexpected sitemap URL')
    hashes[url.pathname] = fingerprint(load(url.pathname.slice(1) || 'index.html'))
  }
  if (!hashes['/']) throw Error('Missing homepage in sitemap')
  return hashes
}

export function changedPages(previous, current) {
  const paths = new Set([...Object.keys(current), ...Object.keys(previous)])
  return [...paths].filter(path => {
    if (!page.test(path)) throw Error('Unexpected page in IndexNow manifest')
    return current[path] !== previous[path]
  }).map(path => origin + path)
}

async function retryRead(check) {
  for (const pause of [0, 2000, 5000, 10000, 20000]) {
    await delay(pause)
    try {
      return await check()
    } catch (err) {
      if (pause === 20000) throw err
    }
  }
}

async function prepare() {
  const current = snapshot(read('sitemap.xml'))
  // Only current public paths and hashes are deployed. Deleted paths stay off the site.
  writeFileSync('dist-live/' + manifest, JSON.stringify(current))
  const key = randomBytes(16).toString('hex')
  writeFileSync('dist-live/' + key + '.txt', key)
  const previous = await retryRead(async () => {
    const response = await fetch(origin + '/' + manifest + '?v=' + Date.now(), {
      redirect: 'error', signal: AbortSignal.timeout(10000)
    })
    if (response.status === 404) return {} // First IndexNow deployment.
    if (!response.ok) throw Error('Reading the previous deployment returned HTTP ' + response.status)
    const data = await response.json()
    if (!data?.['/']) throw Error('Invalid IndexNow manifest')
    return data
  })
  const urlList = changedPages(previous, current)
  mkdirSync('.cache', {recursive: true})
  writeFileSync(pending, JSON.stringify({key, urlList}))
  console.log('IndexNow: ' + urlList.length + ' changed URLs', urlList)
}

export async function submit({key, urlList}, request = fetch) {
  if (!urlList.length) return
  if (!/^[a-f0-9]{32}$/.test(key) || !urlList.every(url =>
    url.startsWith(origin) && page.test(url.slice(origin.length)))) throw Error('Invalid IndexNow batch')
  await retryRead(async () => {
    const proof = await request(origin + '/' + key + '.txt', {
      redirect: 'error', signal: AbortSignal.timeout(10000)
    })
    if (proof.status !== 200 || await proof.text() !== key) throw Error('IndexNow proof is not live yet')
  })
  const result = await request('https://www.bing.com/indexnow', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
    headers: {'Content-Type': 'application/json; charset=utf-8'},
    body: JSON.stringify({host: new URL(origin).hostname, key, urlList})
  })
  if (![200, 202].includes(result.status)) throw Error('IndexNow returned HTTP ' + result.status)
  return result.status
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'prepare') await prepare()
  else if (process.argv[2] === 'notify') {
    const batch = JSON.parse(readFileSync(pending, 'utf8'))
    const status = await submit(batch)
    const summary = status
      ? 'IndexNow: ' + batch.urlList.length + ' URLs received (HTTP ' + status + ')' +
        (status === 202 ? ', key verification pending.' : '.')
      : 'IndexNow: no page changes. No request sent.'
    console.log(summary)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'status=' + (status || 'skipped') + '\n')
  } else throw Error('Specify prepare or notify')
}
