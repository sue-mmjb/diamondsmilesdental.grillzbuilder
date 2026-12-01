'use client';

// 3D smile model. Loads the 3D code only in the browser. If the device cannot
// show 3D (no WebGL), it falls back to the flat drawing in ToothMap.

import { useEffect, useMemo, useRef, useState } from 'react';
import ToothMap from '@/components/ToothMap';
import { findDiamondOption } from '@/lib/pricing';

const NO_STONES = {};

// diamonds: { toothNumber: diamond option id } · focus: teeth for the close-up view
export default function Smile3D({
  selected = [],
  diamonds = NO_STONES,
  onToggle,
  metal = null,
  interactive = true,
  compact = false,
  label,
  view = 'both',
  focus = null,
}) {
  const boxRef = useRef(null);
  const apiRef = useRef(null);
  const [mode, setMode] = useState('loading'); // loading | 3d | 2d

  // The 3D code only needs the stone layout ('single', 'line', 'halo', 'pave').
  const patterns = useMemo(() => {
    const out = {};
    Object.entries(diamonds || {}).forEach(([n, id]) => {
      const pattern = findDiamondOption(id)?.pattern;
      if (pattern && pattern !== 'none') out[n] = pattern;
    });
    return out;
  }, [diamonds]);
  const focusKey = focus ? focus.join(',') : '';

  const latest = useRef({ selected, metal, onToggle, view, patterns, focusKey });
  useEffect(() => {
    latest.current = { selected, metal, onToggle, view, patterns, focusKey };
  });

  useEffect(() => {
    if (apiRef.current) apiRef.current.setSelection(selected, metal?.swatch);
  }, [selected, metal]);

  useEffect(() => {
    if (apiRef.current) apiRef.current.setDiamonds(patterns);
  }, [patterns]);

  // Focus before view, so switching to the close-up goes straight to the right teeth.
  useEffect(() => {
    if (apiRef.current) apiRef.current.setFocus(focusKey ? focusKey.split(',').map(Number) : null);
  }, [focusKey]);

  // Camera view: 'both' | 'top' | 'bottom' | 'focus' (close-up of picked teeth)
  useEffect(() => {
    if (apiRef.current) apiRef.current.setView(view);
  }, [view]);

  useEffect(() => {
    let cancelled = false;
    let api = null;
    (async () => {
      try {
        const mod = await import('@/lib/smile3d');
        if (cancelled || !boxRef.current) return;
        if (!mod.supportsWebGL()) {
          setMode('2d');
          return;
        }
        api = mod.createSmileScene(boxRef.current, {
          interactive,
          onTap: (n) => latest.current.onToggle && latest.current.onToggle(n),
        });
        apiRef.current = api;
        const now = latest.current;
        api.setSelection(now.selected, now.metal?.swatch);
        api.setDiamonds(now.patterns);
        if (now.focusKey) api.setFocus(now.focusKey.split(',').map(Number));
        if (now.view !== 'both') api.setView(now.view);
        setMode('3d');
      } catch (err) {
        console.error('3D model could not start, showing the flat drawing instead.', err);
        if (!cancelled) setMode('2d');
      }
    })();
    return () => {
      cancelled = true;
      apiRef.current = null;
      if (api) api.dispose();
    };
  }, [interactive]);

  if (mode === '2d') {
    return (
      <ToothMap
        selected={selected}
        onToggle={interactive ? onToggle : undefined}
        metal={metal}
        compact={compact}
        label={label}
      />
    );
  }

  return (
    <figure className={`smile3d${compact ? ' smile3d--compact' : ''}`}>
      <div
        ref={boxRef}
        className={`smile3d__stage${mode === '3d' ? ' is-ready' : ''}`}
        role="img"
        aria-label={label || '3D model of a smile showing the selected teeth'}
      >
        {mode === 'loading' && <span className="smile3d__loading">Loading model…</span>}
      </div>
    </figure>
  );
}
