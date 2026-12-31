# Da Daniela

Website for Da Daniela, the family-run pizzeria and Italian restaurant at 49 Shirland Road, Maida Vale, London W9.

Plain static HTML, CSS and one small script, built from three content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/da-daniela/

## The look

Taken from the dining room:

- **The blossom** that covers their ceiling hangs from the top of the page and grows out of the photograph. It is cut from their own picture.
- **White** from their printed menu, **near-black** from the ceiling, **pink** from the petals, **cream** from the tin tiles on the counter.
- **Rozha One** for headings, after the old posters on the wall. **Lato** for reading, as on their printed menu.

## The page

1. **First screen**: the name, the room, open or not right now, the address, and bring-your-own.
2. **Bring a bottle**: pick a day and a time, and the map works out when to leave Warwick Avenue and whether the bottle shop on the way is open.
3. **Menu**: every section, in the colours of the printed one.
4. **Look up**: the room, and three customers.
5. **Find us**: number 49, hours, the walk from the Tube, takeaway.

Brush the blossom and a few petals fall. Motion is off for visitors who prefer less of it. Without JavaScript the page is complete, minus the live opening line and the walk planner.

## Preview

```sh
node build.mjs
python3 -m http.server 8000 -d dist
```

Add `?now=2027-01-05T18:40` to the address to see the page at another time.

## Common edits

- **Hours, phone, corkage, booking link**: `content/site.json`. Dates in `unconfirmedDates` show "ring us first" in place of open or closed.
- **Dishes**: `content/menu.json`. Add `"price": "£9.95"` to a dish and it appears beside the name.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py`. `node tools/cards.mjs` redraws the link preview and icons.

## Visit ping

Set a repository variable called `NTFY_TOPIC` (Settings, Secrets and variables, Actions, Variables) and the next build tells that [ntfy.sh](https://ntfy.sh) topic the first time someone opens the page. Without it, the ping is left out. Add `?v=name` to the link you send to see who opened it. Open the site once with `#me` on the end so your own visits aren't counted.

## Deploying

`.github/workflows/pages.yml` builds and publishes to GitHub Pages on every push to `main`. For the restaurant's own domain, build with `SITE_URL=https://dadaniela.co.uk/`; that also drops the `noindex` tag the demo carries.

## Before it goes live

Where every fact came from is in [`research/notes.md`](research/notes.md). To confirm with the restaurant: current menu and prices, corkage, which hours are right, New Year hours, whether they still take OpenTable bookings, and permission for the photograph.

Map data © OpenStreetMap contributors. Fonts under the SIL Open Font Licence.
