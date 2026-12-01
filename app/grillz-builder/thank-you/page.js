'use client';

// Screen 4 of 4: thank-you.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import catalog from '@/data/catalog';
import { formatMoney } from '@/lib/pricing';

const HOW = { text: 'text', call: 'phone', email: 'email' };

export default function ThankYouScreen() {
  const router = useRouter();
  const { hydrated, lastOrder, startOver } = useBuilder();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (hydrated && !lastOrder) router.replace('/grillz-builder');
  }, [hydrated, lastOrder, router]);

  if (!hydrated || !lastOrder) return <div className="loading" aria-busy="true" />;

  return (
    <section className="thanks">
      <div className="thanks__icon" aria-hidden="true">✓</div>
      <h1>
        {lastOrder.preview ? 'Preview ' : 'Request '}
        <em>{lastOrder.preview ? 'complete.' : 'sent.'}</em>
      </h1>
      {lastOrder.preview ? (
        <p className="lede">
          Thanks{lastOrder.firstName ? `, ${lastOrder.firstName}` : ''}. This is a preview of the builder, so
          your request was not sent to the clinic and nothing was saved.
        </p>
      ) : (
        <p className="lede">
          Thanks{lastOrder.firstName ? `, ${lastOrder.firstName}` : ''}. The clinic is reviewing your request and
          will contact you by {HOW[lastOrder.preferredContact] || 'phone or email'} to book your fitting.
        </p>
      )}

      <div className="card reference">
        <span className="reference__label">Your reference</span>
        <span className="reference__id">{lastOrder.orderId}</span>
      </div>

      <p className="notice">
        {typeof lastOrder.estimateTotal === 'number' ? `Your estimate was ${formatMoney(lastOrder.estimateTotal)}. ` : ''}
        At your fitting, a dentist scans your teeth and gives you your final quote. Nothing has been charged.
      </p>

      <div className="thanks__actions">
        <button
          type="button"
          className="btn btn--outline btn--block"
          onClick={() => {
            startOver();
            router.push('/grillz-builder');
          }}
        >
          Design another
        </button>
        <a className="textlink" href={catalog.brand.homeUrl}>
          Back to {catalog.brand.shortName}
        </a>
      </div>
    </section>
  );
}
