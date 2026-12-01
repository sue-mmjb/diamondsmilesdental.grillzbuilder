'use client';

// Review pop-up over the design studio: the itemised estimate, clearly marked as
// an estimate, then on to booking a fitting.

import { useEffect, useRef } from 'react';
import { useBuilder } from '@/components/BuilderContext';
import EstimateLines from '@/components/EstimateLines';
import { findArtist, findDesign, findMetal } from '@/lib/pricing';

export default function ReviewSheet({ onClose, onBook }) {
  const { choices, est } = useBuilder();
  const bookRef = useRef(null);
  const metal = findMetal(choices.metalId);
  const design = findDesign(choices.designId);
  const artist = design ? findArtist(design.artistId) : null;

  useEffect(() => {
    bookRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="sheet" role="presentation" onClick={onClose}>
      <div
        className="sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__head">
          <h2 id="sheet-title">
            Your <em>design</em>
          </h2>
          <button type="button" className="textlink" onClick={onClose}>
            Close
          </button>
        </div>
        {metal && design && (
          <p className="sheet__summary">
            <span className="dot" style={{ background: metal.swatch }} aria-hidden="true" /> {metal.name}
            {est.stoneCount ? ` · stones on ${est.stoneCount} ${est.stoneCount === 1 ? 'tooth' : 'teeth'}` : ''} · {design.name}
            {artist ? ` by ${artist.name}` : ''}
          </p>
        )}
        <EstimateLines est={est} />
        <p className="notice">
          Estimate only, not a final quote. Your final price and fit are confirmed after a dentist scans your teeth
          at your fitting. No payment is taken online.
        </p>
        <button ref={bookRef} type="button" className="btn btn--primary btn--block" onClick={onBook}>
          Book my fitting
        </button>
        <p className="hint hint--center sheet__next">Next: your details and, if you like, photos of your teeth.</p>
        <button type="button" className="btn btn--outline btn--block sheet__secondary" onClick={onClose}>
          Keep designing
        </button>
      </div>
    </div>
  );
}
