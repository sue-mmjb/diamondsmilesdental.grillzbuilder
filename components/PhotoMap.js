'use client';

// Tooth picker on the clinic's model scan photo. Customers tap teeth directly on
// the photo. Picked teeth are shown in metal by re-colouring the photo's own light
// and shade into the metal's colour range (bright spots become bright metal,
// shadows become deep metal). It is the real photo, recoloured, not a generated
// image.
//
// It moves like the 3D model: drag to turn it (it tilts and stays where it is
// left), Both / Top / Bottom glide to each row, and the close-up view zooms in on
// the picked teeth (or the one tooth being set). A photo has no sides, so turning
// tilts the picture rather than showing the back teeth.

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { PHOTO_LOWER, PHOTO_SIZE, PHOTO_SRC, PHOTO_UPPER } from '@/lib/photoTeeth';
import { TOOTH_BY_NUMBER } from '@/lib/teeth';
import { isPlainCapTooth } from '@/lib/pricing';

const BRAND_GOLD = '#D4AF37';
const ALL_PHOTO_TEETH = [...PHOTO_UPPER, ...PHOTO_LOWER];
const BOX_BY_NUMBER = Object.fromEntries(ALL_PHOTO_TEETH.map((t) => [t.number, t.box]));
const TOP_ROW = [5, 6, 7, 8, 9, 10, 11, 12];
const BOTTOM_ROW = [28, 27, 26, 25, 24, 23, 22, 21];
const BITE_Y = 340; // where the top and bottom rows meet in the photo (photo pixels)
const MAX_TURN = 28; // degrees left/right
const MAX_TILT = 12; // degrees up/down

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}
const mixRgb = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeOut = (t) => 1 - (1 - t) ** 3;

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
  const stops = !warm
    ? [
        [0.0, mixRgb(base, steel, 0.8)],
        [0.42, mixRgb(base, steel, 0.68)],
        [0.52, mixRgb(base, steel, 0.5)],
        [0.6, mixRgb(base, steel, 0.32)],
        [0.66, mixRgb(base, steel, 0.16)],
        [0.71, base],
        [0.76, mixRgb(base, shine, 0.6)],
        [0.8, shine],
        [1.0, shine],
      ]
    : [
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

// The part of the photo to show, as an SVG viewBox [x, y, w, h] shaped like the
// stage (aspect = stage width / height), around some teeth (or the whole photo).
function regionFor(numbers, aspect, pad, minShare, centreRow = false) {
  const { w: W, h: H } = PHOTO_SIZE;
  const boxes = numbers.map((n) => BOX_BY_NUMBER[n]).filter(Boolean);
  if (!boxes.length) {
    // Whole photo, fitted inside the stage.
    const w = Math.max(W, H * aspect);
    const h = w / aspect;
    return [(W - w) / 2, (H - h) / 2, w, h];
  }
  let x0 = Math.min(...boxes.map((b) => b[0]));
  let y0 = Math.min(...boxes.map((b) => b[1]));
  let x1 = Math.max(...boxes.map((b) => b[2]));
  let y1 = Math.max(...boxes.map((b) => b[3]));
  const bw = x1 - x0;
  const bh = y1 - y0;
  x0 -= bw * pad;
  x1 += bw * pad;
  y0 -= bh * pad;
  y1 += bh * pad;
  let w = Math.max(x1 - x0, (y1 - y0) * aspect, W * minShare);
  const full = Math.max(W, H * aspect);
  w = Math.min(w, full);
  const h = w / aspect;
  const cx = clamp((x0 + x1) / 2, w / 2, W - w / 2);
  const cy = centreRow ? (y0 + y1) / 2 : clamp((y0 + y1) / 2, Math.min(h / 2, H / 2), Math.max(H - h / 2, H / 2));
  return [cx - w / 2, cy - h / 2, w, h];
}

export default function PhotoMap({
  selected = [],
  onToggle,
  metal = null,
  compact = false,
  label,
  view = 'both',
  focus = null,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name) => `${name}-${uid}`;
  const selectedSet = new Set(selected);
  const readOnly = typeof onToggle !== 'function';
  const [rampR, rampG, rampB] = metalRamp(metal?.swatch || BRAND_GOLD);
  const { w, h } = PHOTO_SIZE;

  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const [aspect, setAspect] = useState(w / h);
  const [viewBox, setViewBox] = useState([0, 0, w, h]);
  const viewBoxRef = useRef(viewBox);
  const turn = useRef({ rx: 0, ry: 0 });
  const glide = useRef(0);
  const dragged = useRef(false);

  // Match the stage's shape so zoomed views fill it.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setAspect(r.width / r.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const sheenRef = useRef(null);
  const sheenGradRef = useRef(null);
  const shadeRef = useRef(null);
  const shadeGradRef = useRef(null);
  const applyTurn = useCallback(() => {
    const { rx, ry } = turn.current;
    if (svgRef.current) svgRef.current.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    // As it turns, a band of light slides across and the far side falls into shade.
    const amount = Math.min(1, Math.abs(ry) / MAX_TURN);
    const cx = w / 2 - (ry / MAX_TURN) * w * 0.55;
    if (sheenGradRef.current) {
      sheenGradRef.current.setAttribute('x1', (cx - w * 0.28).toFixed(0));
      sheenGradRef.current.setAttribute('x2', (cx + w * 0.28).toFixed(0));
    }
    if (sheenRef.current) sheenRef.current.setAttribute('opacity', (0.06 + amount * 0.22).toFixed(3));
    if (shadeGradRef.current) {
      const farLeft = ry > 0; // turning right moves the left side away
      shadeGradRef.current.setAttribute('x1', farLeft ? '0' : String(w));
      shadeGradRef.current.setAttribute('x2', farLeft ? String(w * 0.6) : String(w * 0.4));
    }
    if (shadeRef.current) shadeRef.current.setAttribute('opacity', (amount * 0.6).toFixed(3));
  }, [w]);

  // Where the camera should be: the whole photo, one row, or a close-up.
  const pickedKey = selected.join(',');
  const focusKey = focus ? focus.join(',') : '';
  useEffect(() => {
    const picked = pickedKey ? pickedKey.split(',').map(Number) : [];
    const wanted = focusKey ? focusKey.split(',').map(Number).filter((n) => picked.includes(n)) : [];
    let target;
    if (view === 'top') target = regionFor(TOP_ROW, aspect, 0.04, 0, true);
    else if (view === 'bottom') target = regionFor(BOTTOM_ROW, aspect, 0.04, 0, true);
    else if (view === 'focus') {
      const teeth = wanted.length ? wanted : picked;
      target = regionFor(teeth, aspect, teeth.length === 1 ? 0.9 : 0.25, 0.28);
    } else target = regionFor([], aspect, 0, 0);

    const from = viewBoxRef.current;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cancelAnimationFrame(glide.current);
    if (reduce) {
      viewBoxRef.current = target;
      setViewBox(target);
      return undefined;
    }
    const start = performance.now();
    const step = (now) => {
      const t = easeOut(clamp((now - start) / 750, 0, 1));
      const next = from.map((v, i) => v + (target[i] - v) * t);
      viewBoxRef.current = next;
      setViewBox(next);
      if (t < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(glide.current);
  }, [view, aspect, pickedKey, focusKey]);

  // Opening: start slightly turned, then glide to the front, like the 3D model.
  useEffect(() => {
    if (readOnly) return undefined;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    const start = performance.now();
    turn.current = { rx: 0, ry: 14 };
    applyTurn();
    const step = (now) => {
      const t = easeOut(clamp((now - start) / 1300, 0, 1));
      turn.current = { rx: 0, ry: 14 * (1 - t) };
      applyTurn();
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [readOnly, applyTurn]);

  // Drag to turn. A short tap still picks a tooth; a drag never does.
  const onPointerDown = (e) => {
    if (readOnly || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const from = { ...turn.current };
    dragged.current = false;
    const move = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragged.current && Math.hypot(dx, dy) < 8) return;
      dragged.current = true;
      turn.current = {
        ry: clamp(from.ry + dx * 0.16, -MAX_TURN, MAX_TURN),
        rx: clamp(from.rx - dy * 0.08, -MAX_TILT, MAX_TILT),
      };
      applyTurn();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      // Let the click that follows a drag pass without picking a tooth.
      setTimeout(() => {
        dragged.current = false;
      }, 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const tap = (number) => {
    if (dragged.current) return;
    onToggle(number);
  };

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
        onClick={() => tap(t.number)}
        onKeyDown={(e) => handleKey(e, t.number)}
      />
    );
  };

  return (
    <figure
      ref={boxRef}
      className={`photomap${compact ? ' photomap--compact' : ''}${readOnly ? ' photomap--readonly' : ''}`}
      onPointerDown={onPointerDown}
    >
      <svg
        ref={svgRef}
        viewBox={viewBox.map((v) => v.toFixed(1)).join(' ')}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={label || 'Photo of a smile. Tap the teeth you want covered. Drag to turn it.'}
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
          {/* the photo's edges fade into the page, wherever the camera is */}
          <linearGradient id={id('fadeXg')} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.07" stopColor="#fff" />
            <stop offset="0.93" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <linearGradient id={id('fadeYg')} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.05" stopColor="#fff" />
            <stop offset="0.93" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <linearGradient id={id('sheen')} ref={sheenGradRef} gradientUnits="userSpaceOnUse" x1="0" x2={w} y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id('shade')} ref={shadeGradRef} gradientUnits="userSpaceOnUse" x1="0" x2={w * 0.6} y1="0" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.85" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id('dimBottom')} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={BITE_Y - 10} y2={BITE_Y + 60}>
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id={id('dimTop')} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={BITE_Y + 10} y2={BITE_Y - 60}>
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.72" />
          </linearGradient>
          <mask id={id('fadeX')} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
            <rect width={w} height={h} fill={`url(#${id('fadeXg')})`} />
          </mask>
          <mask id={id('fadeY')} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
            <rect width={w} height={h} fill={`url(#${id('fadeYg')})`} />
          </mask>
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

        <g mask={`url(#${id('fadeY')})`}>
          <g mask={`url(#${id('fadeX')})`}>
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
            {/* light and shade that follow the turn */}
            <rect ref={sheenRef} width={w} height={h} fill={`url(#${id('sheen')})`} opacity="0.06" style={{ mixBlendMode: 'screen' }} />
            <rect ref={shadeRef} width={w} height={h} fill={`url(#${id('shade')})`} opacity="0" />
            {/* Top / Bottom: the other row steps back into the dark, as in 3D */}
            <rect
              width={w}
              height={h}
              fill={`url(#${id(view === 'bottom' ? 'dimTop' : 'dimBottom')})`}
              style={{ opacity: view === 'top' || view === 'bottom' ? 1 : 0, transition: 'opacity 0.6s ease' }}
            />
          </g>
        </g>

        {/* invisible tap areas: bottom row first, top row over it */}
        {!readOnly && <g>{PHOTO_LOWER.map(hitArea)}</g>}
        {!readOnly && <g>{PHOTO_UPPER.map(hitArea)}</g>}
      </svg>
    </figure>
  );
}
