// Tooth outlines traced on the model scan photo (public/smile/model-scan.webp).
// Each entry is the tooth's box in photo pixels: [left, top, right, bottom].
// Numbers are Universal tooth numbers (stored on orders, never shown to customers).
// The customer's right side is on the left of the photo.
//
// To use a different photo: replace the image, update PHOTO_SIZE, and re-trace
// these boxes so each one sits around the visible part of that tooth.

export const PHOTO_SRC = '/smile/model-scan.webp';
export const PHOTO_SIZE = { w: 1255, h: 695 };

// Top row: the gum is at the top of the box, the biting edge at the bottom.
const UPPER = {
  3: [72, 125, 110, 270],
  4: [105, 160, 162, 300],
  5: [158, 148, 242, 320],
  6: [235, 142, 358, 330],
  7: [352, 158, 492, 338],
  8: [490, 150, 655, 347],
  9: [655, 138, 818, 345],
  10: [815, 128, 948, 330],
  11: [942, 130, 1055, 325],
  12: [1050, 150, 1120, 305],
  13: [1118, 145, 1172, 295],
  14: [1168, 130, 1220, 270],
};

// Bottom row: the biting edge is at the top of the box, the gum at the bottom.
const LOWER = {
  30: [120, 290, 205, 440],
  29: [195, 310, 280, 480],
  28: [270, 320, 365, 510],
  27: [355, 335, 477, 565],
  26: [475, 340, 580, 525],
  25: [578, 345, 680, 530],
  24: [680, 345, 788, 530],
  23: [788, 335, 905, 515],
  22: [902, 310, 1000, 500],
  21: [998, 305, 1070, 480],
  20: [1068, 290, 1140, 460],
  19: [1138, 270, 1210, 430],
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
