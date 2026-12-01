'use client';

// Screen 1 of 4: pick teeth on the model photo (or the optional 3D view).
// Phone: stacked. Computer: picture on the left, choices on the right.

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import StepHeader from '@/components/StepHeader';
import PhotoMap from '@/components/PhotoMap';
import Smile3D from '@/components/Smile3D';
import { LOWER_TEETH, PRESETS, UPPER_TEETH } from '@/lib/teeth';
import { findMetal, formatMoney, isPlainCapTooth } from '@/lib/pricing';

export default function ToothMapScreen() {
  const router = useRouter();
  const { choices, est, toggleTooth, applyPreset, clearTeeth } = useBuilder();
  const count = choices.teeth.length;
  const metal = findMetal(choices.metalId);
  const hasCap = choices.teeth.some(isPlainCapTooth);
  const [view, setView] = useState('photo'); // 'photo' | '3d'

  return (
    <div className="split">
      <StepHeader
        step={1}
        title={<>Pick <em>your teeth.</em></>}
        intro={view === '3d' ? 'Tap the teeth you want covered. Drag to turn the model.' : 'Tap the teeth you want covered.'}
      />

      <section className="split__stage" aria-label="Your smile">
        {view === '3d' ? (
          <Smile3D selected={choices.teeth} onToggle={toggleTooth} metal={metal} />
        ) : (
          <PhotoMap selected={choices.teeth} onToggle={toggleTooth} metal={metal} />
        )}
        <button type="button" className="viewswitch" onClick={() => setView((v) => (v === '3d' ? 'photo' : '3d'))}>
          {view === '3d' ? 'Photo view' : '3D view'}
        </button>
      </section>

      <div className="split__controls">
        <div className="presets" role="group" aria-label="Quick picks">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="chip chip--sm"
              onClick={() => applyPreset(p, p.arch === 'upper' ? UPPER_TEETH : LOWER_TEETH)}
            >
              {p.label}
            </button>
          ))}
          <button type="button" className="chip chip--sm chip--ghost" onClick={clearTeeth} disabled={!count}>
            Clear
          </button>
        </div>
        {hasCap && <p className="hint hint--center">Back teeth get a plain metal cap.</p>}
      </div>

      <div className="pricebar">
        <div className="pricebar__summary">
          <div className="pricebar__count" aria-live="polite">
            <strong>{count}</strong> {count === 1 ? 'tooth' : 'teeth'}
          </div>
          <div className="pricebar__price" aria-live="polite">
            <span className="pricebar__from">{est.isFrom ? 'Estimate from' : 'Estimate'}</span>
            <strong>{count ? formatMoney(est.total) : '—'}</strong>
          </div>
        </div>
        <button
          type="button"
          className="btn btn--primary btn--block"
          disabled={!count}
          onClick={() => router.push('/grillz-builder/design')}
        >
          Next: metal &amp; design
        </button>
      </div>
    </div>
  );
}
