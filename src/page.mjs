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

const dish = (d) => `<li><h4>${esc(d.name)}</h4>${d.price ? `<span class="price">${esc(d.price)}</span>` : ''}${d.text ? `<p>${esc(d.text)}</p>` : ''}</li>`

const course = (s, items) => `<section><h3>${esc(s.title)}</h3><ul>${items.map(dish).join('')}</ul></section>`

const picture = (name, widths, sizes, w, h, alt, extra = '') => {
  const set = (ext) => widths.map((x) => `img/${name}-${x}.${ext} ${x}w`).join(', ')
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="img/${name}-${widths.at(-1)}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" ${extra}></picture>`
}

export const page = ({ site, menu, map, url, demo, ping, v }) => {
  const a = site.address
  const title = 'Da Daniela | Italian restaurant and pizzeria, Maida Vale'
  const description = `Family-run pizzeria and Italian restaurant at ${a.street}, ${a.area}, London ${a.postcode}. Bring your own wine, corkage ${site.corkage}. Open every day from noon.`
  const ogDescription = `Pizza, pasta and your own bottle of wine, under the blossom at ${a.street}, ${a.area}. Open every day from noon.`
  const ogAlt = 'Da Daniela’s dining room in low light: blossom over the ceiling and wall, a bicycle above the pizza oven, and wooden tables laid with glasses.'
  const front = (id) => menu.find((s) => s.id === id)
  const first = (id) => course(front(id), front(id).items.filter((d) => d.front))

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
  }

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${demo ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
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
<meta name="theme-color" content="#15100d">
<link rel="icon" href="${url}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${url}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${url}apple-touch-icon.png">
<link rel="preload" href="fonts/BodoniModa-500i.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/Lato-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css?${v.css}">
<script>document.documentElement.classList.add('js')</script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#menu">Skip to the menu</a>

<header class="hero" id="top">
  <div class="room">${picture('room', [828, 1656], '(min-width: 800px) 62vw, 118vw', 1656, 2024, 'The dining room in low light: blossom climbing the brick and over the ceiling, a bicycle hung above the kitchen, the pizza oven behind an old tiled counter, and wooden tables laid with green glasses.', 'fetchpriority="high"')}</div>
  <nav aria-label="Main">
    <a href="#menu">Menu</a>
    <a href="#find">Find us</a>
    <a href="tel:${site.phoneLink}">${site.phone}</a>
  </nav>
  <div class="hello">
    <p class="status" data-status>Open every day from noon</p>
    <h1>Da Daniela</h1>
    <p class="lead">Family-run pizzeria and Italian restaurant at ${a.street.replace(' ', '&nbsp;')}, ${a.area}. Bring your own wine.</p>
    <p class="act"><a class="solid" href="${site.book}">Book a table</a><a class="line" href="#menu">See the menu</a></p>
  </div>
</header>

<main>
<section class="menu" id="menu" aria-labelledby="menu-h">
  <div class="sheet">
    <header>
      <h2 id="menu-h">Menu</h2>
    </header>
    <div class="front">
      <div>${first('pizza')}${first('mains')}</div>
      <div>${first('starters')}</div>
      <div>${first('pasta')}</div>
    </div>
    <details>
      <summary><span class="more">See everything else</span><span class="less">Close</span></summary>
      <div class="rest">${menu.map((s) => [s, s.items.filter((d) => !d.front)]).filter(([, i]) => i.length).map(([s, i]) => course(s, i)).join('')}</div>
    </details>
    <p class="small"><b>Bring your own wine. Corkage is ${site.corkage}.</b> Got an allergy? Please tell us before you order.</p>
  </div>
</section>

<figure class="said"><blockquote>Reasonable prices, interesting decor and intimate atmosphere.</blockquote><figcaption>Tom Roche</figcaption></figure>

<section class="find" id="find" aria-labelledby="find-h">
  <div>
    <h2 id="find-h">${a.street}</h2>
    <p>${a.area}, ${a.city} ${a.postcode.replace(' ', '&nbsp;')}<br>Six minutes’ walk from Warwick Avenue</p>
    <p class="act"><a class="solid" href="${site.book}">Book a table</a><a class="line" href="${site.maps}">Directions</a></p>
    <p class="links"><a href="tel:${site.phoneLink}">${site.phone}</a><a href="mailto:${site.email}">${site.email}</a><a href="${site.instagram}">Instagram</a></p>
  </div>
  <div>
    <table>
      <caption>Opening hours</caption>
      ${grouped(site.hours).map((g) => `<tr data-days="${g.keys.join(' ')}"><th scope="row">${g.from === g.to ? g.from : `${g.from} to ${g.to}`}</th><td>${upper(clock(g.hours[0]))} to ${clock(g.hours[1])}</td></tr>`).join('\n      ')}
    </table>
    <p class="note" data-exception hidden>New Year hours can differ. Ring before you set off.</p>
    <p>Staying in? Ring and order a takeaway.</p>
  </div>
</section>
</main>

<footer>
  <p>Da Daniela, ${a.street}, ${a.city} ${a.postcode}</p>
  <p>Site by AlexWilder-Dev</p>
</footer>

<nav class="thumb" aria-label="Quick links"><a href="#menu">Menu</a><a href="tel:${site.phoneLink}">Ring</a><a class="solid" href="${site.book}">Book a table</a></nav>

<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="site.js?${v.js}" defer></script>
${ping}</body>
</html>
`
}
