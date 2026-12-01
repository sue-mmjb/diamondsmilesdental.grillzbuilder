import { formatMoney } from '@/lib/pricing';

// Itemised estimate: teeth, metal, any diamonds, design premium, then the total.
export default function EstimateLines({ est, compact = false }) {
  return (
    <dl className={`estimate${compact ? ' estimate--compact' : ''}`} aria-live="polite">
      {est.lines.map((line) => (
        <div key={line.key} className={`estimate__row${line.pending ? ' is-pending' : ''}`}>
          <dt>
            <span className="estimate__label">{line.label}</span>
            {line.detail && <span className="estimate__detail">{line.detail}</span>}
          </dt>
          <dd>{line.pending ? '—' : formatMoney(line.amount)}</dd>
        </div>
      ))}
      <div className="estimate__row estimate__total">
        <dt>{est.isFrom ? 'Estimate from' : 'Estimated total'}</dt>
        <dd>{formatMoney(est.total)}</dd>
      </div>
    </dl>
  );
}
