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

  /* ---- the two moving scenes ----
     Every picture is unpacked and handed to the graphics chip before it is needed, so scrolling never waits for one.
     For the rising camera there are 26 pictures and the chip works out every view in between: it knows where the
     camera stood for each (the same sums as tools/3d/table.py), so it can look up each point of the table, the room,
     the glasses, the bottle and the candle in the pictures either side and mix them. */
  const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'
  const MIX = `precision highp float; uniform sampler2D A, B; uniform float m; uniform vec2 size;
    void main() { vec2 q = gl_FragCoord.xy / size; q.y = 1. - q.y; gl_FragColor = vec4(mix(texture2D(A, q).rgb, texture2D(B, q).rgb, m), 1.); }`
  const MOVE = `precision highp float; uniform sampler2D A, B; uniform float m; uniform vec2 size;
    uniform vec3 at, atA, atB; uniform vec4 lens, lensA, lensB; uniform float fov, fovA, fovB;   // lens = cos, sin, shift x, shift y
    uniform vec2 pizza, candle, bottle, g1, g2;
    vec3 P, S, ray; float steep, soft = 0.;
    vec2 see(vec3 o, vec4 l, float f) {
      vec3 d = P - o; float y = d.y * l.x + d.z * l.y, z = d.y * l.y - d.z * l.x;
      return vec2((d.x / z * f - l.z) * size.y / size.x + .5, .5 - (y / z * f - l.w));
    }
    void upright(vec2 o, float kind) {
      float k = (o.y - at.y) / max(ray.y, 1e-5); if (k < 0.) return; vec3 q = at + ray * k; float z = q.z, r, h;
      if (kind < .5) { h = .93; r = .47; if (z > h + r * steep) { h = 1.14; r = .14; } }
      else if (kind < 1.5) { h = 3.02; r = mix(.42, .18, smoothstep(1.85, 2.4, z)); }
      else { h = 2.24; r = z < 1.02 - .3 * steep ? .1 : .48; }
      float s = smoothstep(r + .05, r - .03, abs(q.x - o.x)) * smoothstep(h + r * steep + .08, h + r * steep - .02, z) * smoothstep(.06, .2, z);
      if (s > .5 || s > soft) { S = q; soft = s; }
    }
    vec3 look(vec3 to) {
      P = to; vec2 a = see(atA, lensA, fovA), b = see(atB, lensB, fovB), ea = min(a, 1. - a), eb = min(b, 1. - b);
      float wa = (1. - m + .001) * clamp(min(ea.x, ea.y) * 90., .0001, 1.), wb = (m + .001) * clamp(min(eb.x, eb.y) * 90., .0001, 1.);
      return (texture2D(A, a).rgb * wa + texture2D(B, b).rgb * wb) / (wa + wb);
    }
    void main() {
      vec2 v = gl_FragCoord.xy / size - .5; vec2 c = vec2(v.x * size.x / size.y + lens.z, v.y + lens.w) / fov;
      ray = vec3(c.x, c.y * lens.x + lens.y, c.y * lens.y - lens.x); float fall = min(ray.z, -1e-5); steep = min(-ray.z / max(ray.y, 1e-5), 1.2);
      P = at - ray * at.z / fall;
      if (ray.z > -1e-4 || P.y > 5.3) P = at + ray * (13. - at.y) / max(ray.y, 1e-5);
      vec3 q = at + ray * (.2 - at.z) / fall; if (distance(q.xy, pizza) < 1.75) P = q;
      if (ray.y > 1e-4) { upright(bottle, 1.); upright(g1, 2.); upright(candle, 0.); upright(g2, 2.); }
      vec3 seen = look(P); if (soft > 0.) seen = mix(seen, look(S), soft);
      gl_FragColor = vec4(seen, 1.);
    }`
  const SPOTS = { wide: { pizza: [1.55, -1.15], candle: [2.75, 1.75], bottle: [3.85, 2.3], g1: [.55, 1.95], g2: [3.95, .75] }, tall: { pizza: [.1, -1.2], candle: [.35, 1.45], bottle: [1.75, 2], g1: [-1.35, 1.35], g2: [2.1, .75] } }
  const lerp = (a, b, t) => a + (b - a) * t
  const stand = (view, t) => {
    const w = view === 'wide', from = w ? [.3, -9.4, 5] : [.1, -9.9, 6], tip = w ? Math.atan2(10.4, 3.75) : Math.atan2(10.9, 4.1), [px, py] = SPOTS[view].pizza
    const e = t * t * (3 - 2 * t), o = [lerp(from[0], px, e), lerp(from[1], py, e < 1 ? 1 - Math.cos(e * Math.PI / 2) : 1), lerp(from[2], 17, e ** 1.5)]
    const a = e < 1 ? lerp(tip, 0, e) * (1 - e) + Math.atan2(Math.hypot(px - o[0], py - o[1]), o[2]) * e : 0
    return { o, lens: [Math.cos(a), Math.sin(a), w ? lerp(-.07, -.19, e) : 0, w ? 0 : -.135 * e], fov: .5 / Math.tan(lerp(w ? 34 : 42, w ? 15.5 : 22.5, e) * Math.PI / 360) }
  }

  const reel = (canvas, name, list, moving, done) => {
    const n = list.length; let gl, ctx, prog, u, frames = [], got = 0, at = -1, from = '', asked = false, W = 0, H = 0, scale = 1
    const begin = () => {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) { ctx = canvas.getContext('2d'); return }
      prog = gl.createProgram()
      for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, moving ? MOVE : MIX]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s) }
      gl.linkProgram(prog); gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0)
      const names = {}; u = (k) => (k in names ? names[k] : (names[k] = gl.getUniformLocation(prog, k))); gl.uniform1i(u('A'), 0); gl.uniform1i(u('B'), 1)
    }
    const fitted = () => { const w = canvas.width = Math.round(W * scale), h = canvas.height = Math.round(H * scale); if (gl) { gl.viewport(0, 0, w, h); gl.uniform2f(u('size'), w, h) } }
    const keep = (bmp) => {
      if (bmp.width !== W || bmp.height !== H) { W = bmp.width; H = bmp.height; fitted(); if (gl && moving) for (const k in SPOTS[from]) gl.uniform2fv(u(k), SPOTS[from][k]) }
      if (!gl) return bmp
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t)
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmp); if (bmp.close) bmp.close()
      return t
    }
    const unpack = (blob) => self.createImageBitmap ? createImageBitmap(blob) : new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob) })
    const load = () => {
      if (!gl && !ctx) begin()
      if (gl) frames.forEach((t) => t && gl.deleteTexture(t))
      asked = true; from = side(); got = 0; at = -1; W = 0; frames = new Array(n); const mine = frames, view = from, order = [0, n - 1]
      for (let step = 16; step >= 1; step /= 2) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i)
      // at most one picture is handed over per screen refresh, and the next is only fetched after that
      const next = async () => {
        if (mine !== frames) return; if (!order.length) { if (got === n && done) done(); return } const i = order.shift()
        try {
          const bmp = await unpack(await (await fetch(`img/${name}-${view}-${String(list[i]).padStart(2, '0')}.webp`)).blob())
          await turn(); if (mine !== frames) return
          mine[i] = keep(bmp); got++; at = -1; go()
        } catch { /* a missing picture is simply skipped */ }
        next()
      }
      for (let k = 0; k < 4; k++) next()
    }
    const draw = (p) => {
      if (got < Math.min(5, n) || Math.abs(p - at) < 1e-5) return; at = p
      const x = p * (n - 1); let a = Math.floor(x), b = Math.ceil(x)
      while (a >= 0 && !frames[a]) a--; while (b < n && !frames[b]) b++
      if (a < 0) a = b; if (b >= n) b = a; if (!frames[a]) return
      const m = a === b ? 0 : (x - a) / (b - a)
      if (!gl) { ctx.drawImage(frames[m > .5 ? b : a], 0, 0, canvas.width, canvas.height); return }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, frames[a]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, frames[b]); gl.uniform1f(u('m'), m)
      if (moving) for (const [k, t] of [['', p], ['A', a / (n - 1)], ['B', b / (n - 1)]]) { const c = stand(from, t); gl.uniform3fv(u('at' + k), c.o); gl.uniform4fv(u('lens' + k), c.lens); gl.uniform1f(u('fov' + k), c.fov) }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); got = 0; frames = [] })
    canvas.addEventListener('webglcontextrestored', () => { begin(); load() })
    const lighten = () => { if (scale > .55 && W) { scale *= .75; fitted(); at = -1 } }
    return { load: () => { if (!asked || from !== side()) load() }, draw, lighten, get has() { return got >= Math.min(5, n) } }
  }
  // pictures queue for a place: one per screen refresh
  let line = Promise.resolve()
  const turn = () => (line = line.then(() => new Promise((ok) => { requestAnimationFrame(ok); setTimeout(ok, 120) })))

  /* ---- lighting the candle ---- */
  const table = $('.table'), stage = $('.stage', table), shot = $('.shot', table), both = $('.both', shot)
  const unlit = scene('hero-room', 'unlit'), candle = scene('hero-candle', 'candle')
  both.before(unlit, candle)
  const pour = reel($('.pour'), 'pour', Array.from({ length: 18 }, (_, i) => i))
  const rise = reel($('.rise'), 'glide', Array.from({ length: 26 }, (_, i) => i * 2), true, () => pour.load())   // the wine loads as soon as the camera has what it needs
  Promise.race([Promise.all([ready(both), ready(candle), document.fonts.load('1em Yeseva')]), wait(2600)]).then(() => {
    stage.classList.add('awake'); shot.classList.add('lit')
    setTimeout(() => { shot.classList.add('burning'); shot.classList.remove('lit') }, still ? 0 : 3100)
    if (!still) rise.load()
    top(); pie(0, true)
  })

  /* ---- the pizzas ---- */
  const above = $('.above'), names = $$('.names button'), which = $('.which'), what = $('.what')
  let shown = -1, picked = false, laid = false, plated = false; const pies = []
  const top = () => { if (laid) return; laid = true; const p = scene('top', 'plate'); above.prepend(p); ready(p).then(() => { plated = true; go() }) }
  const src = (i) => `img/pizza-${data.pizzas[i].id}.webp`
  const fetchPie = (i) => { if (!pies[i]) { const im = pies[i] = new Image(); im.alt = ''; im.decoding = 'async'; im.src = src(i) } return pies[i] }
  const pie = (i, quiet) => {
    if (i === shown) return; shown = i; const p = data.pizzas[i]
    which.textContent = p.name
    if (p.price) { const s = document.createElement('span'); s.textContent = p.price; which.append(s) }
    what.textContent = p.text
    names.forEach((b, k) => b.setAttribute('aria-pressed', k === i))
    const strip = $('.names'), b = names[i].parentElement
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: b.offsetLeft - 20, behavior: quiet || still ? 'auto' : 'smooth' })
    const im = fetchPie(i)
    im.decode().catch(() => {}).then(() => {
      if (shown !== i) return
      $$('.pie', above).forEach((old) => { if (old === im) return; old.className = 'pie out'; setTimeout(() => { if (old.classList.contains('out')) old.remove() }, quiet || still ? 0 : 300) })
      im.className = quiet ? 'pie' : 'pie in'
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
  let wide = innerWidth   // phones call it a resize when the address bar slides away; only a real change of width counts
  document.fonts.ready.then(fit); addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; fit() } })
  const pick = (i) => { picked = true; $('.now').setAttribute('aria-hidden', 'false'); $('.now').setAttribute('aria-live', 'polite'); pie((i + data.pizzas.length) % data.pizzas.length) }
  names.forEach((b, i) => b.addEventListener('click', () => pick(i)))
  let sx = 0, sy = 0, down = false
  stage.addEventListener('pointerdown', (e) => { down = up > .9 && !e.target.closest('.names, a, button'); sx = e.clientX; sy = e.clientY })
  stage.addEventListener('pointerup', (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (down && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) pick(shown + (dx < 0 ? 1 : -1)); down = false })
  stage.addEventListener('dragstart', (e) => e.preventDefault())

  /* ---- scrolling: the page only ever moves as far as the finger moves it ---- */
  const hello = $('.hello'), choose = $('.pick'), canvas = $('.rise'), wine = $('.wine'), glass = $('.pour'), bar = $('.bar'), veil = $('.veil', shot)
  // sizes are measured when they can change, never while scrolling
  let vh = 1, slack = 0, tableAt = 0, wineAt = 0
  const measure = () => { vh = stage.clientHeight || innerHeight; slack = shot.offsetHeight - vh; tableAt = table.offsetTop; wineAt = wine.offsetTop }
  // and a style is only written when it has changed
  const put = (el, k, v) => { const was = el.was || (el.was = {}); if (was[k] !== v) { was[k] = v; el.style[k] = v } }
  const mark = (el, c, on) => { const was = el.marks || (el.marks = {}); if (was[c] !== on) { was[c] = on; el.classList.toggle(c, on) } }
  const fixed = (x) => x.toFixed(3)
  let up = 0, full = 0, going = false, last = 0, speed = 0, then = 0, late = 0
  const tick = (time) => {
    const dt = then ? Math.min(50, time - then) : 16, ease = 1 - Math.exp(-dt / 70); then = time
    // a laptop that cannot keep up gets fewer pixels to draw while things move
    if (dt > 26) { if (++late > 9 && !upright.matches) { late = 0; rise.lighten(); pour.lighten() } } else late = Math.max(0, late - .25)
    const y = scrollY, s = (y - tableAt) / vh, goal = clamp(s / 1.25), want = clamp((y - wineAt) / vh / 1.1)
    up = still ? (goal > .5 ? 1 : 0) : Math.abs(goal - up) < .0004 ? goal : up + (goal - up) * ease
    full = Math.abs(want - full) < .0004 ? want : full + (want - full) * ease
    speed += (Math.abs(y - last) - speed) * .1; last = y
    if (s < 4) {
      const on = rise.has && up > 0, flat = plated && up === 1, away = clamp(up / .22), near = clamp((up - .8) / .2)
      if (!flat) rise.draw(up)
      put(canvas, 'opacity', on ? fixed(clamp(up / .04)) : '0'); put(canvas, 'visibility', on && !flat ? 'visible' : 'hidden')
      mark(shot, 'rising', (on && up > .05) || flat)   // the still candle underneath can rest while it is covered
      put(shot, 'transform', `translate3d(0, ${(slack * .2 * up).toFixed(2)}px, 0)`)
      put(above, 'opacity', fixed(clamp((up - .94) / .06))); put(above, 'visibility', up > .94 ? 'visible' : 'hidden')
      put(hello, 'opacity', fixed(1 - away)); put(hello, 'visibility', away === 1 ? 'hidden' : 'visible'); put(hello, 'transform', `translate3d(0, ${(-60 * away).toFixed(1)}px, 0)`); put(veil, 'opacity', upright.matches ? fixed(1 - away) : '1')
      put(choose, 'opacity', fixed(near)); put(choose, 'pointerEvents', near > .6 ? 'auto' : 'none')
      if (up < .97) { picked = false; pie(0, true) } else if (!picked && !still) pie(Math.min(5, Math.max(0, Math.floor((s - 1.35) / .3))))
    }
    if (s > 1) pour.load()   // outside the table's own block, so a jump past the pizzas still loads the wine
    mark(bar, 'past', s > .45)
    pour.draw(full); put(glass, 'opacity', pour.has ? '1' : '0')
    if (up !== goal || full !== want) requestAnimationFrame(tick); else { going = false; then = 0 }
  }
  const go = () => { if (!going) { going = true; requestAnimationFrame(tick) } }
  addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { measure(); go() }); addEventListener('load', () => { measure(); go() }); measure()
  // candles nobody can see do not flicker
  const seen = new IntersectionObserver((all) => all.forEach((e) => e.target.classList.toggle('unseen', !e.isIntersecting))); $$('.table .stage, .end .stage').forEach((el) => seen.observe(el))
  upright.addEventListener('change', () => { if (!still) rise.load(); pour.load(); go() })
  choose.addEventListener('focusin', () => { if (up < .99) scrollTo({ top: table.offsetTop + stage.clientHeight * 1.38, behavior: 'instant' }) })
  go()

  /* ---- the surface of the wine ---- */
  const sea = $('.surface'), sc = sea.getContext('2d'), d = Math.min(1.5, devicePixelRatio || 1); let wet = false, sw = 0, sh = 0
  addEventListener('resize', () => { if (sea.clientWidth !== sw) sw = 0 })
  const wave = (t) => {
    if (!sw) { sw = sea.clientWidth; sh = sea.clientHeight; sea.width = Math.round(sw * d); sea.height = Math.round(sh * d) }
    const w = sw, h = sh
    sc.setTransform(d, 0, 0, d, 0, 0); sc.clearRect(0, 0, w, h)
    const a = Math.min(h * .2, h * .07 + speed * .35), k = t / 1000
    const line = (x, o) => h * .46 + o + a * (Math.sin(x / w * 5.2 + k * 1.5) + .55 * Math.sin(x / w * 11 - k * 2.1 + 1) + .2 * Math.sin(x / w * 23 + k * 3.2))
    const fill = (o, c) => { sc.beginPath(); sc.moveTo(0, h); for (let x = 0; x <= w + 9; x += 9) sc.lineTo(x, line(x, o)); sc.lineTo(w, h); sc.fillStyle = c; sc.fill() }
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
