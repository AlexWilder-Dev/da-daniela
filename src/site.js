(() => {
  const data = JSON.parse(document.getElementById('data').textContent)
  const $ = (s, el = document) => el.querySelector(s)
  const keys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const still = matchMedia('(prefers-reduced-motion: reduce)')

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
  const span = (hours, date) => hours[key(date)].map(mins)

  // Open now, and until when
  const now = london()
  const [opens, closes] = span(data.hours, now.date)
  const odd = data.unconfirmed.includes(now.date)
  const open = !odd && now.at >= opens && now.at < closes
  const status = odd ? 'New Year hours, so ring us first'
    : open ? `Open until ${clock(closes)}`
    : now.at < opens ? `Closed now, open at ${clock(opens)}`
    : `Closed now, open tomorrow at ${clock(span(data.hours, later(now.date, 1))[0])}`
  document.querySelectorAll('[data-status]').forEach((el) => {
    el.textContent = status
    el.classList.toggle('open', open)
  })
  $(`[data-day="${key(now.date)}"]`)?.classList.add('today')
  $('[data-exception]').hidden = !data.unconfirmed.some((d) => d >= now.date && d <= later(now.date, 6))

  // Bring a bottle: pick a day and a time, and the walk works itself out
  const form = $('[data-when]'), slider = $('#time'), out = $('[data-time]')
  const section = $('.bottle'), plan = $('[data-plan]'), book = $('[data-book]')
  const { stationToShop, choosing, shopToTable } = data.walk
  const direct = 6
  const start = now.at + 15 <= closes - 60 ? 0 : 1
  const week = Array.from({ length: 7 }, (_, i) => later(now.date, i + start))
  let day = week.find((d) => !data.unconfirmed.includes(d)) || week[0]

  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const label = (d) => d === now.date ? 'Today' : names[new Date(d + 'T12:00Z').getUTCDay()].slice(0, 3)
  const spoken = (d) => d === now.date ? 'today' : `on ${names[new Date(d + 'T12:00Z').getUTCDay()]}`

  $('[data-days]').innerHTML = week.map((d) =>
    `<label><input type="radio" name="day" value="${d}"${d === day ? ' checked' : ''}><span>${label(d)}</span></label>`).join('')

  const update = () => {
    const [from, to] = span(data.hours, day)
    const first = day === now.date ? Math.max(from, Math.ceil((now.at + 15) / 15) * 15) : from
    slider.min = first
    slider.max = Math.max(first, to - 60)
    const sit = +slider.value
    const said = clock(sit)
    out.textContent = said
    slider.setAttribute('aria-valuetext', said)
    slider.style.setProperty('--at', slider.max > slider.min ? (sit - slider.min) / (slider.max - slider.min) : 1)

    const [shopFrom, shopTo] = span(data.shop.hours, day)
    const arrive = sit - shopToTable - choosing
    const unsure = data.unconfirmed.includes(day)
    const viaShop = !unsure && arrive >= shopFrom && arrive + choosing <= shopTo
    section.classList.toggle('shut', !viaShop)
    $('[data-st]').textContent = `Leave at ${clock(viaShop ? arrive - stationToShop : sit - direct)}`
    $('[data-sh]').textContent = viaShop ? `Open until ${clock(shopTo)}` : unsure ? 'Ring to check' : arrive < shopFrom ? `Opens at ${clock(shopFrom)}` : `Shuts at ${clock(shopTo)}`
    $('[data-dd]').textContent = `Sit down at ${said}`
    plan.textContent = unsure ? `New Year hours can differ, here and at ${data.shop.name}. Ring us before you set off.`
      : viaShop ? `Get to ${data.shop.name} for ${clock(arrive)}, take five minutes to choose, and you’re at the table for ${said}.`
      : `${data.shop.name} is shut ${arrive < shopFrom ? 'until ' + clock(shopFrom) : 'by then'}, so bring one from home. It’s six minutes straight from the station.`
    book.textContent = `Book for ${said} ${spoken(day)}`
    book.href = `${data.book}?covers=2&dateTime=${encodeURIComponent(`${day}T${String(Math.floor(sit / 60)).padStart(2, '0')}:${String(sit % 60).padStart(2, '0')}`)}`
  }
  form.addEventListener('input', (e) => { if (e.target.name === 'day') day = e.target.value; update() })
  form.addEventListener('submit', (e) => e.preventDefault())
  form.hidden = false
  update()

  // The route draws itself the first time it's seen
  const seen = new IntersectionObserver((all) => all.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target) }
  }), { threshold: 0.35 })
  seen.observe($('.map'))

  // Menu tabs follow the page
  const tabs = [...document.querySelectorAll('.tabs a')]
  const strip = $('.tabs')
  const mark = (id) => tabs.forEach((t) => {
    const on = t.hash === '#' + id
    if (on && !t.hasAttribute('aria-current')) strip.scrollTo({ left: t.offsetLeft - 20, behavior: still.matches ? 'auto' : 'smooth' })
    t.toggleAttribute('aria-current', on)
    if (on) t.setAttribute('aria-current', 'true')
  })
  const spy = new IntersectionObserver((all) => all.forEach((e) => { if (e.isIntersecting) mark(e.target.id) }), { rootMargin: '-20% 0px -70%' })
  document.querySelectorAll('.course').forEach((c) => spy.observe(c))

  // Brush the blossom and a few petals come down
  const bloom = $('.hero .bloom')
  let last = 0
  const shed = (x, y, n = 1) => {
    if (still.matches || !bloom.animate) return
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i')
      const w = 12 + Math.random() * 12, drift = (Math.random() - 0.65) * 180, fall = 320 + Math.random() * 260, turn = (Math.random() - 0.5) * 540
      p.className = 'petal'
      p.style.cssText = `left:${x + (Math.random() - 0.5) * 40}px;top:${y}px;width:${w}px;height:${w}px;background-image:url(img/petal-${Math.floor(Math.random() * 5)}.webp)`
      $('.hero').append(p)
      p.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${drift * 0.7}px, ${fall * 0.4}px) rotate(${turn * 0.5}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${drift}px, ${fall}px) rotate(${turn}deg)`, opacity: 0 },
      ], { duration: 2600 + Math.random() * 1800, easing: 'cubic-bezier(.35,.1,.6,1)', delay: i * 90, fill: 'backwards' }).onfinish = () => p.remove()
    }
  }
  $('.hero').addEventListener('pointermove', (e) => {
    if (!e.target.closest('.bloom') || e.timeStamp - last < 140) return
    last = e.timeStamp
    shed(e.pageX, e.pageY)
  })
  $('.hero').addEventListener('pointerdown', (e) => { if (e.target.closest('.bloom')) shed(e.pageX, e.pageY, 5) })
})()
