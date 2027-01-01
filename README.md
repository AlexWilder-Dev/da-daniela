# Da Daniela

Website for Da Daniela, the family-run pizzeria and Italian restaurant at 49 Shirland Road, Maida Vale, London W9.

Plain static HTML, CSS and one small script, built from two content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/da-daniela/

## The look

The dining room in the evening:

- **Their photograph** fills the first screen, graded towards candlelight.
- **Dark wood**, **candle cream** and the **red** of the poster frame on their brick wall. The pink is left to the blossom.
- **Bodoni** italic for the name and headings. **Lato** for reading, as on their printed menu.

## The page

1. **First screen**: the room, the name, open or not right now, the address, bring your own wine, and booking.
2. **Menu**: eleven dishes with prices on one sheet of paper, and everything else underneath.
3. **A customer**, in their own words.
4. **49 Shirland Road**: hours, directions, phone, takeaway.

On a phone, Menu, Ring and Book stay under the thumb once the first screen has gone. Without JavaScript the page is complete, minus the live opening line.

## Preview

```sh
node build.mjs
python3 -m http.server 8000 -d dist
```

Add `?now=2027-01-05T18:40` to the address to see the page at another time.

## Common edits

- **Hours, phone, corkage, booking link**: `content/site.json`. Dates in `unconfirmedDates` show "ring us first" in place of open or closed.
- **Dishes**: `content/menu.json`. Add `"price": "£9.95"` to a dish and it appears beside the name. `"front": true` puts it on the front of the menu.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py`. `node tools/cards.mjs` redraws the link preview and icons.

## Visit ping

Set a repository variable called `NTFY_TOPIC` (Settings, Secrets and variables, Actions, Variables) and the next build tells that [ntfy.sh](https://ntfy.sh) topic the first time someone opens the page. Without it, the ping is left out. Add `?v=name` to the link you send to see who opened it. Open the site once with `#me` on the end so your own visits aren't counted.

## Deploying

`.github/workflows/pages.yml` builds and publishes to GitHub Pages on every push to `main`. For the restaurant's own domain, build with `SITE_URL=https://dadaniela.co.uk/`; that also drops the `noindex` tag the demo carries.

## Before it goes live

Where every fact came from is in [`research/notes.md`](research/notes.md). To confirm with the restaurant: current menu and prices, corkage, which hours are right, New Year hours, whether they still take OpenTable bookings, and permission for the photograph.

Fonts under the SIL Open Font Licence.
