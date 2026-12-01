'use client';

// One-row itemised estimate for the sticky bar: Teeth · Metal · Design · Total.
// "Details" opens the full line-by-line breakdown.

import { useState } from 'react';
import EstimateLines from '@/components/EstimateLines';
import { formatMoney } from '@/lib/pricing';

export default function EstimateStrip({ est }) {
  const [open, setOpen] = useState(false);
  const sum = (group) => est.lines.filter((l) => l.group === group);
  const cell = (group, label) => {
    const lines = sum(group);
    const pending = lines.every((l) => l.pending);
    const amount = lines.reduce((s, l) => s + l.amount, 0);
    return (
      <div className={`strip__cell${pending ? ' is-pending' : ''}`}>
        <span className="strip__label">{label}</span>
        <span className="strip__amount">{pending ? '—' : formatMoney(amount)}</span>
      </div>
    );
  };

  return (
    <div className="strip-wrap">
      {open && <EstimateLines est={est} compact />}
      <div className="strip" aria-live="polite">
        {cell('teeth', `${est.count} ${est.count === 1 ? 'tooth' : 'teeth'}`)}
        <span className="strip__op" aria-hidden="true">+</span>
        {cell('metal', 'Metal')}
        <span className="strip__op" aria-hidden="true">+</span>
        {cell('design', 'Design')}
        <div className="strip__cell strip__total">
          <span className="strip__label">{est.isFrom ? 'Estimate from' : 'Estimate'}</span>
          <span className="strip__amount">{formatMoney(est.total)}</span>
        </div>
      </div>
      <button type="button" className="strip__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide details' : 'Price details'}
      </button>
    </div>
  );
}
