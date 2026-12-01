// Tooth map definitions and drawing geometry.
//
// Orders store teeth by their Universal tooth number (1-32), which is what
// the clinic uses. Customers never see these numbers: the screens only
// show the drawing and plain words like "Top row: 6 teeth".
//
// The drawing shows 12 teeth per row: front teeth, side teeth and the
// first molar at each end. The customer's right side appears on the left
// of the drawing, as if looking at them.

export const VIEW_WIDTH = 360;
const CENTER = VIEW_WIDTH / 2;
const UPPER_BITE = 150; // y of the upper edge of the bite at the middle
const LOWER_BITE = 156;
const SMILE_CURVE = 0.0011; // how much the bite curves up towards the back
const UPPER_GUM = 78; // y of the top gum line at the middle
const UPPER_GUM_CURVE = 0.0003;
const LOWER_GUM = 212; // y of the bottom gum line at the middle
const LOWER_GUM_CURVE = 0.0013;

// From the middle outwards. w = width in drawing units.
const UPPER_SPEC = [
  { kind: 'central', w: 34 },
  { kind: 'lateral', w: 27 },
  { kind: 'canine', w: 27 },
  { kind: 'premolar', w: 25, order: 'first' },
  { kind: 'premolar', w: 24, order: 'second' },
  { kind: 'molar', w: 25, order: 'first' },
];
const LOWER_SPEC = [
  { kind: 'central', w: 24 },
  { kind: 'lateral', w: 25 },
  { kind: 'canine', w: 27 },
  { kind: 'premolar', w: 27, order: 'first' },
  { kind: 'premolar', w: 28, order: 'second' },
  { kind: 'molar', w: 31, order: 'first' },
];

// Universal numbers, from the middle outwards.
const NUMBERS = {
  upper: { right: [8, 7, 6, 5, 4, 3], left: [9, 10, 11, 12, 13, 14] },
  lower: { right: [25, 26, 27, 28, 29, 30], left: [24, 23, 22, 21, 20, 19] },
};

const KIND_NAMES = {
  central: 'central incisor',
  lateral: 'lateral incisor',
  canine: 'canine',
  premolar: 'premolar',
  molar: 'molar',
};

// Friendly words for screen readers (never numbers).
const FRIENDLY_POSITION = ['middle front', 'front', 'corner', 'side', 'side', 'back'];

function makeTooth(arch, side, spec, index, x) {
  const number = NUMBERS[arch][side][index];
  const cx = x + spec.w / 2;
  const dx = Math.abs(cx - CENTER);
  const lift = SMILE_CURVE * dx * dx;
  let top;
  let bottom;
  if (arch === 'upper') {
    bottom = UPPER_BITE - lift;
    top = UPPER_GUM + UPPER_GUM_CURVE * dx * dx;
  } else {
    top = LOWER_BITE - lift;
    bottom = LOWER_GUM - LOWER_GUM_CURVE * dx * dx;
  }
  const archWord = arch === 'upper' ? 'Upper' : 'Lower';
  const kindName = spec.order && spec.kind !== 'canine'
    ? `${spec.order} ${KIND_NAMES[spec.kind]}`
    : KIND_NAMES[spec.kind];
  return {
    number,
    arch,
    side,
    pos: index, // 0 = middle front tooth, 5 = back tooth
    kind: spec.kind,
    // Clinical name, stored on orders for the clinic.
    name: `${archWord} ${side} ${kindName}`,
    // Plain words for screen readers.
    friendly: `${arch === 'upper' ? 'Top' : 'Bottom'} ${FRIENDLY_POSITION[index]} tooth, your ${side}`,
    x,
    y: top,
    w: spec.w,
    h: bottom - top,
    cx,
  };
}

function buildArch(arch, spec) {
  const teeth = [];
  // Customer's right side is drawn on the left.
  let x = CENTER;
  spec.forEach((s, i) => {
    x -= s.w;
    teeth.push(makeTooth(arch, 'right', s, i, x));
  });
  x = CENTER;
  spec.forEach((s, i) => {
    teeth.push(makeTooth(arch, 'left', s, i, x));
    x += s.w;
  });
  return teeth.sort((a, b) => a.x - b.x);
}

// Middle of the bite (between top and bottom rows) at a given x.
export function biteY(x) {
  const dx = x - CENTER;
  return (UPPER_BITE + LOWER_BITE) / 2 - SMILE_CURVE * dx * dx;
}

// Gum lines (where the teeth meet the gums) at a given x.
export function upperGumY(x) {
  const dx = x - CENTER;
  return UPPER_GUM + UPPER_GUM_CURVE * dx * dx;
}

export function lowerGumY(x) {
  const dx = x - CENTER;
  return LOWER_GUM - LOWER_GUM_CURVE * dx * dx;
}

export const UPPER_TEETH = buildArch('upper', UPPER_SPEC);
export const LOWER_TEETH = buildArch('lower', LOWER_SPEC);
export const ALL_TEETH = [...UPPER_TEETH, ...LOWER_TEETH];
export const TOOTH_BY_NUMBER = Object.fromEntries(ALL_TEETH.map((t) => [t.number, t]));

export const PRESETS = [
  { id: 'top6', label: 'Top 6', arch: 'upper', numbers: [6, 7, 8, 9, 10, 11] },
  { id: 'top8', label: 'Top 8', arch: 'upper', numbers: [5, 6, 7, 8, 9, 10, 11, 12] },
  { id: 'bottom6', label: 'Bottom 6', arch: 'lower', numbers: [22, 23, 24, 25, 26, 27] },
  { id: 'bottom8', label: 'Bottom 8', arch: 'lower', numbers: [21, 22, 23, 24, 25, 26, 27, 28] },
];

export function cleanTeeth(numbers) {
  if (!Array.isArray(numbers)) return [];
  const valid = new Set();
  for (const n of numbers) {
    const num = Number(n);
    if (Number.isInteger(num) && TOOTH_BY_NUMBER[num]) valid.add(num);
  }
  return [...valid].sort((a, b) => a - b);
}

export function countByArch(numbers) {
  let upper = 0;
  let lower = 0;
  for (const n of numbers) {
    const t = TOOTH_BY_NUMBER[n];
    if (!t) continue;
    if (t.arch === 'upper') upper += 1;
    else lower += 1;
  }
  return { upper, lower };
}

export function describeTeeth(numbers) {
  const { upper, lower } = countByArch(numbers);
  return `${upper} top · ${lower} bottom`;
}
