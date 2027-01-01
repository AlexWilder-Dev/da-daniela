# Da Daniela

A speculative site for Da Daniela, the Italian restaurant at 49 Shirland Road, Maida Vale, London W9 2JD.

Live: https://alexwilder-dev.github.io/da-daniela/

It is a demo. Nothing is booked, ordered or sent from it: booking opens their OpenTable page, and the phone and email links open your own apps.

## The evening

1. **The table.** The page opens black, a candle is lit, and the room comes up behind it.
2. **The pizzas.** Scroll and you rise until you are looking straight down at the plate. Twenty pizzas, each with the toppings on the menu. Tap a name, or swipe.
3. **The bottle.** The glass fills as you scroll, and the wine becomes the rest of the menu.
4. **The room.** Their photograph, and two of their customers.
5. **The end of the night.** Hours, directions, booking. Blow out the candle.

The table, food and wine are 3D models made for this site, not photographs of the restaurant's cooking. The room behind them is the restaurant's own photograph.

## Preview

    node build.mjs
    npx serve dist

Add `?now=2027-01-05T18:40` to the address to see the page at another time.

## Change things

- **Hours, phone, booking link, corkage**: `content/site.json`. Dates in `unconfirmedDates` show "ring us first" instead of a promise.
- **Dishes**: `content/menu.json`. Add `"price": "£9.95"` to a dish and it moves to the front of its section.
- **Words and layout**: `src/page.mjs`, `src/site.css`, `src/site.js`.

## The pictures

Made with Blender as a Python module, then sized for the page. None of this is needed to build the site.

    pip install bpy numpy pillow opencv-python-headless
    python tools/images.py room room.jpg                  # grade the photograph
    python tools/3d/table.py room.jpg <jobs>              # the table, the rise, the pour
    python tools/3d/pizzas.py renders/final 900 16        # one of each pizza
    python tools/images.py scenes renders                 # size and match the light
    node tools/cards.mjs renders/out/hero-wide-both.png   # link preview and icons

A new pizza is one line in `tools/3d/pizzas.py`, made from the ingredients in `tools/3d/food.py`.

## Deploy

Pushing to `main` builds and publishes through GitHub Actions. To hear when the demo is opened, set a repository variable called `NTFY_TOPIC` to an [ntfy.sh](https://ntfy.sh) topic.

Fonts under the SIL Open Font License, in `public/fonts`.

Site by AlexWilder-Dev

## How the moving scenes stay smooth

The rising camera is 26 pictures, not a video. `src/site.js` hands them to the graphics chip before they are needed and works out every view in between from where the camera stood (the same sums as `camera()` in `tools/3d/table.py`, so change both together). Nothing is unpacked, measured or laid out while the page scrolls. Without WebGL it shows the nearest picture instead.
