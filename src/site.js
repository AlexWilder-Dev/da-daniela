(() => {
  const data = JSON.parse(document.getElementById('data').textContent)
  const $ = (s, el = document) => el.querySelector(s)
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
  const span = (hours, date) => hours[key(date)].map(mins)

  // Open now, and until when
  const now = london()
  const [opens, closes] = span(data.hours, now.date)
  const odd = data.unconfirmed.includes(now.date)
  const open = !odd && now.at >= opens && now.at < closes
  const status = odd ? 'New Year hours, ring us first'
    : open ? `Open until ${clock(closes)}`
    : now.at < opens ? `Open today at ${clock(opens)}`
    : `Closed now, open tomorrow at ${clock(span(data.hours, later(now.date, 1))[0])}`
  document.querySelectorAll('[data-status]').forEach((el) => {
    el.textContent = status
    el.classList.toggle('open', open)
  })
  document.querySelectorAll('[data-days]').forEach((r) => r.classList.toggle('today', r.dataset.days.split(' ').includes(key(now.date))))
  $('[data-exception]').hidden = !data.unconfirmed.some((d) => d >= now.date && d <= later(now.date, 6))

  // The thumb bar waits until the buttons on the first screen have gone
  new IntersectionObserver(([e]) => $('.thumb').classList.toggle('up', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('.hero .act'))
})()
