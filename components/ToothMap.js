'use client';

// Tooth map in the style of a dental design scan: a stone-coloured top model,
// a grey bottom model and shaded teeth. Picked teeth are Diamond Smiles gold,
// or the chosen metal once one is picked. It is drawn, not a photo or a real scan,
// so every tooth is an exact tap target at any screen size.

import { useId } from 'react';
import {
  ALL_TEETH,
  LOWER_TEETH,
  UPPER_TEETH,
  VIEW_WIDTH,
  biteY,
  lowerGumY,
  upperGumY,
} from '@/lib/teeth';
import { isPlainCapTooth } from '@/lib/pricing';

// Colours taken from typical design-scan views.
const UPPER_MODEL = { light: '#EAD7AE', mid: '#DCC392', dark: '#B99D6C' }; // stone
const LOWER_MODEL = { light: '#E2E1EA', mid: '#C9C8D6', dark: '#9F9EB2' }; // grey
const BRAND_GOLD = '#D4AF37'; // picked teeth before a metal is chosen (same as the 3D model)

function mix(hex, target, amount) {
  const h = hex.replace('#', '');
  const t = target.replace('#', '');
  const c = [0, 2, 4].map((i) => {
    const a = parseInt(h.slice(i, i + 2), 16);
    const b = parseInt(t.slice(i, i + 2), 16);
    return Math.round(a + (b - a) * amount).toString(16).padStart(2, '0');
  });
  return `#${c.join('')}`;
}

// Smooth curve through points (Catmull-Rom spline as Bezier curves).
function smoothPath(points, close = false) {
  if (points.length < 2) return '';
  const pts = points;
  const n = pts.length;
  const get = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i += 1) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return close ? `${d} Z` : d;
}

// Small repeatable wobble so model edges look like a scan, not a ruler line.
function wobble(i, amount) {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 2 * amount;
}

// Crown shape: narrower at the gum, full width at the biting edge.
function toothPath(t) {
  const inset = 1.1;
  const left = t.x + inset;
  const right = t.x + t.w - inset;
  const neck = (t.w - inset * 2) * 0.12;
  const r = Math.min(t.w * 0.3, 9);
  const { y, h } = t;
  if (t.arch === 'upper') {
    const top = y;
    const bottom = y + h;
    const bulge = top + h * 0.5;
    return [
      `M ${left + neck} ${top}`,
      `L ${right - neck} ${top}`,
      `Q ${right} ${top + h * 0.12} ${right} ${bulge}`,
      `L ${right} ${bottom - r}`,
      `Q ${right} ${bottom} ${right - r} ${bottom}`,
      `L ${left + r} ${bottom}`,
      `Q ${left} ${bottom} ${left} ${bottom - r}`,
      `L ${left} ${bulge}`,
      `Q ${left} ${top + h * 0.12} ${left + neck} ${top}`,
      'Z',
    ].join(' ');
  }
  const top = y;
  const bottom = y + h;
  const bulge = bottom - h * 0.5;
  return [
    `M ${left + r} ${top}`,
    `L ${right - r} ${top}`,
    `Q ${right} ${top} ${right} ${top + r}`,
    `L ${right} ${bulge}`,
    `Q ${right} ${bottom - h * 0.12} ${right - neck} ${bottom}`,
    `L ${left + neck} ${bottom}`,
    `Q ${left} ${bottom - h * 0.12} ${left} ${bulge}`,
    `L ${left} ${top + r}`,
    `Q ${left} ${top} ${left + r} ${top}`,
    'Z',
  ].join(' ');
}

function sparkle(cx, cy, r) {
  return `M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z`;
}

// ----- Fixed geometry, worked out once -----

const firstX = Math.min(...ALL_TEETH.map((t) => t.x));
const lastX = Math.max(...ALL_TEETH.map((t) => t.x + t.w));
const minY = Math.min(...UPPER_TEETH.map((t) => t.y)) - 46;
const maxY = Math.max(...LOWER_TEETH.map((t) => t.y + t.h)) + 46;

function modelPath(arch) {
  const pts = [];
  const step = 10;
  const from = firstX - 8;
  const to = lastX + 8;
  if (arch === 'upper') {
    // Ragged top edge of the stone model, then back along the hidden bite line.
    let i = 0;
    for (let x = from; x <= to; x += step, i += 1) {
      pts.push([x, upperGumY(x) - 30 + wobble(i, 5)]);
    }
    for (let x = to; x >= from; x -= step * 2) pts.push([x, biteY(x) - 18]);
  } else {
    for (let x = from; x <= to; x += step * 2) pts.push([x, biteY(x) + 18]);
    let i = 40;
    for (let x = to; x >= from; x -= step, i += 1) {
      pts.push([x, lowerGumY(x) + 30 + wobble(i, 5)]);
    }
  }
  return smoothPath(pts, true);
}

const UPPER_MODEL_PATH = modelPath('upper');
const LOWER_MODEL_PATH = modelPath('lower');

// Scalloped gum margin wrapping the neck of each tooth: high over the middle
// of a tooth, dipping between teeth, as on a scan. Returns the margin line and
// a filled shape (margin up to inside the model) drawn over the tooth necks.
function gumMargin(teeth, arch) {
  const dir = arch === 'upper' ? 1 : -1; // +1 = towards the biting edge
  const edge = (t) => (arch === 'upper' ? t.y : t.y + t.h);
  const gumY = arch === 'upper' ? upperGumY : lowerGumY;
  const pts = [];
  teeth.forEach((t, i) => {
    const prev = teeth[i - 1];
    const boundaryY = prev ? (edge(prev) + edge(t)) / 2 : edge(t);
    pts.push([i === 0 ? t.x - 4 : t.x, boundaryY + dir * (i === 0 ? 2 : 7)]);
    pts.push([t.cx, edge(t) - dir * 3]);
  });
  const last = teeth.at(-1);
  pts.push([last.x + last.w + 4, edge(last) + dir * 2]);
  const line = smoothPath(pts);
  const back = [];
  for (let x = last.x + last.w + 4; x >= teeth[0].x - 4; x -= 12) back.push(`L ${x.toFixed(1)} ${(gumY(x) - dir * 16).toFixed(1)}`);
  back.push(`L ${(teeth[0].x - 4).toFixed(1)} ${(gumY(teeth[0].x - 4) - dir * 16).toFixed(1)}`);
  return { line, fill: `${line} ${back.join(' ')} Z` };
}

const UPPER_GUM = gumMargin(UPPER_TEETH, 'upper');
const LOWER_GUM = gumMargin(LOWER_TEETH, 'lower');
const MID_Y = biteY(VIEW_WIDTH / 2);

export default function ToothMap({ selected = [], onToggle, metal = null, compact = false, label }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const selectedSet = new Set(selected);
  const readOnly = typeof onToggle !== 'function';
  const pick = metal?.swatch || BRAND_GOLD;
  const id = (name) => `${name}-${uid}`;

  const handleKey = (e, number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle(number);
    }
  };

  const shade = (key, c) => (
    <radialGradient id={id(key)} cx="0.42" cy="0.4" r="0.75">
      <stop offset="0" stopColor={c.light} />
      <stop offset="0.6" stopColor={c.mid} />
      <stop offset="1" stopColor={c.dark} />
    </radialGradient>
  );

  return (
    <figure className={`toothmap${compact ? ' toothmap--compact' : ''}${readOnly ? ' toothmap--readonly' : ''}`}>
      <svg
        viewBox={`0 ${minY} ${VIEW_WIDTH} ${maxY - minY}`}
        role="group"
        aria-label={label || 'Model of a smile. Tap any teeth to select them.'}
      >
        <defs>
          <filter id={id('rough')} x="-5%" y="-20%" width="110%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={id('lift')} x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="1.6" stdDeviation="1.3" floodColor="#000" floodOpacity="0.55" />
          </filter>
          <filter id={id('soft')} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.8" />
          </filter>
          {/* fixed-position gradients so the model and its gum edge match exactly */}
          <linearGradient id={id('upperModel')} gradientUnits="userSpaceOnUse" x1="0" y1={minY} x2="0" y2={MID_Y}>
            <stop offset="0" stopColor={UPPER_MODEL.dark} />
            <stop offset="0.45" stopColor={UPPER_MODEL.mid} />
            <stop offset="1" stopColor={UPPER_MODEL.light} />
          </linearGradient>
          <linearGradient id={id('lowerModel')} gradientUnits="userSpaceOnUse" x1="0" y1={MID_Y} x2="0" y2={maxY}>
            <stop offset="0" stopColor={LOWER_MODEL.light} />
            <stop offset="0.55" stopColor={LOWER_MODEL.mid} />
            <stop offset="1" stopColor={LOWER_MODEL.dark} />
          </linearGradient>
          {shade('upperTooth', UPPER_MODEL)}
          {shade('lowerTooth', LOWER_MODEL)}
          {shade('picked', {
            light: mix(pick, '#FFFFFF', 0.5),
            mid: pick,
            dark: mix(pick, '#000000', 0.38),
          })}
        </defs>

        {/* stone (top) and grey (bottom) models behind the teeth */}
        <path d={UPPER_MODEL_PATH} fill={`url(#${id('upperModel')})`} filter={`url(#${id('rough')})`} />
        <path d={LOWER_MODEL_PATH} fill={`url(#${id('lowerModel')})`} filter={`url(#${id('rough')})`} />

        <g filter={`url(#${id('lift')})`}>
          {ALL_TEETH.map((t) => {
            const isSelected = selectedSet.has(t.number);
            const cap = isPlainCapTooth(t.number);
            const model = t.arch === 'upper' ? UPPER_MODEL : LOWER_MODEL;
            const fill = isSelected
              ? `url(#${id('picked')})`
              : `url(#${id(t.arch === 'upper' ? 'upperTooth' : 'lowerTooth')})`;
            const stroke = isSelected ? mix(pick, '#000000', 0.45) : mix(model.dark, '#000000', 0.15);
            const glossY = t.arch === 'upper' ? t.y + t.h * 0.46 : t.y + t.h * 0.42;
            const className = `tooth${isSelected ? ' is-selected' : ''}${cap ? ' is-cap' : ''}`;
            const shape = (
              <>
                <path d={toothPath(t)} fill={fill} stroke={stroke} strokeWidth="0.9" className="tooth__shape" />
                {/* soft gloss like a lit 3D surface */}
                <ellipse
                  cx={t.x + t.w * 0.42}
                  cy={glossY}
                  rx={t.w * 0.14}
                  ry={t.h * 0.24}
                  fill="#FFFFFF"
                  opacity={isSelected ? 0.55 : 0.35}
                  filter={`url(#${id('soft')})`}
                  pointerEvents="none"
                />
                {isSelected && !cap && (
                  <path
                    d={sparkle(t.cx + t.w * 0.12, t.arch === 'upper' ? t.y + t.h * 0.7 : t.y + t.h * 0.32, Math.min(4.5, t.w / 5.5))}
                    fill="#FFFFFF"
                    opacity="0.9"
                    pointerEvents="none"
                  />
                )}
              </>
            );
            if (readOnly) return <g key={t.number} className={className}>{shape}</g>;
            return (
              <g
                key={t.number}
                className={className}
                role="checkbox"
                aria-checked={isSelected}
                aria-label={`${t.friendly}${cap ? ' (plain metal cap)' : ''}`}
                tabIndex={0}
                onClick={() => onToggle(t.number)}
                onKeyDown={(e) => handleKey(e, t.number)}
              >
                {shape}
              </g>
            );
          })}
        </g>

        {/* gum edge wrapping the necks of the teeth, part of each model */}
        <g pointerEvents="none">
          <path d={UPPER_GUM.fill} fill={`url(#${id('upperModel')})`} />
          <path d={UPPER_GUM.line} fill="none" stroke={UPPER_MODEL.dark} strokeOpacity="0.45" strokeWidth="0.9" />
          <path d={LOWER_GUM.fill} fill={`url(#${id('lowerModel')})`} />
          <path d={LOWER_GUM.line} fill="none" stroke={LOWER_MODEL.dark} strokeOpacity="0.45" strokeWidth="0.9" />
        </g>
      </svg>
      {!compact && (
        <figcaption className="toothmap__sides" aria-hidden="true">
          <span>Your right</span>
          <span>Your left</span>
        </figcaption>
      )}
    </figure>
  );
}
