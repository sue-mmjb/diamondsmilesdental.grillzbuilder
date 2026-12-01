'use client';

// Screen 1 of 4: pick teeth on the 3D model (or the tooth buttons below it).

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import StepHeader from '@/components/StepHeader';
import Smile3D from '@/components/Smile3D';
import ToothMap from '@/components/ToothMap';
import { LOWER_TEETH, PRESETS, UPPER_TEETH } from '@/lib/teeth';
import { findMetal, formatMoney, isPlainCapTooth } from '@/lib/pricing';

export default function ToothMapScreen() {
  const router = useRouter();
  const { choices, est, toggleTooth, applyPreset, clearTeeth } = useBuilder();
  const count = choices.teeth.length;
  const metal = findMetal(choices.metalId);
  const hasCap = choices.teeth.some(isPlainCapTooth);
  const [flat, setFlat] = useState(false); // flat drawing: easier with a keyboard or on older phones

  return (
    <>
      <StepHeader
        step={1}
        title={<>Pick <em>your teeth.</em></>}
        intro={flat ? 'Tap the teeth you want covered.' : 'Tap the teeth you want covered. Drag to turn the model.'}
      />

      <section className="card card--map">
        {flat ? (
          <ToothMap selected={choices.teeth} onToggle={toggleTooth} metal={metal} />
        ) : (
          <Smile3D selected={choices.teeth} onToggle={toggleTooth} metal={metal} />
        )}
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
        {hasCap && <p className="hint">Back teeth get a plain metal cap.</p>}
        <button type="button" className="viewswitch" onClick={() => setFlat((f) => !f)}>
          {flat ? '3D view' : 'Flat view'}
        </button>
      </section>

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
    </>
  );
}
