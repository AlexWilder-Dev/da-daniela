// The link preview and the icons, drawn with the site's own picture and lettering.
// node tools/cards.mjs <hero-wide-both.png>      needs Playwright
import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const pub = new URL('../public/', import.meta.url)
const uri = (f, type) => `data:${type};base64,${readFileSync(f).toString('base64')}`
const face = (name, file) => `@font-face { font-family: ${name}; src: url(${uri(new URL(`fonts/${file}.woff2`, pub), 'font/woff2')}) }`
const fonts = face('Yeseva', 'YesevaOne-400') + face('Sans', 'AlegreyaSans-700')
const browser = await chromium.launch()

const shot = async (w, h, body, file, opts) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.setContent(`<style>${fonts} * { margin: 0; box-sizing: border-box } body { width: ${w}px; height: ${h}px; overflow: hidden; background: #0b0604; color: #ffe9cf }</style>${body}`)
  await page.evaluate(() => document.fonts.ready)
  const out = new URL(file, pub)
  writeFileSync(out, await page.screenshot(opts))
  console.log(file, Math.round(statSync(out).size / 1024) + 'KB')
  await page.close()
}

await shot(1200, 630, `<style>
  img { position: absolute; width: 1200px; left: 0; bottom: -44px }
  body::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, #0b0604c0, #0b060470 34%, #0b060400 56%) }
  div { position: absolute; z-index: 1; left: 56px; bottom: 52px }
  h1 { font: 400 112px/1 Yeseva; letter-spacing: -.01em; margin-left: -4px; white-space: nowrap }
  p { font: 700 31px/1.32 Sans; margin-top: 20px }
</style><img src="${uri(process.argv[2], 'image/png')}"><div><h1>Da Daniela</h1><p>Pizza, pasta and your own bottle<br>49 Shirland Road, Maida Vale</p></div>`, 'og.jpg', { type: 'jpeg', quality: 84 })

const icon = (s) => `<style>body { display: grid; place-items: center } b { font: 400 ${s * 0.8}px/1 Yeseva; color: #ffb25e; translate: 0 ${s * -0.02}px }</style><b>D</b>`
await shot(180, 180, icon(180), 'apple-touch-icon.png', { type: 'png' })
await shot(32, 32, icon(32), 'favicon-32.png', { type: 'png' })
await browser.close()
