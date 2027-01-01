// Draws og.jpg and the icons from the same photo, blossom and lettering as the page.
//
//     node build.mjs && node tools/cards.mjs      needs Playwright

import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = new URL('../public/', import.meta.url)
const uri = (f, type) => `data:${type};base64,${readFileSync(new URL(f, root)).toString('base64')}`
const font = `@font-face { font-family: Bodoni; font-style: italic; src: url(${uri('fonts/BodoniModa-500i.woff2', 'font/woff2')}) } @font-face { font-family: Lato; src: url(${uri('fonts/Lato-400.woff2', 'font/woff2')}) }`

const browser = await chromium.launch()
const shot = async (width, height, html, file, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(`<style>${font} * { margin: 0; box-sizing: border-box } body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: #15100d; color: #f3e3c9 }</style>${html}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(200)
  await page.screenshot({ path: new URL(file, root).pathname, ...opts })
  await page.close()
  console.log(file, Math.round(statSync(new URL(file, root)).size / 1024) + 'KB')
}

await shot(1200, 630, `<style>
  .room { position: absolute; right: 0; top: 0; width: 760px; height: 630px }
  .room img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 34%; filter: brightness(1.3) }
  .room::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, #15100d 0, #15100dcc 15%, #15100d40 40%, #15100d00 58%), linear-gradient(0deg, #15100d 0, #15100d99 30%, #15100d00 58%) }
  h1 { position: absolute; left: 50px; bottom: 148px; font: italic 500 172px/1 Bodoni; letter-spacing: -.02em; white-space: nowrap }
  p { position: absolute; left: 64px; bottom: 54px; font: 400 32px/1.35 Lato }
</style>
<div class="room"><img src="${uri('img/room.jpg', 'image/jpeg')}"></div>
<h1>Da Daniela</h1>
<p>Pizzeria and Italian restaurant<br>49 Shirland Road, Maida Vale</p>`, 'og.jpg', { type: 'jpeg', quality: 86 })

const icon = (s) => `<style>body { background: #b3291c; display: grid; place-items: center } b { font: italic 500 ${s * 0.8}px/1 Bodoni; color: #fff6e9; translate: ${s * -0.03}px ${s * -0.02}px }</style><b>D</b>`
await shot(180, 180, icon(180), 'apple-touch-icon.png')
await shot(32, 32, icon(32), 'favicon-32.png')
await browser.close()
