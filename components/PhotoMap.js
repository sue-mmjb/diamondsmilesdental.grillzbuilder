'use client';

// Tooth picker on the clinic's model photo. Customers tap teeth directly on the
// photo. Picked teeth are shown in metal by re-colouring the photo's own light and
// shade into the metal's colour range (bright spots become bright metal, shadows
// become deep metal). It is the real photo, recoloured, not a generated image.

import { useId } from 'react';
import { PHOTO_LOWER, PHOTO_SIZE, PHOTO_SRC, PHOTO_UPPER } from '@/lib/photoTeeth';
import { TOOTH_BY_NUMBER } from '@/lib/teeth';
import { isPlainCapTooth } from '@/lib/pricing';

const BRAND_GOLD = '#D4AF37';

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}
const mixRgb = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Colour range for a metal, from deep shadow to bright highlight, sampled at
// 0, 0.1 ... 1 of the photo's brightness. The teeth in the photo are bright, so
// most of the range is spent on the upper half to keep the metal's contrast.
function metalRamp(swatch) {
  const base = hexToRgb(swatch);
  // Warm metals (yellow and rose gold) fall off into warm brown, not olive;
  // white metals fall off into a cool grey.
  const warm = base[0] - base[2] > 0.15;
  const shadow = warm ? [0.17, 0.08, 0.02] : [0.1, 0.1, 0.12];
  const shine = warm ? [1, 0.97, 0.86] : [1, 1, 1];
  // Calibrated to the photo: its teeth sit between about 55% and 78% brightness
  // (middle ~65%), so the metal's full range is packed into that band.
  // White metals (white gold, silver) have no colour of their own, so the same
  // range would make them look like plain white teeth with black sides. They get
  // cool metallic greys in the middle, bright white highlights and soft shadows.
  const steel = [0.2, 0.21, 0.24];
  const stops = !warm ? [
    [0.0, mixRgb(base, steel, 0.8)],
    [0.42, mixRgb(base, steel, 0.68)],
    [0.52, mixRgb(base, steel, 0.5)],
    [0.6, mixRgb(base, steel, 0.32)],
    [0.66, mixRgb(base, steel, 0.16)],
    [0.71, base],
    [0.76, mixRgb(base, shine, 0.6)],
    [0.8, shine],
    [1.0, shine],
  ] : [
    [0.0, mixRgb(base, shadow, 0.95)],
    [0.42, mixRgb(base, shadow, 0.88)],
    [0.52, mixRgb(base, shadow, 0.6)],
    [0.59, mixRgb(base, shadow, 0.28)],
    [0.645, base],
    [0.7, mixRgb(base, shine, 0.35)],
    [0.75, mixRgb(base, shine, 0.7)],
    [0.8, shine],
    [1.0, shine],
  ];
  const sample = (x) => {
    for (let i = 1; i < stops.length; i += 1) {
      if (x <= stops[i][0]) {
        const [x0, c0] = stops[i - 1];
        const [x1, c1] = stops[i];
        return mixRgb(c0, c1, (x - x0) / (x1 - x0));
      }
    }
    return stops.at(-1)[1];
  };
  const samples = Array.from({ length: 21 }, (_, i) => sample(i / 20));
  return [0, 1, 2].map((ch) => samples.map((c) => c[ch].toFixed(3)).join(' '));
}

export default function PhotoMap({ selected = [], onToggle, metal = null, compact = false, label }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name) => `${name}-${uid}`;
  const selectedSet = new Set(selected);
  const readOnly = typeof onToggle !== 'function';
  const [rampR, rampG, rampB] = metalRamp(metal?.swatch || BRAND_GOLD);
  const { w, h } = PHOTO_SIZE;

  const handleKey = (e, number) => {
    if (e.key === 'Enter' || e.key === 'Space' || e.key === ' ') {
      e.preventDefault();
      onToggle(number);
    }
  };

  const pickedUpper = PHOTO_UPPER.filter((t) => selectedSet.has(t.number));
  const pickedLower = PHOTO_LOWER.filter((t) => selectedSet.has(t.number));

  const hitArea = (t) => {
    const tooth = TOOTH_BY_NUMBER[t.number];
    const isSelected = selectedSet.has(t.number);
    const cap = isPlainCapTooth(t.number);
    return (
      <path
        key={t.number}
        d={t.d}
        className={`photo-tooth${isSelected ? ' is-selected' : ''}`}
        role="checkbox"
        aria-checked={isSelected}
        aria-label={`${tooth.friendly}${cap ? ' (plain metal cap)' : ''}`}
        tabIndex={0}
        onClick={() => onToggle(t.number)}
        onKeyDown={(e) => handleKey(e, t.number)}
      />
    );
  };

  return (
    <figure className={`photomap${compact ? ' photomap--compact' : ''}${readOnly ? ' photomap--readonly' : ''}`}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="group"
        aria-label={label || 'Photo of a smile. Tap the teeth you want covered.'}
      >
        <defs>
          {/* photo brightness -> metal colour range */}
          <filter id={id('metal')} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            <feColorMatrix
              type="matrix"
              values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0"
            />
            <feComponentTransfer>
              <feFuncR type="table" tableValues={rampR} />
              <feFuncG type="table" tableValues={rampG} />
              <feFuncB type="table" tableValues={rampB} />
            </feComponentTransfer>
          </filter>
          <filter id={id('soft')} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
          {/* where the metal shows: picked top teeth */}
          <mask id={id('upperPicked')} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
            <g filter={`url(#${id('soft')})`}>
              {pickedUpper.map((t) => (
                <path key={t.number} d={t.d} fill="#fff" />
              ))}
            </g>
          </mask>
          {/* picked bottom teeth, minus the top teeth that overlap them */}
          <mask id={id('lowerPicked')} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
            <g filter={`url(#${id('soft')})`}>
              {pickedLower.map((t) => (
                <path key={t.number} d={t.d} fill="#fff" />
              ))}
              {PHOTO_UPPER.map((t) => (
                <path key={t.number} d={t.d} fill="#000" />
              ))}
            </g>
          </mask>
        </defs>

        <image href={PHOTO_SRC} width={w} height={h} preserveAspectRatio="none" />
        {pickedLower.length > 0 && (
          <image
            href={PHOTO_SRC}
            width={w}
            height={h}
            preserveAspectRatio="none"
            filter={`url(#${id('metal')})`}
            mask={`url(#${id('lowerPicked')})`}
          />
        )}
        {pickedUpper.length > 0 && (
          <image
            href={PHOTO_SRC}
            width={w}
            height={h}
            preserveAspectRatio="none"
            filter={`url(#${id('metal')})`}
            mask={`url(#${id('upperPicked')})`}
          />
        )}

        {/* invisible tap areas: bottom row first, top row over it */}
        {!readOnly && <g>{PHOTO_LOWER.map(hitArea)}</g>}
        {!readOnly && <g>{PHOTO_UPPER.map(hitArea)}</g>}
      </svg>
    </figure>
  );
}
