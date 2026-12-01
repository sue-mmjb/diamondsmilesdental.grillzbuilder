import Link from 'next/link';

const STEPS = [
  { name: 'Teeth', href: '/grillz-builder' },
  { name: 'Metal & design', href: '/grillz-builder/design' },
  { name: 'Review', href: '/grillz-builder/confirm' },
];

// "Step 1 of 3" bar. Finished steps are links, so customers can go back.
export default function StepHeader({ step, title, intro }) {
  return (
    <header className="step-header">
      <ol className="steps" aria-label={`Step ${step} of ${STEPS.length}`}>
        {STEPS.map((s, i) => {
          const n = i + 1;
          const state = n === step ? 'is-current' : n < step ? 'is-done' : '';
          const inner = (
            <>
              <span className="steps__dot" aria-hidden="true" />
              <span className="steps__name">{s.name}</span>
            </>
          );
          return (
            <li key={s.name} className={state} aria-current={n === step ? 'step' : undefined}>
              {n < step ? (
                <Link href={s.href} className="steps__link">
                  {inner}
                </Link>
              ) : (
                inner
              )}
            </li>
          );
        })}
      </ol>
      <h1>{title}</h1>
      {intro && <p className="lede">{intro}</p>}
    </header>
  );
}
