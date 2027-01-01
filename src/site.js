(() => {
  const data = JSON.parse(document.getElementById('data').textContent)
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const upright = matchMedia('(max-aspect-ratio: 4/5)')
  const clamp = (x) => Math.min(1, Math.max(0, x))
  const side = () => (upright.matches ? 'tall' : 'wide')

  /* ---- hours ---- */
  const keys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const mins = (t) => { const [h, m] = t.split(':'); return h * 60 + +m }
  const clock = (n) => {
    const h = Math.floor(n / 60) % 24, m = n % 60
    if (h === 12 && !m) return 'noon'
    return `${h % 12 || 12}${m ? '.' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`
  }
  // The time in London, wherever the visitor is. ?now=2027-01-05T18:40 sets it by hand.
  const london = () => {
    const set = new URLSearchParams(location.search).get('now')
    const m = set && set.match(/^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)$/)
    if (m) return { date: m[1], at: m[2] * 60 + +m[3] }
    const f = {}
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach((p) => { f[p.type] = p.value })
    return { date: `${f.year}-${f.month}-${f.day}`, at: f.hour * 60 + +f.minute }
  }
  const later = (date, n) => new Date(Date.parse(date + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10)
  const key = (date) => keys[new Date(date + 'T12:00Z').getUTCDay()]
  const span = (date) => data.hours[key(date)].map(mins)
  const now = london(), [opens, closes] = span(now.date)
  const odd = data.unconfirmed.includes(now.date), open = !odd && now.at >= opens && now.at < closes
  const status = odd ? 'New Year hours, ring us first'
    : open ? `Open until ${clock(closes)}`
    : now.at < opens ? `Open today at ${clock(opens)}`
    : `Closed now, open tomorrow at ${clock(span(later(now.date, 1))[0])}`
  $$('[data-status]').forEach((el) => { el.textContent = status; el.classList.toggle('open', open) })
  $$('[data-days]').forEach((r) => r.classList.toggle('today', r.dataset.days.split(' ').includes(key(now.date))))
  $('[data-exception]').hidden = !data.unconfirmed.some((d) => d >= now.date && d <= later(now.date, 6))

  /* ---- pictures ---- */
  const scene = (name, cls) => {
    const p = document.createElement('picture'); p.className = cls
    p.innerHTML = `<source media="(max-aspect-ratio: 4/5)" type="image/avif" srcset="img/${name}-tall.avif"><source media="(max-aspect-ratio: 4/5)" srcset="img/${name}-tall.webp"><source type="image/avif" srcset="img/${name}-wide.avif"><img src="img/${name}-wide.webp" alt="">`
    return p
  }
  const ready = (pic) => { const i = $('img', pic) || pic; return (i.complete ? Promise.resolve() : new Promise((ok) => { i.onload = i.onerror = ok })).then(() => i.decode && i.decode().catch(() => {})) }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

  // A run of frames, drawn by how far the page has scrolled. Rough first, then the gaps.
  const reel = (canvas, name, n, moving) => {
    const ctx = canvas.getContext('2d'); let frames = [], at = -1, from = '', asked = false
    const load = () => {
      asked = true; from = side(); frames = new Array(n); const mine = frames, order = []
      for (let step = 32; step >= 1; step /= 2) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i)
      if (!order.includes(n - 1)) order.push(n - 1)
      order.sort((a, b) => (a === n - 1 ? -1 : 0) - (b === n - 1 ? -1 : 0))
      const next = () => {
        const i = order.shift(); if (i === undefined || mine !== frames) return
        const im = new Image(); im.onload = () => { mine[i] = im; if (mine === frames) { at = -1; go() } next() }; im.onerror = next
        im.src = `img/${name}-${from}-${String(i).padStart(2, '0')}.webp`
      }
      for (let k = 0; k < 6; k++) next()
    }
    const near = (i, d) => { while (i >= 0 && i < n && !frames[i]) i += d; return frames[i] ? i : -1 }
    const draw = (p) => {
      if (p < 0 || Math.abs(p - at) < 1e-4) return; at = p
      // a moving camera shows the nearest frame; a still one can fade between two
      const x = moving ? Math.round(p * (n - 1)) : p * (n - 1), a = near(Math.floor(x), -1), b = near(Math.ceil(x), 1), one = a < 0 || (moving && b >= 0 && b - x < x - a) ? b : a
      if (one < 0) return
      if (canvas.width !== frames[one].naturalWidth) { canvas.width = frames[one].naturalWidth; canvas.height = frames[one].naturalHeight }
      ctx.globalAlpha = 1; ctx.drawImage(frames[one], 0, 0)
      if (!moving && a >= 0 && b > a) { ctx.globalAlpha = (x - a) / (b - a); ctx.drawImage(frames[b], 0, 0) }
      canvas.dataset.on = 1
    }
    return { load: () => { if (!asked || from !== side()) load() }, draw, get has() { return canvas.dataset.on } }
  }

  /* ---- lighting the candle ---- */
  const table = $('.table'), stage = $('.stage', table), shot = $('.shot', table), both = $('.both', shot)
  const unlit = scene('hero-room', 'unlit'), candle = scene('hero-candle', 'candle')
  both.before(unlit, candle)
  const rise = reel($('.rise'), 'glide', 51, true), pour = reel($('.pour'), 'pour', 18)
  Promise.race([Promise.all([ready(both), ready(candle), document.fonts.load('1em Yeseva')]), wait(2600)]).then(() => {
    stage.classList.add('awake'); shot.classList.add('lit')
    setTimeout(() => { shot.classList.add('burning'); shot.classList.remove('lit') }, still ? 0 : 3100)
    if (!still) rise.load()
    top(); pie(0, true)
  })

  /* ---- the pizzas ---- */
  const above = $('.above'), names = $$('.names button'), which = $('.which'), what = $('.what')
  let shown = -1, picked = false, laid = false
  const top = () => { if (!laid) { laid = true; above.prepend(scene('top', 'plate')) } }
  const src = (i) => `img/pizza-${data.pizzas[i].id}.webp`
  const fetchPie = (i) => { const im = new Image(); im.src = src(i); return im }
  const pie = (i, quiet) => {
    if (i === shown) return; shown = i; const p = data.pizzas[i]
    which.textContent = p.name
    if (p.price) { const s = document.createElement('span'); s.textContent = p.price; which.append(s) }
    what.textContent = p.text
    names.forEach((b, k) => b.setAttribute('aria-pressed', k === i))
    const strip = $('.names'), b = names[i].parentElement
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: b.offsetLeft - 20, behavior: quiet || still ? 'auto' : 'smooth' })
    const im = fetchPie(i); im.alt = ''; im.className = 'pie'
    im.decode().catch(() => {}).then(() => {
      if (shown !== i) return
      $$('.pie', above).forEach((old) => { old.className = 'pie out'; setTimeout(() => old.remove(), quiet || still ? 0 : 300) })
      if (!quiet) im.classList.add('in')
      above.append(im)
    })
    for (const k of [i + 1, i + 2]) if (k < data.pizzas.length) fetchPie(k)
  }
  // room for the longest name and ingredients, so nothing jumps as they change
  const box = $('.now')
  const fit = () => {
    const keep = [which.innerHTML, what.textContent]; let tall = 0; box.style.height = 'auto'
    data.pizzas.forEach((p) => { which.innerHTML = `${p.name}<span>${p.price}</span>`; what.textContent = p.text; tall = Math.max(tall, box.offsetHeight) })
    which.innerHTML = keep[0]; what.textContent = keep[1]; box.style.height = Math.ceil(tall + 20) + 'px'
  }
  document.fonts.ready.then(fit); addEventListener('resize', fit)
  const pick = (i) => { picked = true; $('.now').setAttribute('aria-hidden', 'false'); $('.now').setAttribute('aria-live', 'polite'); pie((i + data.pizzas.length) % data.pizzas.length) }
  names.forEach((b, i) => b.addEventListener('click', () => pick(i)))
  let sx = 0, sy = 0, down = false
  stage.addEventListener('pointerdown', (e) => { down = up > .9 && !e.target.closest('.names, a, button'); sx = e.clientX; sy = e.clientY })
  stage.addEventListener('pointerup', (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (down && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) pick(shown + (dx < 0 ? 1 : -1)); down = false })
  stage.addEventListener('dragstart', (e) => e.preventDefault())

  /* ---- scrolling: the page only ever moves as far as the finger moves it ---- */
  const hello = $('.hello'), choose = $('.pick'), canvas = $('.rise'), wine = $('.wine'), glass = $('.pour'), bar = $('.bar')
  let up = 0, full = 0, going = false, last = 0, speed = 0
  const tick = () => {
    const vh = stage.clientHeight || innerHeight, y = scrollY
    const s = (y - table.offsetTop) / vh, goal = clamp(s / 1.25), want = clamp((y - wine.offsetTop) / vh / 1.1)
    up = still ? (goal > .5 ? 1 : 0) : Math.abs(goal - up) < .0008 ? goal : up + (goal - up) * .24
    full = Math.abs(want - full) < .0008 ? want : full + (want - full) * .24
    speed += (Math.abs(y - last) - speed) * .1; last = y
    if (s < 4) {
      rise.draw(up)
      canvas.style.opacity = rise.has && up > 0 ? clamp(up / .04) : 0
      shot.style.setProperty('--f', .7 - .2 * up)
      above.style.opacity = clamp((up - .94) / .06)
      const away = clamp(up / .22); hello.style.opacity = 1 - away; hello.style.visibility = away === 1 ? 'hidden' : 'visible'; hello.style.transform = `translateY(${-60 * away}px)`; shot.style.setProperty('--veil', 1 - away)
      const near = clamp((up - .8) / .2); choose.style.opacity = near; choose.style.pointerEvents = near > .6 ? 'auto' : 'none'
      if (up < .97) { picked = false; pie(0, true) } else if (!picked && !still) pie(Math.min(5, Math.max(0, Math.floor((s - 1.35) / .3))))
    }
    if (s > 1) pour.load()   // outside the table's own block, so a jump past the pizzas still loads the wine
    bar.classList.toggle('past', s > .45)
    pour.draw(full); glass.style.opacity = pour.has ? 1 : 0
    if (up !== goal || full !== want) requestAnimationFrame(tick); else going = false
  }
  const go = () => { if (!going) { going = true; requestAnimationFrame(tick) } }
  addEventListener('scroll', go, { passive: true }); addEventListener('resize', go)
  upright.addEventListener('change', () => { if (!still) rise.load(); pour.load(); go() })
  choose.addEventListener('focusin', () => { if (up < .99) scrollTo({ top: table.offsetTop + stage.clientHeight * 1.38, behavior: 'instant' }) })
  go()

  /* ---- the surface of the wine ---- */
  const sea = $('.surface'), sc = sea.getContext('2d'); let wet = false
  const wave = (t) => {
    const w = sea.clientWidth, h = sea.clientHeight, d = Math.min(2, devicePixelRatio || 1)
    if (sea.width !== Math.round(w * d)) { sea.width = Math.round(w * d); sea.height = Math.round(h * d) }
    sc.setTransform(d, 0, 0, d, 0, 0); sc.clearRect(0, 0, w, h)
    const a = Math.min(h * .2, h * .07 + speed * .35), k = t / 1000
    const line = (x, o) => h * .46 + o + a * (Math.sin(x / w * 5.2 + k * 1.5) + .55 * Math.sin(x / w * 11 - k * 2.1 + 1) + .2 * Math.sin(x / w * 23 + k * 3.2))
    const fill = (o, c) => { sc.beginPath(); sc.moveTo(0, h); for (let x = 0; x <= w + 6; x += 6) sc.lineTo(x, line(x, o)); sc.lineTo(w, h); sc.fillStyle = c; sc.fill() }
    fill(-h * .14, '#7c1526b3'); fill(-h * .03, '#5a0d1cd9'); fill(0, '#3b0813')
    speed *= .97
    if (wet && !still) requestAnimationFrame(wave)
  }
  new IntersectionObserver(([e]) => { const was = wet; wet = e.isIntersecting; if (wet && !was) requestAnimationFrame(wave) }, { rootMargin: '60px' }).observe(sea)
  if (still) { addEventListener('resize', () => wave(0)) }

  /* ---- the end of the night ---- */
  const end = $('.end'), last_ = $('.shot', end), blow = $('.blow'), puff = $('.smoke')
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return; io.disconnect()
    const dark = scene('after-room', 'unlit'); $('.both', last_).before(dark)
    Promise.all([ready($('.both', last_)), ready(dark)]).then(() => { last_.classList.add('burning'); blow.hidden = false })
  }, { rootMargin: '900px' }).observe(end)
  const smoke = () => {
    const c = puff.getContext('2d'), t0 = performance.now(), W = puff.width, H = puff.height
    const wisps = Array.from({ length: 46 }, (_, i) => ({ at: i * 38, p: i * .16, v: .9 + (i % 5) * .05 }))
    const draw = (t) => {
      const el = t - t0; c.clearRect(0, 0, W, H)
      for (const w of wisps) {
        const a = (el - w.at) / 2600; if (a < 0 || a > 1) continue
        const y = H * .92 - a * H * .85 * w.v, x = W / 2 + Math.sin(a * 5 + w.p * .5) * 34 * a + Math.sin(a * 11 + w.p) * 7 * a, r = 3 + a * 30
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(205,190,178,${.15 * (1 - a) ** 1.3})`); g.addColorStop(1, 'rgba(205,190,178,0)')
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2)
      }
      if (el < 4600 && end.classList.contains('out')) requestAnimationFrame(draw); else c.clearRect(0, 0, W, H)
    }
    requestAnimationFrame(draw)
  }
  blow.addEventListener('click', () => {
    const out = end.classList.toggle('out'); blow.textContent = out ? 'Buonanotte. Light it again?' : 'Blow out the candle'
    if (out && !still) smoke()
  })
})()
