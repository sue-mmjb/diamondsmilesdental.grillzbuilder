'use client';

// 3D smile model. Loads the 3D code only in the browser. If the device cannot
// show 3D (no WebGL), it falls back to the flat drawing in ToothMap.

import { useEffect, useRef, useState } from 'react';
import ToothMap from '@/components/ToothMap';

export default function Smile3D({ selected = [], onToggle, metal = null, interactive = true, compact = false, label, view = 'both' }) {
  const boxRef = useRef(null);
  const apiRef = useRef(null);
  const latest = useRef({ selected, metal, onToggle, view });
  const [mode, setMode] = useState('loading'); // loading | 3d | 2d

  useEffect(() => {
    latest.current = { selected, metal, onToggle, view };
    if (apiRef.current) apiRef.current.setSelection(selected, metal?.swatch);
  }, [selected, metal, onToggle, view]);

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
        api.setSelection(latest.current.selected, latest.current.metal?.swatch);
        if (latest.current.view !== 'both') api.setView(latest.current.view);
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
