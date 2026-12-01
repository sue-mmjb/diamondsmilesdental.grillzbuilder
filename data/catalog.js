// =====================================================================
//  GRILLZ BUILDER - THE ONE FILE TO EDIT
//
//  Every price, metal, product line, artist and design the customer
//  sees comes from this file. Nothing else needs changing to update
//  the catalogue.
//
//  >>> EVERY VALUE BELOW IS A PLACEHOLDER. <<<
//  Names starting with "Sample" and all prices are made up so the
//  builder can be tested. Replace them with real values before launch.
//
//  Editing tips:
//   - Keep the quotes around text and the commas at the end of lines.
//   - Prices are whole US dollars, no $ sign, no commas: 1500 not "$1,500".
//   - An "id" must be unique and should never change once orders exist,
//     because saved orders refer to designs, artists and metals by id.
//   - After saving this file, refresh the browser to see the change.
// =====================================================================

const catalog = {
  // Shows the yellow "sample prices" ribbon at the top of every screen.
  // Change to false once real prices and designs are in.
  showPlaceholderBanner: true,

  // Stored on every order so you know which price list the customer saw.
  // Change it whenever you change prices (for example "2027-01 price list").
  catalogVersion: 'PLACEHOLDER-2026-12-02',

  currency: 'USD',

  // Brand shown in the header. Change these for a partner clinic's
  // white-label version later.
  brand: {
    name: 'Diamond Smiles Dental',
    shortName: 'Diamond Smiles',
    homeUrl: 'https://diamond-smiles-shop.vercel.app/',
    // Logo shown in the top bar. Currently loaded from the live site.
    // To use a local copy, put the file in the "public" folder and write
    // its path here, for example '/logo.webp'. Set to null to show the name as text.
    logoUrl: 'https://diamond-smiles-shop.vercel.app/img/ds/logo-600.webp',
  },

  // Which teeth get a plain metal cap instead of the chosen design.
  // Tooth kinds the map knows: 'central', 'lateral', 'canine', 'premolar', 'molar'.
  // ['molar'] means the last tooth at each end of each row is a plain cap.
  plainCapToothKinds: ['molar'],
  plainCapProductLineId: 'plain-caps',

  // ------------------------------------------------------------------
  //  PRODUCT LINES
  //  pricePerTooth = base price for each tooth in this line.
  //  example       = optional real photo of this style, shown when customers
  //                  filter the gallery to it (put the file in public/designs).
  // ------------------------------------------------------------------
  productLines: [
    {
      id: 'gen1-full-diamond',
      label: 'Gen 1',
      name: 'Full diamond',
      description: 'Fully diamond-encrusted covers.',
      pricePerTooth: 400, // PLACEHOLDER
    },
    {
      id: 'gen2-hybrid',
      label: 'Gen 2',
      name: 'Hybrid',
      description: 'Natural white front teeth with diamond-set metal caps on the side teeth.',
      pricePerTooth: 300, // PLACEHOLDER
      example: '/designs/hybrid-example.webp', // the clinic's own photo of a hybrid
    },
    {
      id: 'gen3-open-face',
      label: 'Gen 3',
      name: 'Open-face',
      description: 'Open-face designs by our partner artists.',
      pricePerTooth: 200, // PLACEHOLDER
    },
    {
      id: 'plain-caps',
      label: 'Plain',
      name: 'Plain metal cap',
      description: 'Polished metal caps, used on back teeth.',
      pricePerTooth: 100, // PLACEHOLDER
    },
  ],

  // ------------------------------------------------------------------
  //  METALS  (the final list of metals is not confirmed yet)
  //  pricePerTooth = extra charge per tooth for this metal (0 = included).
  //  swatch = colour used for the dot and for highlighting the drawing.
  // ------------------------------------------------------------------
  metals: [
    { id: 'silver-925',      name: 'Sterling silver', pricePerTooth: 0,   swatch: '#C8CCD2' }, // PLACEHOLDER
    { id: 'gold-10k-yellow', name: '10k yellow gold', pricePerTooth: 50,  swatch: '#D2AE45' }, // PLACEHOLDER
    { id: 'gold-14k-yellow', name: '14k yellow gold', pricePerTooth: 100, swatch: '#DDB13E' }, // PLACEHOLDER
    { id: 'gold-14k-white',  name: '14k white gold',  pricePerTooth: 100, swatch: '#E4E2DA' }, // PLACEHOLDER
    { id: 'gold-14k-rose',   name: '14k rose gold',   pricePerTooth: 100, swatch: '#D9A08C' }, // PLACEHOLDER
    { id: 'gold-18k-yellow', name: '18k yellow gold', pricePerTooth: 150, swatch: '#E6BC48' }, // PLACEHOLDER
  ],

  // ------------------------------------------------------------------
  //  DIAMONDS  (stone settings the customer can add tooth by tooth)
  //  pricePerTooth = extra charge for each tooth with this setting.
  //  pattern = how the 3D model lays the stones out (do not rename):
  //    none · single (one stone) · line (a row across the tooth)
  //    halo (a ring round the edge) · pave (the whole face covered)
  //  Back teeth with a plain cap cannot take stones.
  // ------------------------------------------------------------------
  diamondOptions: [
    { id: 'none',   name: 'No stones',    pattern: 'none',   pricePerTooth: 0,   note: 'Polished metal only' },
    { id: 'single', name: 'Single stone', pattern: 'single', pricePerTooth: 80,  note: 'One stone in the centre' }, // PLACEHOLDER
    { id: 'line',   name: 'Diamond line', pattern: 'line',   pricePerTooth: 250, note: 'A row across the tooth' }, // PLACEHOLDER
    { id: 'halo',   name: 'Halo edge',    pattern: 'halo',   pricePerTooth: 550, note: 'Stones round the edge' }, // PLACEHOLDER
    { id: 'pave',   name: 'Full pavé',    pattern: 'pave',   pricePerTooth: 900, note: 'The whole tooth set with stones' }, // PLACEHOLDER
  ],

  // ------------------------------------------------------------------
  //  ARTISTS  (about 20 planned)
  // ------------------------------------------------------------------
  artists: [
    { id: 'house',    name: 'Diamond Smiles studio' },
    { id: 'artist-a', name: 'Sample Artist A' }, // PLACEHOLDER
    { id: 'artist-b', name: 'Sample Artist B' }, // PLACEHOLDER
    { id: 'artist-c', name: 'Sample Artist C' }, // PLACEHOLDER
    { id: 'artist-d', name: 'Sample Artist D' }, // PLACEHOLDER
    { id: 'artist-e', name: 'Sample Artist E' }, // PLACEHOLDER
  ],

  // ------------------------------------------------------------------
  //  DESIGNS  (about 100 to 130 planned)
  //  productLineId = which product line above it belongs to.
  //  artistId      = who gets the credit (must match an artist id above).
  //  premium       = one-off design charge on top of the per-tooth prices.
  //  image         = leave as null to show neutral placeholder artwork,
  //                  or put a real picture in the "public/designs" folder
  //                  and write its path, for example '/designs/halo.jpg'.
  // ------------------------------------------------------------------
  designs: [
    { id: 'plain-polish', name: 'Plain polished', productLineId: 'plain-caps',        artistId: 'house',    premium: 0,   image: null },

    { id: 'sample-a1',    name: 'Sample design A1', productLineId: 'gen3-open-face',    artistId: 'artist-a', premium: 100, image: null }, // PLACEHOLDER
    { id: 'sample-a2',    name: 'Sample design A2', productLineId: 'gen3-open-face',    artistId: 'artist-a', premium: 150, image: null }, // PLACEHOLDER
    { id: 'sample-a3',    name: 'Sample design A3', productLineId: 'gen1-full-diamond', artistId: 'artist-a', premium: 250, image: null }, // PLACEHOLDER

    { id: 'sample-b1',    name: 'Sample design B1', productLineId: 'gen3-open-face',    artistId: 'artist-b', premium: 100, image: null }, // PLACEHOLDER
    { id: 'sample-b2',    name: 'Sample design B2', productLineId: 'gen2-hybrid',       artistId: 'artist-b', premium: 150, image: null }, // PLACEHOLDER
    { id: 'sample-b3',    name: 'Sample design B3', productLineId: 'gen2-hybrid',       artistId: 'artist-b', premium: 200, image: null }, // PLACEHOLDER

    { id: 'sample-c1',    name: 'Sample design C1', productLineId: 'gen3-open-face',    artistId: 'artist-c', premium: 50,  image: null }, // PLACEHOLDER
    { id: 'sample-c2',    name: 'Sample design C2', productLineId: 'gen3-open-face',    artistId: 'artist-c', premium: 100, image: null }, // PLACEHOLDER
    { id: 'sample-c3',    name: 'Sample design C3', productLineId: 'gen1-full-diamond', artistId: 'artist-c', premium: 300, image: null }, // PLACEHOLDER

    { id: 'sample-d1',    name: 'Sample design D1', productLineId: 'gen2-hybrid',       artistId: 'artist-d', premium: 100, image: null }, // PLACEHOLDER
    { id: 'sample-d2',    name: 'Sample design D2', productLineId: 'gen3-open-face',    artistId: 'artist-d', premium: 150, image: null }, // PLACEHOLDER
    { id: 'sample-d3',    name: 'Sample design D3', productLineId: 'gen1-full-diamond', artistId: 'artist-d', premium: 200, image: null }, // PLACEHOLDER

    { id: 'sample-e1',    name: 'Sample design E1', productLineId: 'gen3-open-face',    artistId: 'artist-e', premium: 0,   image: null }, // PLACEHOLDER
    { id: 'sample-e2',    name: 'Sample design E2', productLineId: 'gen2-hybrid',       artistId: 'artist-e', premium: 150, image: null }, // PLACEHOLDER
    { id: 'sample-e3',    name: 'Sample design E3', productLineId: 'gen3-open-face',    artistId: 'artist-e', premium: 250, image: null }, // PLACEHOLDER
  ],
};

export default catalog;
