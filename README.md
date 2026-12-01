# Grillz Builder — version 1

A small website where a customer designs a removable grill and asks for a fitting.

1. **Design studio** – one screen, like a 3D product configurator. A 3D model in the warm
   grey of the clinic's model scan (teeth and gum one colour, torn trimmed edges)
   sits on top (left on computers). It stays still until the customer drags it, then stays
   where they leave it. Below it:
   - **Undo** and **Clear**, and **Both / Top / Bottom** buttons that move the camera to
     show that row up close.
   - Four tabs that change in place: **Teeth** (tap teeth on the model, or quick picks
     Top 6 / Top 8 / Bottom 6 / Bottom 8; each picked tooth wears a metal shell, a little
     larger than the tooth and running just past its edge, like a real grill),
     **Metal** (the shells change metal instantly),
     **Diamonds** (optional stones: none, single stone, diamond line, halo edge or full pavé,
     for all picked teeth at once or one tooth at a time: tap a tooth on the model or in the
     small tooth row; the stones appear on the 3D teeth and the camera zooms in),
     **Design** (gallery with style filter, artist filter and artist credit on every design;
     the camera zooms in on the picked teeth, with a "Full view" button). Filtering to
     **Hybrid** shows the clinic's photo of a real hybrid piece.
   - A one-line guide ("6 teeth on top · 18k yellow gold. Next: choose a design.") and an
     always-visible price bar: teeth + metal + stones + design, the estimated total and tooth
     count. The button walks the customer on (Next: metal, Next: diamonds, Next: design) and
     then opens **Review**:
     a pop-up with the itemised estimate, clearly marked as an estimate.
   - A "Photo" link switches to the model scan photo instead of the 3D model. The photo
     moves like the model: drag to turn it (it tilts, with light and shade following),
     Both / Top / Bottom glide to each row (the other row steps back into the dark), and
     the Diamonds and Design tabs zoom in on the picked teeth. A photo has no sides, so it
     tilts rather than showing the back teeth; the 3D model is the one that fully turns.
2. **Book your fitting** – summary with prices and Edit links (back to the right tab),
   contact details, **Send photos of your teeth** (five guided photos: front, left, right,
   top, bottom; optional, always on show), and the fitting request.
3. **Thank-you** – tells the customer the clinic is reviewing the request and gives an order reference.

No tooth numbers are shown to customers. There is **no payment** and **no AI preview**.

**Phone and computer layouts.** On phones the screens are stacked, with the photo edge to
edge. On computers (wider than 960 px) the photo sits on the left and stays in view while
the choices scroll on the right.

There is **no payment** and **no AI preview**. Metal on the photo is the real photo recoloured
(its own light and shade mapped to the metal's colours), not a generated image. Design
pictures are neutral placeholder patterns until real artwork is added.

### Changing the model photo

The photo is `public/smile/model-scan.webp` (a front view of a model scan, plaster-white on
black). Each tooth's tap
area is traced on it in [`lib/photoTeeth.js`](lib/photoTeeth.js) as a box in photo pixels.
To use a new photo, take it straight-on against black, replace the file, update `PHOTO_SIZE`,
and re-trace the boxes so each sits around its tooth.

Look and feel match the live site's dark "experience" pages
(diamond-smiles-shop.vercel.app/experience/diamond-facet-veneers): black background,
Clash Grotesk font and the Diamond Smiles logo in a white top bar. All highlights (buttons,
selected items, links, picked teeth) use Diamond Smiles gold on black. The colours are set
at the top of `app/globals.css` (`--accent`, `--accent-2`, `--accent-3`).

---

## How to run it

You need **Node.js 20.9 or newer** installed (nodejs.org, "LTS" version).

**Easiest (Windows):** double-click **`Start Grillz Builder.cmd`**.
The first time, it installs what it needs (about a minute), then opens
`http://localhost:3000/grillz-builder` in your browser. Keep the black window open while
you use it; close it to stop.

**From a terminal:**

```
npm install      (first time only)
npm run dev
```

Then open http://localhost:3000/grillz-builder

To try it on your phone, connect the phone to the same Wi-Fi and open the "Network" address
the terminal prints (for example `http://192.168.1.46:3000/grillz-builder`).

---

## Where to change prices, metals, product lines and designs

Everything the customer sees comes from **one file: [`data/catalog.js`](data/catalog.js)**.
Open it in any text editor (Notepad works), change values, save, and refresh the browser.

| What | Where in `catalog.js` | Notes |
|---|---|---|
| Price per tooth for each product line (Gen 1, Gen 2, Gen 3, plain caps) | `productLines` → `pricePerTooth` | Whole dollars, no `$` or commas |
| Metals and their extra cost per tooth | `metals` → `pricePerTooth`, `swatch` (colour) | `0` shows as "Included" |
| Diamond settings and their extra cost per tooth | `diamondOptions` → `name`, `pricePerTooth` | Keep each `pattern` as it is (it sets how the 3D model lays out the stones) |
| Artists | `artists` | Each needs a unique `id` |
| Designs | `designs` | `productLineId`, `artistId`, `premium` (one-off design charge), `image` |
| Which teeth get a plain metal cap | `plainCapToothKinds` | Currently the back tooth at each end of each row |
| "Test version" ribbon | `showPlaceholderBanner` | Set to `false` when prices are real |
| Logo, clinic name, "back to site" link | `brand` | Change for a partner clinic's white-label version later |

**How the estimate is worked out**

```
teeth           = front teeth × the design's product-line price per tooth
                + back teeth  × the plain-cap price per tooth
metal           = all selected teeth × the metal's price per tooth
diamonds        = for each stone setting: teeth with it × its price per tooth
design premium  = the design's one-off premium
estimate        = teeth + metal + diamonds + design premium
```

**Adding real design pictures:** put the image (JPG/PNG/WEBP, square works best) in the
`public/designs` folder (create it if needed), then set that design's `image` to
`'/designs/your-file.jpg'`. Designs without an image keep the neutral placeholder pattern.

**Adding more designs:** copy one line in `designs`, give it a new unique `id`, and change
the name, product line, artist and premium. 100–130 designs is fine; the gallery has
style and artist filters.

---

## What is placeholder right now

- **All prices** (per-tooth prices, metal surcharges, diamond settings, design premiums).
- **The diamond settings** (single stone, diamond line, halo edge, full pavé) and their prices.
- **The metal list** (the final list is not confirmed yet).
- **Artists** ("Sample Artist A"–"E") and **designs** ("Sample design A1"…); the only
  non-sample design is "Plain polished" by the studio.
- **Design artwork** – neutral geometric patterns labelled "Placeholder art". They are
  deliberately not product photos.
- **Logo** – loaded from the live site's address. To make the builder fully independent,
  save the logo into `public/` and point `brand.logoUrl` at it.
- **The 3D teeth** – generated in code ([`lib/smile3d.js`](lib/smile3d.js)) from standard tooth
  sizes, coloured and lit to look like the clinic's own scan screenshot (it is not a copy of
  any other grillz site). To use the clinic's exact model, the lab can export the 3D files from
  its design software: top model, bottom model, and each tooth as a separate file named by
  tooth number, ideally from a practice model rather than a patient. They can then be loaded
  in place of the generated teeth.

---

## Where orders go

Each "Send fitting request" creates **one order record**:

- **`orders/GZ-YYYYMMDD-XXXXXX.json`** – e.g. `orders/GZ-20261202-JNMCNC.json`.
  The ID is unique (date + random letters/numbers).
- Photos (if the customer added any) go in **`orders/photos/<order ID>/`**
  (`front.jpg`, `left.jpg`, `right.jpg`, `upper.jpg`, `lower.jpg`).

The record is plain text and can be opened in Notepad. It contains:

- `orderId`, `createdAt` and `createdAtClinicTime` (Houston time)
- `selection` – teeth (count, top/bottom, Universal tooth numbers and names for the clinic,
  whether each tooth gets the design or a plain cap, and its stones), `diamonds` (the teeth
  with stones and the setting on each), `metalId`, `designId`, `artistId`, product line
- `estimate` – the itemised lines and total, marked `"isFinalQuote": false`, plus the
  price-list version the customer saw
- `customer` – name, phone, email, preferred contact, notes (best times or questions)
- `consents` – the customer confirmed the estimate is not a final quote and agreed to be contacted
- `photos` – list of saved photo files
- `paymentTaken: false`

The orders already in `orders/` are **test orders** made while checking the site
("Test Customer", "API Test", "Layout Check", "Scan Style Check"). Delete them whenever you like.

### Optional: send each order to email, Slack, a spreadsheet, etc.

Copy `.env.example` to `.env.local`, set `ORDER_WEBHOOK_URL` to a webhook address, and
restart. Every new order is then also sent there as JSON (it is still saved locally first,
so nothing is lost if the webhook is down). An easy route to email: a Zapier or Make
"Catch Hook" → "Send Email" (or "Add row to Google Sheet").

Other settings in `.env.local`: `ORDERS_DIR` (save orders somewhere else) and
`CLINIC_TIMEZONE` (default `America/Chicago`).

---

## Wording rules built in

- Every price is labelled an **estimate**; the review screen, thank-you screen and the
  required tick-box all say it is **not a final quote** and that **fit is confirmed by a
  dentist's scan** at the fitting.
- No health claims and nothing that reads as a diagnosis. The photo step says photos help
  the clinic prepare; it does not claim to assess anything.
- "No payment is taken online" is stated on the review screen; the thank-you screen says
  nothing has been charged.

---

## How it could go live later (nothing has been published)

Two options:

1. **Add it to the existing Diamond Smiles site** (recommended once the colleague shares
   the site's code). The live site is also built with Next.js, so the builder can be copied
   in as a page: the folders `app/grillz-builder`, `app/api/grillz-orders`, `components`,
   `lib` and `data`. The styles in `app/globals.css` would need to be limited to the builder
   pages so the dark background does not affect the rest of the site.
2. **Publish it on its own** on Vercel (sign in at vercel.com → "Add New Project" → import
   this folder from GitHub, or run `npx vercel` in this folder).

**Before going live, either way:**

- **Saving orders:** hosting services like Vercel do not keep files written by the site,
  so the `orders/` folder will not work there. Set `ORDER_WEBHOOK_URL` (or add a proper
  database) and add file storage for photos (for example Vercel Blob or S3).
- **Privacy:** orders hold names, phone numbers, emails and mouth photos. Have the clinic
  confirm how these should be stored and who can see them under its usual patient-privacy
  rules, and add a privacy notice link on the review screen.
- Replace placeholder prices, metals, artists and artwork; set `showPlaceholderBanner` to `false`.
- Consider simple spam protection on the request form.

---

## Files at a glance

| File / folder | What it is |
|---|---|
| `data/catalog.js` | **The one file to edit** for prices, metals, product lines, artists, designs |
| `app/grillz-builder/page.js` | Design studio (3D model, tabs, price bar, review pop-up) |
| `components/ReviewSheet.js` | The review pop-up over the studio |
| `app/grillz-builder/confirm/page.js` | Booking – summary, contact details, photos, request |
| `app/grillz-builder/thank-you/page.js` | Thank-you |
| `app/api/grillz-orders/route.js` + `lib/orders.js` | Receives a request and saves the order record |
| `lib/pricing.js` | The estimate calculation (used on screen and again when saving) |
| `lib/photoTeeth.js` + `components/PhotoMap.js` | The photo tooth picker (traced teeth, metal recolouring) |
| `lib/smile3d.js` | The optional 3D model (teeth, models, lighting, turning and tapping) |
| `lib/teeth.js` | Tooth list, quick picks, and the tooth names stored on orders |
| `components/` | Shared pieces (photo picker, 3D model, flat fallback drawing, price bar, photo step, placeholder art) |
| `app/globals.css` | Colours, fonts and layout |
| `orders/` | Saved orders and photos (not for sharing; contains personal details) |

Built with Next.js 16, React 19 and three.js (3D).
