const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const days = [
  ['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'],
  ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday'],
]

// "12:00" → "noon", "22:30" → "10.30pm"
export const clock = (t) => {
  const [h, m] = t.split(':').map(Number)
  if (h === 12 && !m) return 'noon'
  return `${h % 12 || 12}${m ? '.' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`
}

const upper = (s) => s[0].toUpperCase() + s.slice(1)
const slug = (s) => s.toLowerCase().replace(/\s+/g, '-')

// Runs of days that share the same hours: Monday to Saturday, Sunday
const grouped = (hours) => {
  const out = []
  for (const [key, name] of days) {
    const last = out.at(-1)
    if (last && String(last.hours) === String(hours[key])) { last.to = name; last.keys.push(key) }
    else out.push({ from: name, to: name, keys: [key], hours: hours[key] })
  }
  return out
}

// One scene, framed twice: sitting opposite it on a wide screen, held upright on a phone
const scene = (name, cls, alt, extra = '') => `<picture class="${cls}">
<source media="(max-aspect-ratio: 4/5)" type="image/avif" srcset="img/${name}-tall.avif"><source media="(max-aspect-ratio: 4/5)" srcset="img/${name}-tall.webp">
<source type="image/avif" srcset="img/${name}-wide.avif"><img src="img/${name}-wide.webp" width="1800" height="1125" alt="${esc(alt)}" ${extra}></picture>`

const course = (s, items) => {
  const first = items.filter((d) => d.price), rest = items.filter((d) => !d.price)
  return `<section class="course"><h3>${esc(s)}</h3><div>${first.length ? `<ul class="first">${first.map((d) => `<li><h4>${esc(d.name)}</h4> <span class="price">${esc(d.price)}</span>${d.text ? `<p>${esc(d.text)}</p>` : ''}</li>`).join('')}</ul>` : ''}${rest.length ? `<ul class="rest">${rest.map((d) => `<li><b>${esc(d.name)}</b>${d.text ? ` <span>${esc(d.text)}</span>` : ''}</li>`).join('')}</ul>` : ''}</div></section>`
}

export const page = ({ site, menu, url, demo, ping, v, baked }) => {
  const a = site.address
  const title = 'Da Daniela | Italian restaurant and pizzeria, Maida Vale'
  const description = `Family-run pizzeria and Italian restaurant at ${a.street}, ${a.area}, London ${a.postcode}. Bring your own wine, corkage ${site.corkage}. Open every day from noon.`
  const ogDescription = `Pizza, pasta and your own bottle of wine at ${a.street}, ${a.area}. Open every day from noon.`
  const ogAlt = 'A candlelit table at Da Daniela laid with a Margherita, a bottle of wine and two glasses, with pink blossom behind.'
  const pizzas = menu.find((s) => s.id === 'pizza').items
  const round = pizzas.filter((p) => baked.includes(slug(p.name)))
  const folded = pizzas.filter((p) => !baked.includes(slug(p.name)))
  const shown = [...round].sort((x, y) => order(x.name) - order(y.name))

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: site.name,
    url,
    image: `${url}og.jpg`,
    telephone: '+44 20 7289 0008',
    email: site.email,
    servesCuisine: ['Italian', 'Pizza'],
    address: { '@type': 'PostalAddress', streetAddress: a.street, addressLocality: a.city, postalCode: a.postcode, addressCountry: 'GB' },
    geo: { '@type': 'GeoCoordinates', latitude: a.lat, longitude: a.lng },
    openingHoursSpecification: grouped(site.hours).map((g) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: g.keys.map((k) => days.find((d) => d[0] === k)[1]),
      opens: g.hours[0], closes: g.hours[1],
    })),
    hasMenu: `${url}#menu`,
    acceptsReservations: site.book,
    sameAs: [site.instagram],
  }
  const data = {
    hours: site.hours, unconfirmed: site.unconfirmedDates,
    pizzas: shown.map((p) => ({ id: slug(p.name), name: p.name, text: p.text, price: p.price || '' })),
  }

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
${demo ? '<meta name="robots" content="noindex">\n' : ''}<meta name="theme-color" content="#0b0604">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="en_GB">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(ogDescription)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(ogDescription)}">
<meta name="twitter:image" content="${url}og.jpg">
<meta name="twitter:image:alt" content="${esc(ogAlt)}">
<link rel="icon" href="${url}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${url}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${url}apple-touch-icon.png">
<link rel="preload" href="fonts/YesevaOne-400.woff2" as="font" type="font/woff2" crossorigin>
<script>document.documentElement.className = 'js'</script>
<link rel="stylesheet" href="site.css?${v.css}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#menu">Skip to the menu</a>
<header class="bar">
  <a class="brand" href="#top">${esc(site.name)}</a>
  <nav aria-label="Main"><a href="#menu">Menu</a><a href="#find">Find us</a><a class="ring" href="tel:${site.phoneLink}">${esc(site.phone)}</a><a class="book" href="${site.book}">Book</a></nav>
</header>

<main>
<section class="table" id="top" aria-label="${esc(site.name)}">
  <div class="stage">
    <div class="shot">
      ${scene('hero-both', 'both', 'A candlelit table laid with a Margherita, a bottle of wine and two glasses. Behind it, out of focus, pink blossom hangs over the pizza oven.', 'fetchpriority="high"')}
      <i class="glow" aria-hidden="true"></i>
      <canvas class="rise" aria-hidden="true"></canvas>
      <div class="above" aria-hidden="true"></div>
      <i class="veil" aria-hidden="true"></i>
    </div>
    <div class="hello">
      <p class="status" data-status>Open every day from noon</p>
      <h1>${esc(site.name)}</h1>
      <p class="lead">Family-run pizzeria at ${a.street.replaceAll(' ', '&nbsp;')}, ${a.area}. Bring your own wine.</p>
      <p class="act"><a class="btn" href="${site.book}">Book a table</a> <a class="btn line" href="#menu">See the menu</a></p>
    </div>
    <div class="pick">
      <h2>Pizza</h2>
      <div class="now" aria-hidden="true"><p class="which"></p><p class="what"></p></div>
      <ul class="names">${shown.map((p, i) => `<li><button type="button" data-i="${i}">${esc(p.name)}</button> <span>${esc(p.text)}${p.price ? `, ${esc(p.price)}` : ''}</span></li>`).join('')}</ul>
      <a class="on" href="#rest">Starters, pasta and the rest</a>
    </div>
  </div>
  <span class="mark" id="menu"></span>
</section>

<section class="wine" aria-labelledby="wine-h">
  <div class="stage">
    <div class="shot">
      <picture class="poured"><source media="(max-aspect-ratio: 4/5)" srcset="img/pour-tall-17.webp"><img src="img/pour-wide-17.webp" width="1200" height="750" loading="lazy" alt="A glass of red wine by candlelight"></picture>
      <canvas class="pour" aria-hidden="true"></canvas>
    </div>
    <div class="byo">
      <h2 id="wine-h">Bring your own bottle</h2>
      <p>Corkage is ${esc(site.corkage)}.</p>
    </div>
  </div>
</section>

<section class="rest-of" id="rest" aria-labelledby="rest-h">
  <canvas class="surface" aria-hidden="true"></canvas>
  <h2 id="rest-h" class="sr">Starters, pasta and the rest</h2>
  ${menu.filter((s) => s.id !== 'pizza').map((s) => course(s.title, s.items)).join('\n  ')}
  ${course('Calzone', folded.map((p) => ({ ...p, name: upper(p.name.replace(/^Calzone\s+/i, '')) })))}
  <p class="note">Got an allergy? Please tell us before you order.</p>
</section>

<section class="room" aria-labelledby="room-h">
  <h2 id="room-h" class="sr">The room</h2>
  <picture><source type="image/avif" srcset="img/room-720.avif 720w, img/room-1242.avif 1242w" sizes="(min-width: 800px) 44vw, 100vw"><img src="img/room-1242.webp" srcset="img/room-720.webp 720w, img/room-1242.webp 1242w" sizes="(min-width: 800px) 44vw, 100vw" width="1242" height="1518" loading="lazy" alt="The dining room: pink blossom climbing the brick and over the ceiling, a bicycle hung above the kitchen, the pizza oven behind an old tiled counter, and wooden tables laid with green glasses."></picture>
  <div class="said">
    <blockquote><p>“The locals secret! Brilliant food cooked in true Italian style.”</p><cite>Camilla Purkis White</cite></blockquote>
    <blockquote><p>“Reasonable prices, interesting decor and intimate atmosphere.”</p><cite>Tom Roche</cite></blockquote>
  </div>
</section>

<section class="end" id="find" aria-labelledby="find-h">
  <div class="stage">
    <div class="shot">
      ${scene('after-both', 'both', 'The same table at the end of the night: crusts on the plate, the bottle empty, the candle burnt low.', 'loading="lazy"')}
      <i class="glow" aria-hidden="true"></i>
      <canvas class="smoke" width="300" height="500" aria-hidden="true"></canvas>
    </div>
    <button class="blow" type="button" hidden>Blow out the candle</button>
  </div>
  <div class="door">
    <h2 id="find-h">${esc(a.street)}</h2>
    <p>${esc(a.area)}, ${esc(a.city)} ${esc(a.postcode)}<br>Six minutes’ walk from Warwick Avenue</p>
    <p class="act"><a class="btn" href="${site.book}">Book a table</a> <a class="btn line" href="${esc(site.maps)}">Directions</a></p>
    <p class="status" data-status>Open every day from noon</p>
    <table><caption class="sr">Opening hours</caption><tbody>${grouped(site.hours).map((g) => `<tr data-days="${g.keys.join(' ')}"><th scope="row">${g.from === g.to ? g.from : `${g.from} to ${g.to}`}</th><td>${upper(clock(g.hours[0]))} to ${clock(g.hours[1])}</td></tr>`).join('')}</tbody></table>
    <p class="exception" data-exception hidden>New Year hours may be different. Ring before you set off.</p>
    <p>Staying in? Ring and order a takeaway.</p>
    <p class="links"><a href="tel:${site.phoneLink}">${esc(site.phone)}</a> <a href="mailto:${site.email}">${esc(site.email)}</a> <a href="${site.instagram}">Instagram</a></p>
  </div>
</section>
</main>

<footer><p>${esc(site.name)}, ${esc(a.street)}, ${esc(a.city)} ${esc(a.postcode)}</p><p>Site by AlexWilder-Dev</p></footer>

<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="site.js?${v.js}" defer></script>
${ping}</body>
</html>
`
}

// The ones you meet first as the page scrolls, then the rest in the menu's own order
const lead = ['Margherita', 'La Calabria', 'Mortadella', 'Maradona', 'Tartufo', 'Cruda']
const order = (n) => { const i = lead.indexOf(n); return i < 0 ? 99 : i }
