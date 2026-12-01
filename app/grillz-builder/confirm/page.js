'use client';

// Booking: the design summary and the fitting request form.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import StepHeader from '@/components/StepHeader';
import Smile3D from '@/components/Smile3D';
import PhotoSteps from '@/components/PhotoSteps';
import { findArtist, findDesign, findMetal, formatMoney } from '@/lib/pricing';
import { validateContact } from '@/lib/validate';

const FIELD_ORDER = ['name', 'phone', 'email', 'notes', 'estimateUnderstood', 'contactAllowed'];

const EDIT_LINKS = {
  teeth: '/grillz-builder?tab=teeth',
  metal: '/grillz-builder?tab=metal',
  diamonds: '/grillz-builder?tab=diamonds',
  design: '/grillz-builder?tab=design',
};

export default function ConfirmScreen() {
  const router = useRouter();
  const { hydrated, choices, est, photos, updateContact, setConsent, completeOrder } = useBuilder();
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const submitted = useRef(false);

  useEffect(() => {
    if (!hydrated || submitted.current) return;
    if (choices.teeth.length === 0) router.replace('/grillz-builder');
    else if (!choices.metalId) router.replace('/grillz-builder?tab=metal');
    else if (!choices.designId) router.replace('/grillz-builder?tab=design');
  }, [hydrated, choices.teeth.length, choices.metalId, choices.designId, router]);

  if (!hydrated || !est.isComplete) return <div className="loading" aria-busy="true" />;

  const metal = findMetal(choices.metalId);
  const design = findDesign(choices.designId);
  const artist = findArtist(design.artistId);
  const { contact, consents } = choices;

  const field = (name) => ({
    id: `f-${name}`,
    name,
    value: contact[name],
    onChange: (e) => {
      updateContact(name, e.target.value);
      if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
    },
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `e-${name}` : undefined,
  });

  const onConsent = (name) => (e) => {
    setConsent(name, e.target.checked);
    if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setServerError('');
    const found = validateContact(contact, consents);
    setErrors(found);
    const first = FIELD_ORDER.find((k) => found[k]);
    if (first) {
      document.getElementById(`f-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const body = new FormData();
      body.append(
        'order',
        JSON.stringify({
          teeth: choices.teeth,
          metalId: choices.metalId,
          designId: choices.designId,
          diamonds: choices.diamonds,
          contact,
          consents,
          estimateShownToCustomer: est.total,
        }),
      );
      Object.entries(photos).forEach(([view, p]) => body.append(`photo_${view}`, p.blob, `${view}.jpg`));

      const res = await fetch('/api/grillz-orders', { method: 'POST', body });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.errors) setErrors(data.errors);
        setServerError(data?.message || 'Sorry, your request could not be sent. Please try again.');
        setSubmitting(false);
        return;
      }
      submitted.current = true;
      completeOrder({
        orderId: data.orderId,
        firstName: contact.name.trim().split(/\s+/)[0],
        preferredContact: contact.preferredContact,
        estimateTotal: data.estimateTotal,
        preview: Boolean(data.preview),
      });
      router.push('/grillz-builder/thank-you');
    } catch {
      setServerError('Sorry, your request could not be sent. Check your connection and try again.');
      setSubmitting(false);
    }
  }

  const err = (name) =>
    errors[name] ? (
      <span id={`e-${name}`} className="field__error">
        {errors[name]}
      </span>
    ) : null;

  return (
    <div className="split">
      <StepHeader step={2} title={<>Book <em>your fitting.</em></>} />

      <section className="split__stage card summary" aria-label="Your design and estimate">
        <Smile3D
          selected={choices.teeth}
          diamonds={choices.diamonds}
          metal={metal}
          interactive={false}
          compact
          label="Your selected teeth in the chosen metal"
        />
        <dl className="review">
          {est.lines.map((l) => {
            const label =
              l.group === 'design'
                ? `${design.name} · ${artist ? artist.name : 'Unknown artist'}`
                : l.group === 'metal'
                  ? metal.name
                  : l.label;
            return (
              <div key={l.key} className="review__row">
                <dt>
                  <span className="review__label">
                    {l.group === 'metal' && <span className="dot" style={{ background: metal.swatch }} aria-hidden="true" />}
                    {label}
                  </span>
                  <span className="review__detail">
                    {l.group === 'design' ? (l.amount ? 'design charge' : 'no extra charge') : l.detail}
                    {' · '}
                    <Link href={EDIT_LINKS[l.group]} className="edit">
                      Edit
                    </Link>
                  </span>
                </dt>
                <dd>{formatMoney(l.amount)}</dd>
              </div>
            );
          })}
          <div className="review__row review__total">
            <dt>Estimated total</dt>
            <dd>{formatMoney(est.total)}</dd>
          </div>
        </dl>
        <p className="notice">
          Estimate only, not a final quote. Your final price and fit are confirmed after a dentist scans your
          teeth at your fitting.
        </p>
      </section>

      <form className="split__controls card form" onSubmit={onSubmit} noValidate aria-labelledby="book-heading">
        <h2 id="book-heading">
          Request <em>your fitting</em>
        </h2>
        <p className="hint">The clinic will contact you to book it.</p>

        <div className="field">
          <label htmlFor="f-name">Full name</label>
          <input {...field('name')} type="text" autoComplete="name" required />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="f-phone">Mobile phone</label>
          <input {...field('phone')} type="tel" inputMode="tel" autoComplete="tel" />
          {err('phone')}
        </div>
        <div className="field">
          <label htmlFor="f-email">
            Email <span className="optional">if no phone</span>
          </label>
          <input {...field('email')} type="email" inputMode="email" autoComplete="email" />
          {err('email')}
        </div>

        <fieldset className="field">
          <legend>Best way to reach you</legend>
          <div className="segmented">
            {[
              ['text', 'Text'],
              ['call', 'Call'],
              ['email', 'Email'],
            ].map(([value, label]) => (
              <label key={value} className={contact.preferredContact === value ? 'is-on' : ''}>
                <input
                  type="radio"
                  name="preferredContact"
                  value={value}
                  checked={contact.preferredContact === value}
                  onChange={() => updateContact('preferredContact', value)}
                  className="visually-hidden"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="f-notes">
            Best times or questions <span className="optional">optional</span>
          </label>
          <textarea {...field('notes')} rows={2} placeholder="e.g. weekday evenings" />
          {err('notes')}
        </div>

        <PhotoSteps />

        <div className="checks">
          <label className="check">
            <input
              id="f-estimateUnderstood"
              type="checkbox"
              checked={consents.estimateUnderstood}
              onChange={onConsent('estimateUnderstood')}
              aria-invalid={errors.estimateUnderstood ? true : undefined}
            />
            <span>
              I understand this is an estimate, not a final quote, and that fit is confirmed by a dentist&apos;s
              scan.
            </span>
          </label>
          {err('estimateUnderstood')}
          <label className="check">
            <input
              id="f-contactAllowed"
              type="checkbox"
              checked={consents.contactAllowed}
              onChange={onConsent('contactAllowed')}
              aria-invalid={errors.contactAllowed ? true : undefined}
            />
            <span>The clinic may contact me about this request.</span>
          </label>
          {err('contactAllowed')}
        </div>

        {serverError && (
          <p className="form__error" role="alert">
            {serverError}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send fitting request'}
        </button>
        <p className="hint hint--center">No payment is taken online.</p>
      </form>
    </div>
  );
}
