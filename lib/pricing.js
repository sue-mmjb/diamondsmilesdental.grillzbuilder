// Price estimate. Used by the screens (live updates) and again by the server
// when an order is saved, so the stored estimate always matches the catalogue.
//
// Estimate = teeth + metal + design premium
//   teeth          front teeth x the design's product line price per tooth
//                  + back teeth x the plain cap price per tooth
//   metal          all selected teeth x the metal's price per tooth
//   design premium the design's one-off premium

import catalog from '@/data/catalog';
import { TOOTH_BY_NUMBER } from '@/lib/teeth';

export const findMetal = (id) => catalog.metals.find((m) => m.id === id) || null;
export const findDesign = (id) => catalog.designs.find((d) => d.id === id) || null;
export const findArtist = (id) => catalog.artists.find((a) => a.id === id) || null;
export const findProductLine = (id) => catalog.productLines.find((p) => p.id === id) || null;

const plainCapKinds = new Set(catalog.plainCapToothKinds || []);

export function isPlainCapTooth(number) {
  const t = TOOTH_BY_NUMBER[number];
  return Boolean(t && plainCapKinds.has(t.kind));
}

// Lowest per-tooth price among product lines that have designs other than
// plain caps. Used for "from" prices before a design is chosen.
function lowestDesignLinePrice() {
  const lineIds = new Set(
    catalog.designs
      .map((d) => d.productLineId)
      .filter((id) => id !== catalog.plainCapProductLineId),
  );
  const prices = catalog.productLines
    .filter((p) => lineIds.has(p.id))
    .map((p) => p.pricePerTooth);
  return prices.length ? Math.min(...prices) : 0;
}

export function formatMoney(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: catalog.currency || 'USD',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

const teethWord = (n) => `${n} ${n === 1 ? 'tooth' : 'teeth'}`;

export function estimate({ teeth = [], metalId = null, designId = null }) {
  const selected = teeth.filter((n) => TOOTH_BY_NUMBER[n]);
  const back = selected.filter(isPlainCapTooth);
  const front = selected.filter((n) => !isPlainCapTooth(n));
  const count = selected.length;

  const metal = findMetal(metalId);
  const design = findDesign(designId);
  const designLine = design ? findProductLine(design.productLineId) : null;
  const capLine = findProductLine(catalog.plainCapProductLineId);

  const frontRate = designLine ? designLine.pricePerTooth : lowestDesignLinePrice();
  const capRate = capLine ? capLine.pricePerTooth : 0;

  const lines = [];

  // Teeth
  if (front.length) {
    lines.push({
      key: 'teeth-front',
      group: 'teeth',
      label: designLine
        ? `${teethWord(front.length)} · ${designLine.name}`
        : `${teethWord(front.length)} · from`,
      detail: `${front.length} × ${formatMoney(frontRate)}`,
      amount: front.length * frontRate,
      isFrom: !designLine,
    });
  }
  if (back.length) {
    lines.push({
      key: 'teeth-back',
      group: 'teeth',
      label: `${teethWord(back.length)} · ${capLine ? capLine.name.toLowerCase() : 'plain cap'}`,
      detail: `${back.length} × ${formatMoney(capRate)}`,
      amount: back.length * capRate,
    });
  }

  // Metal
  lines.push(
    metal
      ? {
          key: 'metal',
          group: 'metal',
          label: metal.name,
          detail: metal.pricePerTooth ? `${count} × ${formatMoney(metal.pricePerTooth)}` : 'included',
          amount: count * metal.pricePerTooth,
        }
      : { key: 'metal', group: 'metal', label: 'Metal', detail: 'not chosen yet', amount: 0, pending: true },
  );

  // Design premium
  lines.push(
    design
      ? {
          key: 'design',
          group: 'design',
          label: `Design premium · ${design.name}`,
          detail: design.premium ? 'one-off' : 'none',
          amount: design.premium || 0,
        }
      : { key: 'design', group: 'design', label: 'Design premium', detail: 'not chosen yet', amount: 0, pending: true },
  );

  const total = lines.reduce((sum, l) => sum + l.amount, 0);

  return {
    currency: catalog.currency || 'USD',
    count,
    frontCount: front.length,
    backCount: back.length,
    lines,
    total,
    isFrom: !metal || !design,
    isComplete: count > 0 && Boolean(metal) && Boolean(design),
  };
}
