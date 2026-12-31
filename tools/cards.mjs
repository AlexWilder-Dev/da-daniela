// Draws og.jpg and the icons from the same photo, blossom and lettering as the page.
//
//     node build.mjs && node tools/cards.mjs      needs Playwright

import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = new URL('../public/', import.meta.url)
const uri = (f, type) => `data:${type};base64,${readFileSync(new URL(f, root)).toString('base64')}`
const font = `@font-face { font-family: Rozha; src: url(${uri('fonts/RozhaOne-400.woff2', 'font/woff2')}) } @font-face { font-family: Lato; src: url(${uri('fonts/Lato-400.woff2', 'font/woff2')}) }`

const browser = await chromium.launch()
const shot = async (width, height, html, file, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(`<style>${font} * { margin: 0; box-sizing: border-box } body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: #fff; color: #1d1a18 }</style>${html}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(200)
  await page.screenshot({ path: new URL(file, root).pathname, ...opts })
  await page.close()
  console.log(file, Math.round(statSync(new URL(file, root)).size / 1024) + 'KB')
}

await shot(1200, 630, `<style>
  .stage { position: absolute; right: 0; top: 0; width: 620px; height: 758px }
  .stage img { position: absolute; left: 0; top: 0; width: 100% }
  .room { clip-path: inset(30.5% 0 0 0) }
  h1 { position: absolute; left: 50px; top: 62px; font: 400 164px/1 Rozha; letter-spacing: -.02em; white-space: nowrap }
  p { position: absolute; left: 56px; font: 400 33px/1.35 Lato }
</style>
<div class="stage"><img class="room" src="${uri('img/room.jpg', 'image/jpeg')}"><img src="${uri('img/blossom-1240.webp', 'image/webp')}"></div>
<h1>Da Daniela</h1>
<p style="top:262px">Pizzeria and<br>Italian restaurant</p>
<p style="top:492px">49 Shirland Road<br>Maida Vale</p>`, 'og.jpg', { type: 'jpeg', quality: 84 })

const icon = (s) => `<style>body { background: #b3126e; display: grid; place-items: center } b { font: 400 ${s * 0.86}px/1 Rozha; color: #fff; translate: 0 ${s * -0.02}px }</style><b>D</b>`
await shot(180, 180, icon(180), 'apple-touch-icon.png')
await shot(32, 32, icon(32), 'favicon-32.png')
await browser.close()
