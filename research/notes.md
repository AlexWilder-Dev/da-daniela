# Da Daniela: research notes

Everything here was checked on 31 December 2026. "Confirmed" means the restaurant says it on its own site, or a public register does.

## The place

- **49 Shirland Road, Maida Vale, London W9 2JD.** Confirmed: their contact page and the food hygiene register (business 1854638, rated 4 on 20 November 2025).
- **020 7289 0008**, info@dadaniela.co.uk, [@dadaniela_restaurant](https://www.instagram.com/dadaniela_restaurant/). Confirmed: contact page, Instagram.
- A family-run pizzeria and Italian restaurant. Their words, from the [W9 Maida Vale listing](https://w9maidavale.com/businesses/da-daniela/): "Family run local Pizzeria and Italian restaurant right in the heart of Maida Vale." From their own About page: "great Italian food in a homely environment".
- One room, low-lit in the evening: candles in coloured glass, a dark ceiling with blossom across it and down the wall, a bicycle hung over the pass, a domed pizza oven behind a counter faced in old pressed-tin panels, brick, vintage posters, a string of chillies, enamel lamps, wooden tables and unmatched chairs.
- **Bring your own.** Their Instagram says BYOB. Corkage £4.95 on the 2019 printed menu and in later Google reviews; one review says £2.50. They sell wine too (a customer quote on their site mentions it).
- Takeaway: "Can't join us, have a takeaway" on the About page.

## What people say

- **Praise:** the pizza first, then the room, then the prices and the BYO. Tripadvisor 4.2 from about 176 reviews, OpenTable 4.5 from 12.
- **Complaints:** slow or short service when it is busy.
- **Who comes:** neighbours. "The locals secret!" is the first quote on their homepage.
- The three quotes on the page are from their homepage, shortened but not reworded: Anastasia Stutz, Camilla Purkis White, Tom Roche.

## What is wrong with the site they have now

1. **The booking button is dead.** "Book now" opens a Quandoo page. Quandoo [stopped taking bookings on 30 September 2026](https://www.verdictfoodservice.com/news/quandoo-to-shut-restaurant-booking-platform-by-end-of-2026/) and its address no longer resolves.
2. **The menu page has no menu.** Its PDF viewer is pointed at the page builder's blank placeholder image.
3. **Two sets of hours.** The contact page says Monday to Saturday 12:00 to 23:00 and Sunday 12:00 to 22:30. The reservation page says 07:30 to 23:00 and 09:30 to 21:30.
4. **Wrong door numbers elsewhere.** Their 2019 menu printed 59, the W9 listing says 52, LondonTown still has Porchester Road.

## Where each thing on the page comes from

| On the page | Source | Confirmed? |
| --- | --- | --- |
| Address, phone, email | Contact page | Yes |
| Hours | Contact page. Google also has them closing at 11pm on a Friday | Yes, but see the clash above |
| New Year hours | Not published, so the page says to ring | Unknown |
| Dish names | Current delivery listings, read through search results | Ask |
| Dish descriptions | Their printed menu of May 2019 (`sources/printed-menu-2019.pdf`), and delivery listings for newer pizzas | Ask |
| The 11 prices on the front of the menu | Uber Eats, read through search results, undated | **Ask** |
| Dishes under "See everything else" | No prices shown: the only full list is from 2019, and delivery apps disagree (a Margherita is £9.95 on one, £16.25 on another) | Needed |
| Corkage £4.95 | 2019 menu and later reviews | Ask |
| Booking link | Their OpenTable listing, which is also the booking link on their Google profile | Ask whether they still use it |
| Six minutes from Warwick Avenue | OpenStreetMap: 458 m on foot | Measured |

Not reachable: Deliveroo, Uber Eats, Just Eat, Tripadvisor, Yelp and OpenTable refused automated visits, so anything from them came through search results.

Left out: "Madonna and Kylie Minogue" as past customers (delivery-app copy, nothing behind it), live music (one review, no schedule), dishes only on the 2019 menu.

## Photographs

- `photos/room-w9maidavale.jpg`: the dining room, from their W9 Maida Vale listing. *The room section, and out of focus behind the table in every scene.*

Their own [gallery](https://dadaniela.co.uk/gallery/) and About pages hold 27 more, uploaded in June 2021. The site blocks automated downloads, so none have been seen or used. Ask the restaurant for the originals, or save them from the page by hand into `photos/`.

## Design reasoning

The idea is **a table for the evening**. People come here at night, with their own bottle, for pizza in a candlelit room with blossom over it. So the page is that evening, in order: the candle is lit, the pizza is chosen, the wine is poured, the night ends.

- **Opening.** Black, then a candle, then the room. The room behind the table is the restaurant's own photograph, out of focus.
- **Pizza.** Scrolling lifts you off your chair until you are looking straight down at the plate. All twenty round pizzas are there, each topped with what the menu says and nothing else. Tap a name or swipe.
- **Bring your own.** The glass fills as you scroll, then the wine fills the screen and becomes the rest of the menu. Corkage is stated once, plainly.
- **The room.** One real photograph, uncropped, and two customers.
- **The end of the night.** The same table: crusts, an empty bottle, the candle low. Hours, directions, booking. You can blow the candle out.

**The table, the food and the wine are 3D models made for this site, not photographs of Da Daniela's cooking.** They stand in until there are real ones. The code that makes them is in `tools/3d`.

- **Colour.** Everything comes from the scene: night `#0b0604`, linen in candlelight `#ffe9cf`, flame `#ffb25e` for anything you press, the blossom `#f4a7a8`, and wine `#3b0813` behind the menu.
- **Type.** Yeseva One for the name and the dishes: full, warm, a little glamorous, and it reads in low light. Alegreya Sans for everything small. They have no logo online, only their name typed out.
- **Movement.** The scroll is never taken over: the picture follows the finger and stops when it stops. With reduced motion switched on, the scenes change without travelling.

Two earlier versions were scrapped. The first was white and hot pink with a map to somebody else's bottle shop. The second was dark and tidy, and could have been anybody's.

## What the owners most want from this

1. A phone call or a booking from everyone who looks them up: a button that works, one set of hours, the right door number.
2. Bring-your-own as the reason to choose them over the next Italian.
3. The room and the menu seen before someone decides, on their own site and not on a delivery app.
