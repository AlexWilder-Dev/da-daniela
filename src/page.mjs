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

const dish = (d) => `<li><b>${esc(d.name)}</b>${d.price ? `<span class="price">${esc(d.price)}</span>` : ''}${d.text ? `<span>${esc(d.text)}</span>` : ''}</li>`

const section = (s) => `
      <section class="course" id="${s.id}" style="--hue:${s.colour}">
        <h3>${esc(s.title)}</h3>
        <ul>
          ${s.items.map(dish).join('\n          ')}
        </ul>
      </section>`

const picture = (name, widths, sizes, w, h, alt, extra = '') => {
  const set = (ext) => widths.map((x) => `img/${name}-${x}.${ext} ${x}w`).join(', ')
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="img/${name}-${widths.at(-1)}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" ${extra}></picture>`
}

export const page = ({ site, menu, map, url, demo, ping, v }) => {
  const a = site.address
  const title = 'Da Daniela | Italian restaurant and pizzeria, Maida Vale'
  const description = `Family-run pizzeria and Italian restaurant at ${a.street}, ${a.area}, London ${a.postcode}. Bring your own wine, corkage ${site.corkage}. Open every day from noon.`
  const ogDescription = `Pizza, pasta and a ceiling full of blossom at ${a.street}, ${a.area}. Bring your own wine. Open every day from noon.`
  const ogAlt = 'Da Daniela’s dining room: pink blossom over the ceiling and wall, a bicycle above the pizza oven, and wooden tables set for lunch.'
  const col = (ids) => `<div class="col">${ids.map((id) => section(menu.find((s) => s.id === id))).join('')}\n    </div>`
  const pct = ([x, y]) => `--x:${((x + 215) / 430 * 100).toFixed(2)}%;--y:${((y + 135) / 250 * 100).toFixed(2)}%`
  const p = map.points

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
    hours: site.hours, unconfirmed: site.unconfirmedDates, shop: site.bottleShop, walk: site.walk, phone: site.phone, book: site.book,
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
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${url}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${url}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${url}apple-touch-icon.png">
<link rel="preload" href="fonts/RozhaOne-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/Lato-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css?${v.css}">
<script>document.documentElement.classList.add('js')</script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#menu">Skip to the menu</a>

<header class="hero" id="top">
  <div class="stage">
    <div class="photo">${picture('room', [480, 828], '(min-width: 700px) 730px, 120vw', 828, 1012, 'The dining room: pink blossom climbing the wall and covering the ceiling, a bicycle hung above the pizza oven, a counter faced in old pressed-tin panels, and wooden tables laid with glasses and napkins.', 'fetchpriority="high"')}</div>
    <div class="bloom">${picture('blossom', [828, 1240], '(min-width: 700px) 730px, 120vw', 1240, 1061, '', 'fetchpriority="high"')}</div>
  </div>
  <h1>Da Daniela</h1>
  <div class="first">
    <p class="lead">Family-run pizzeria and Italian restaurant in the heart of Maida Vale.</p>
    <dl>
      <div><dt>Today</dt><dd data-status>Open from noon</dd></div>
      <div><dt>Find us</dt><dd><a href="${site.maps}">${a.street}, ${a.postcode.replace(" ", "&nbsp;")}</a></dd></div>
      <div><dt>Wine</dt><dd><a href="#bottle">Bring your own, ${site.corkage} corkage</a></dd></div>
    </dl>
  </div>
</header>

<nav class="bar" aria-label="Main">
  <a class="name" href="#top">Da Daniela</a>
  <a href="#menu">Menu</a>
  <a href="#bottle"><span class="wide">Bring a bottle</span><span class="slim">Wine</span></a>
  <a href="#find">Find us</a>
  <a class="ring" href="tel:${site.phoneLink}"><span class="wide">${site.phone}</span><span class="slim">Ring</span></a>
  <a class="book" href="${site.book}"><span class="wide">Book a table</span><span class="slim">Book</span></a>
</nav>

<main>
<section class="bottle" id="bottle" aria-labelledby="bottle-h">
  <div class="words">
    <h2 id="bottle-h">Bring a bottle</h2>
    <p>Bring your own wine and it’s ${site.corkage} corkage. If you’re coming by Tube, ${site.bottleShop.name} on Formosa Street is on the walk from Warwick Avenue.</p>
    <form class="when" data-when hidden>
      <fieldset class="days"><legend>Which day?</legend><div data-days></div></fieldset>
      <label for="time">Sit down at <output data-time for="time">7.30pm</output></label>
      <input type="range" id="time" min="720" max="1320" step="15" value="1170">
    </form>
    <p class="plan" data-plan aria-live="polite">It’s three minutes from the station to the shop, and five from the shop to your table.</p>
    <p class="go"><a class="solid" data-book href="${site.book}">Book a table</a> <a href="tel:${site.phoneLink}">or ring ${site.phone}</a></p>
  </div>
  <div class="map">
    <div class="ground">
      <svg viewBox="-215 -135 430 250" aria-hidden="true" focusable="false">
        <path class="water" d="${map.water}"/>
        <path class="small" d="${map.small}"/>
        <path class="main" d="${map.main}"/>
        <path class="route direct" d="${map.route.direct}" pathLength="1"/>
        <path class="route via" d="${map.route.toShop}" pathLength="1"/>
        <path class="route via second" d="${map.route.toTable}" pathLength="1"/>
        <g class="stops"><circle cx="${p.station[0]}" cy="${p.station[1]}" r="5"/><circle class="shop" cx="${p.shop[0]}" cy="${p.shop[1]}" r="5"/><circle class="home" cx="${p.table[0]}" cy="${p.table[1]}" r="8"/></g>
      </svg>
      <ol>
        <li class="st" style="${pct(p.station)}"><b>Warwick Avenue</b><span data-st>Bakerloo line</span></li>
        <li class="sh" style="${pct(p.shop)}"><b>${site.bottleShop.name}</b><span data-sh>${site.bottleShop.street}</span></li>
        <li class="dd" style="${pct(p.table)}"><b>Da Daniela</b><span data-dd>${a.street}</span></li>
      </ol>
      <p class="streets" aria-hidden="true">${map.streets.map((r) => `<span style="${pct(r.at)};--r:${r.turn}deg">${r.name}</span>`).join('')}</p>
    </div>
    <p class="credit">Map data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></p>
  </div>
</section>

<section class="menu" id="menu" aria-labelledby="menu-h">
  <header>
    <h2 id="menu-h">Menu</h2>
    <p>Got an allergy? Tell us before you order, or ring ahead on <a href="tel:${site.phoneLink}">${site.phone}</a>.</p>
  </header>
  <nav class="tabs" aria-label="Menu sections">${menu.map((s) => `<a href="#${s.id}" style="--hue:${s.colour}">${esc(s.title)}</a>`).join('')}</nav>
  <div class="sheet">
    ${col(['pizza'])}
    ${col(['starters'])}
    ${col(['pasta'])}
    ${col(['mains', 'salads', 'desserts'])}
  </div>
</section>

<section class="room" aria-labelledby="room-h">
  <div class="bloom" aria-hidden="true">${picture('blossom', [828, 1240], '(min-width: 900px) 66vw, 104vw', 1240, 1061, '', 'loading="lazy"')}</div>
  <div class="words">
    <h2 id="room-h">Look up</h2>
    <p>The blossom covers the ceiling and comes right down the wall. There’s a bicycle hung over the pass, old posters on the brick and a string of chillies by the shelves. The pizza oven is behind the counter, in plain sight.</p>
  </div>
  <ul class="said">
    <li><blockquote>The best pizza I had in town</blockquote><cite>Anastasia Stutz</cite></li>
    <li><blockquote>Brilliant food cooked in true Italian style</blockquote><cite>Camilla Purkis White</cite></li>
    <li><blockquote>Reasonable prices, interesting decor and intimate atmosphere</blockquote><cite>Tom Roche</cite></li>
  </ul>
</section>

<section class="find" id="find" aria-labelledby="find-h">
  <div class="door">
    <h2 id="find-h"><span>49</span> Shirland Road</h2>
    <p>${a.area}, ${a.city} ${a.postcode}. We’re between the café at 47 and the estate agent at 51. Some old listings say 52 or 59. It’s 49.</p>
    <p class="go"><a class="solid" href="${site.maps}">Get directions</a> <a href="tel:${site.phoneLink}">${site.phone}</a> <a href="mailto:${site.email}">${site.email}</a> <a href="${site.instagram}">Instagram</a></p>
  </div>
  <div class="facts">
    <h3>Opening hours</h3>
    <table>
      ${days.map(([k, n]) => `<tr data-day="${k}"><th scope="row">${n}</th><td>${upper(clock(site.hours[k][0]))} to ${clock(site.hours[k][1])}</td></tr>`).join('\n      ')}
    </table>
    <p class="note" data-exception hidden>Our New Year hours can differ. Ring before you set off.</p>
    <h3>By Tube</h3>
    <p>Warwick Avenue, on the Bakerloo line, is six minutes’ walk.</p>
    <h3>Takeaway</h3>
    <p>Can’t join us? Ring and order a takeaway.</p>
  </div>
</section>
</main>

<footer>
  <p>Da Daniela, ${a.street}, ${a.city} ${a.postcode}</p>
  <p>Site by AlexWilder-Dev</p>
</footer>

<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="site.js?${v.js}" defer></script>
${ping}</body>
</html>
`
}
