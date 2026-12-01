// Tooth outlines traced on the clinic's model photo (public/smile/model-front.webp).
// Each entry is the tooth's box in photo pixels: [left, top, right, bottom].
// Numbers are Universal tooth numbers (stored on orders, never shown to customers).
// The customer's right side is on the left of the photo.
//
// To use a different photo: replace the image, update PHOTO_SIZE, and re-trace
// these boxes so each one sits around the visible part of that tooth.

export const PHOTO_SRC = '/smile/model-front.webp';
export const PHOTO_SIZE = { w: 1265, h: 625 };

// Top row: the gum is at the top of the box, the biting edge at the bottom.
const UPPER = {
  3: [24, 132, 90, 272],
  4: [90, 165, 144, 312],
  5: [139, 153, 230, 327],
  6: [221, 146, 344, 351],
  7: [341, 162, 482, 351],
  8: [478, 154, 657, 364],
  9: [658, 140, 829, 363],
  10: [824, 136, 960, 347],
  11: [947, 130, 1061, 338],
  12: [1058, 154, 1121, 318],
  13: [1116, 167, 1168, 298],
  14: [1159, 110, 1228, 258],
};

// Bottom row: the biting edge is at the top of the box, the gum at the bottom.
const LOWER = {
  30: [100, 308, 173, 405],
  29: [169, 320, 254, 438],
  28: [249, 335, 348, 480],
  27: [342, 340, 468, 532],
  26: [467, 347, 574, 502],
  25: [573, 356, 678, 508],
  24: [677, 360, 788, 512],
  23: [788, 356, 898, 504],
  22: [892, 324, 1004, 502],
  21: [999, 310, 1078, 445],
  20: [1072, 298, 1132, 412],
  19: [1126, 286, 1184, 380],
};

const KIND = {
  3: 'molar', 4: 'premolar', 5: 'premolar', 6: 'canine', 7: 'lateral', 8: 'central',
  9: 'central', 10: 'lateral', 11: 'canine', 12: 'premolar', 13: 'premolar', 14: 'molar',
  30: 'molar', 29: 'premolar', 28: 'premolar', 27: 'canine', 26: 'lateral', 25: 'central',
  24: 'central', 23: 'lateral', 22: 'canine', 21: 'premolar', 20: 'premolar', 19: 'molar',
};

const f = (n) => n.toFixed(1);

// Crown outline inside a box: rounded gum end, rounded (or pointed, for canines) biting edge.
function crownPath([x0, y0, x1, y1], arch, kind) {
  const w = x1 - x0;
  const h = y1 - y0;
  const cx = (x0 + x1) / 2;
  const roundness = { central: 0.2, lateral: 0.3, canine: 0.3, premolar: 0.36, molar: 0.3 }[kind];
  const r = Math.min(w * (arch === 'lower' && (kind === 'central' || kind === 'lateral') ? 0.16 : roundness), h * 0.3);
  const gumDrop = h * 0.2; // how far the gum covers the corners
  if (arch === 'upper') {
    const top = [
      `M ${f(x0)} ${f(y0 + gumDrop)}`,
      `C ${f(x0)} ${f(y0 + h * 0.02)} ${f(x1)} ${f(y0 + h * 0.02)} ${f(x1)} ${f(y0 + gumDrop)}`,
    ];
    const bottom =
      kind === 'canine'
        ? [
            `L ${f(x1)} ${f(y1 - h * 0.24)}`,
            `Q ${f(x1 - w * 0.14)} ${f(y1 - h * 0.04)} ${f(cx)} ${f(y1)}`,
            `Q ${f(x0 + w * 0.14)} ${f(y1 - h * 0.04)} ${f(x0)} ${f(y1 - h * 0.24)}`,
          ]
        : [
            `L ${f(x1)} ${f(y1 - r)}`,
            `Q ${f(x1)} ${f(y1)} ${f(x1 - r)} ${f(y1)}`,
            `L ${f(x0 + r)} ${f(y1)}`,
            `Q ${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - r)}`,
          ];
    return [...top, ...bottom, 'Z'].join(' ');
  }
  const top =
    kind === 'canine'
      ? [
          `M ${f(x0)} ${f(y0 + h * 0.22)}`,
          `Q ${f(x0 + w * 0.14)} ${f(y0 + h * 0.03)} ${f(cx)} ${f(y0)}`,
          `Q ${f(x1 - w * 0.14)} ${f(y0 + h * 0.03)} ${f(x1)} ${f(y0 + h * 0.22)}`,
        ]
      : [
          `M ${f(x0)} ${f(y0 + r)}`,
          `Q ${f(x0)} ${f(y0)} ${f(x0 + r)} ${f(y0)}`,
          `L ${f(x1 - r)} ${f(y0)}`,
          `Q ${f(x1)} ${f(y0)} ${f(x1)} ${f(y0 + r)}`,
        ];
  const bottom = [
    `L ${f(x1)} ${f(y1 - gumDrop)}`,
    `C ${f(x1)} ${f(y1 - h * 0.02)} ${f(x0)} ${f(y1 - h * 0.02)} ${f(x0)} ${f(y1 - gumDrop)}`,
  ];
  return [...top, ...bottom, 'Z'].join(' ');
}

function build(map, arch) {
  return Object.entries(map).map(([n, box]) => {
    const number = Number(n);
    return { number, arch, kind: KIND[number], box, d: crownPath(box, arch, KIND[number]) };
  });
}

export const PHOTO_UPPER = build(UPPER, 'upper');
export const PHOTO_LOWER = build(LOWER, 'lower');
