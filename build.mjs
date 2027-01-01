// Builds dist/ from content/ and src/. No dependencies: node build.mjs
//
// SITE_URL    where the site will live, with a trailing slash
// NTFY_TOPIC  ntfy.sh topic for the demo's "someone opened it" ping; left out if unset

import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { page } from './src/page.mjs'

const url = process.env.SITE_URL || 'https://alexwilder-dev.github.io/da-daniela/'
const topic = process.env.NTFY_TOPIC || ''
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const json = (f) => JSON.parse(read(f))
const stamp = (s) => createHash('sha256').update(s).digest('hex').slice(0, 8)

const site = json('content/site.json')
const menu = json('content/menu.json')
const css = read('src/site.css')
const js = read('src/site.js')
// every pizza that has a picture
const baked = readdirSync(new URL('public/img', import.meta.url)).filter((f) => f.startsWith('pizza-')).map((f) => f.slice(6, -5))

rmSync(new URL('dist', import.meta.url), { recursive: true, force: true })
mkdirSync(new URL('dist', import.meta.url))
cpSync(new URL('public', import.meta.url), new URL('dist', import.meta.url), { recursive: true })

const ping = topic ? read('src/ping.html').replace('YOUR-NTFY-TOPIC', topic) : ''
const demo = new URL(url).hostname.endsWith('github.io')

writeFileSync(new URL('dist/site.css', import.meta.url), css)
writeFileSync(new URL('dist/site.js', import.meta.url), js)
writeFileSync(new URL('dist/index.html', import.meta.url), page({ site, menu, url, demo, ping, baked, v: { css: stamp(css), js: stamp(js) } }))
writeFileSync(new URL('dist/robots.txt', import.meta.url), `User-agent: *\nAllow: /\n`)
console.log(`Built dist/ for ${url}${topic ? '' : ' (no NTFY_TOPIC, so no visit ping)'}`)
