'use client';

// Design studio (screen 1). Everything happens on one screen: the model on top
// (left on computers) and one panel with Teeth / Metal / Design tabs that change
// in place. The model reacts to every choice; the price is always visible.
// "Review" opens a summary over the studio, then booking (screen 2), then
// thank-you (screen 3).

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import Smile3D from '@/components/Smile3D';
import PhotoMap from '@/components/PhotoMap';
import DesignArt from '@/components/DesignArt';
import ReviewSheet from '@/components/ReviewSheet';
import catalog from '@/data/catalog';
import { LOWER_TEETH, PRESETS, UPPER_TEETH, countByArch } from '@/lib/teeth';
import { findArtist, findDesign, findMetal, findProductLine, formatMoney, isPlainCapTooth } from '@/lib/pricing';

const TABS = [
  { id: 'teeth', label: 'Teeth' },
  { id: 'metal', label: 'Metal' },
  { id: 'design', label: 'Design' },
];
const ROWS = [
  { id: 'both', label: 'Both' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
];
const linesWithDesigns = catalog.productLines.filter((p) => catalog.designs.some((d) => d.productLineId === p.id));
const artistsWithDesigns = catalog.artists.filter((a) => catalog.designs.some((d) => d.artistId === a.id));
const teethWord = (n) => `${n} ${n === 1 ? 'tooth' : 'teeth'}`;

function UndoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}
function ClearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}

export default function Studio() {
  const router = useRouter();
  const { choices, est, toggleTooth, applyPreset, clearAll, undo, canUndo, setMetal, setDesign } = useBuilder();
  const [tab, setTab] = useState('teeth');
  const [row, setRow] = useState('both');
  const [wideOnDesign, setWideOnDesign] = useState(false); // zoomed back out on the Design tab
  const [photoView, setPhotoView] = useState(false);
  const [lineFilter, setLineFilter] = useState('all');
  const [artistFilter, setArtistFilter] = useState('all');
  const [reviewOpen, setReviewOpen] = useState(false);

  // Links like /grillz-builder?tab=metal (from the booking page's Edit links) open that tab.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (TABS.some((x) => x.id === t)) setTab(t);
  }, []);

  const metal = findMetal(choices.metalId);
  const design = findDesign(choices.designId);
  const count = choices.teeth.length;
  const { upper, lower } = countByArch(choices.teeth);
  const hasCap = choices.teeth.some(isPlainCapTooth);

  // Camera: the chosen row, or a close-up of the picked teeth on the Design tab.
  const camView = tab === 'design' && count > 0 && !wideOnDesign ? 'focus' : row;

  const openTab = (id) => {
    setTab(id);
    setWideOnDesign(false);
  };
  const chooseRow = (id) => {
    setRow(id);
    setWideOnDesign(true);
  };

  const picked = upper && lower ? `${upper} top, ${lower} bottom` : upper ? `${teethWord(upper)} on top` : `${teethWord(lower)} on the bottom`;
  let guide = 'Tap the teeth you want covered.';
  if (count && !metal) guide = `${picked}. Next: choose a metal.`;
  else if (count && !design) guide = `${picked} · ${metal.name}. Next: choose a design.`;
  else if (count) guide = `${picked} · ${metal.name} · ${design.name}. Ready to review.`;

  let action = 'Review';
  if (count && !metal) action = 'Next: metal';
  else if (count && !design) action = 'Next: design';

  const onAction = () => {
    if (!count) return;
    if (!metal) return openTab('metal');
    if (!design) return openTab('design');
    setReviewOpen(true);
  };

  const sum = (group) => est.lines.filter((l) => l.group === group);
  const part = (group) => {
    const lines = sum(group);
    return lines.every((l) => l.pending) ? '—' : formatMoney(lines.reduce((s, l) => s + l.amount, 0));
  };

  const designs = catalog.designs.filter(
    (d) => (lineFilter === 'all' || d.productLineId === lineFilter) && (artistFilter === 'all' || d.artistId === artistFilter),
  );
  const activeLine = lineFilter === 'all' ? null : findProductLine(lineFilter);

  return (
    <div className="studio">
      <h1 className="visually-hidden">Design your grillz</h1>

      <div className="studio__view">
      <section className="studio__stage" aria-label="Your smile">
        {photoView ? (
          <PhotoMap selected={choices.teeth} onToggle={toggleTooth} metal={metal} />
        ) : (
          <Smile3D selected={choices.teeth} onToggle={toggleTooth} metal={metal} view={camView} />
        )}
        {!photoView && camView !== 'both' && (
          <button type="button" className="stage-pill stage-pill--right" onClick={() => chooseRow('both')}>
            Full view
          </button>
        )}
        {!photoView && count === 0 && <span className="stage-hint">Drag to turn · tap a tooth</span>}
      </section>

      <div className="stage-tools">
        <div className="stage-tools__left">
          <button type="button" className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="Undo">
            <UndoIcon />
          </button>
          <button type="button" className="icon-btn" onClick={clearAll} disabled={!count && !metal && !design} aria-label="Clear design">
            <ClearIcon />
          </button>
        </div>
        {!photoView && (
          <div className="rowswitch" role="group" aria-label="Show">
            {ROWS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={camView === r.id ? 'is-on' : ''}
                aria-pressed={camView === r.id}
                onClick={() => chooseRow(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="viewswitch" onClick={() => setPhotoView((v) => !v)}>
          {photoView ? '3D view' : 'Photo'}
        </button>
      </div>
      </div>

      <section className="studio__panel">
        <div className="tabs" role="tablist" aria-label="Design steps">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              className={tab === t.id ? 'is-on' : ''}
              onClick={() => openTab(t.id)}
            >
              {t.label}
              {t.id === 'metal' && metal && <span className="tabs__dot" style={{ background: metal.swatch }} aria-hidden="true" />}
            </button>
          ))}
        </div>

        <div className="tabpanel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'teeth' && (
            <>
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
              </div>
              <p className="hint hint--center">
                Or tap any teeth on the model.{hasCap ? ' Back teeth get a plain metal cap.' : ''}
              </p>
            </>
          )}

          {tab === 'metal' && (
            <div className="metal-row" role="radiogroup" aria-label="Metal">
              {catalog.metals.map((m) => {
                const on = choices.metalId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`metal-opt${on ? ' is-on' : ''}`}
                    onClick={() => setMetal(m.id)}
                  >
                    <span className="metal-opt__swatch" style={{ background: m.swatch }} aria-hidden="true" />
                    <span className="metal-opt__name">{m.name}</span>
                    <span className="metal-opt__price">{m.pricePerTooth ? `+${formatMoney(m.pricePerTooth)}/tooth` : 'Included'}</span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'design' && (
            <>
              <div className="design-filters">
                <div className="filter-chips" role="group" aria-label="Style">
                  {[{ id: 'all', name: 'All' }, ...linesWithDesigns].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip chip--sm${lineFilter === p.id ? ' is-on' : ''}`}
                      aria-pressed={lineFilter === p.id}
                      onClick={() => setLineFilter(p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
                <label className="select select--sm">
                  <span className="visually-hidden">Artist</span>
                  <select value={artistFilter} onChange={(e) => setArtistFilter(e.target.value)}>
                    <option value="all">All artists</option>
                    {artistsWithDesigns.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="design-row" role="radiogroup" aria-label="Design">
                {activeLine?.example && (
                  <figure className="design-example">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={activeLine.example} alt={`Example of the ${activeLine.name} style`} />
                    <figcaption>
                      <strong>{activeLine.name}</strong> {activeLine.description}
                    </figcaption>
                  </figure>
                )}
                {designs.map((d) => {
                  const on = choices.designId === d.id;
                  const line = findProductLine(d.productLineId);
                  const artist = findArtist(d.artistId);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={`design-card${on ? ' is-on' : ''}`}
                      onClick={() => setDesign(d.id)}
                    >
                      <DesignArt design={d} />
                      <span className="design-card__body">
                        {line && <span className="design__line">{line.name}</span>}
                        <span className="design-card__name">{d.name}</span>
                        <span className="design-card__artist">by {artist ? artist.name : 'Unknown artist'}</span>
                        <span className="design-card__price">{d.premium ? `+${formatMoney(d.premium)}` : 'No extra charge'}</span>
                      </span>
                    </button>
                  );
                })}
                {designs.length === 0 && <p className="hint">No designs match.</p>}
              </div>
            </>
          )}
        </div>

        <p className="guide" aria-live="polite">
          {guide}
        </p>

        <div className="studio__bar">
          <div className="bar-price" aria-live="polite">
            <span className="bar-price__lines">
              Teeth {part('teeth')} · Metal {part('metal')} · Design {part('design')}
            </span>
            <span className="bar-price__total">
              <strong>{count ? formatMoney(est.total) : '—'}</strong>
              <small>
                {est.isFrom ? 'Estimate from' : 'Estimate'} · {teethWord(count)}
              </small>
            </span>
          </div>
          <button type="button" className="btn btn--primary" disabled={!count} onClick={onAction}>
            {action}
          </button>
        </div>
      </section>

      {reviewOpen && (
        <ReviewSheet
          onClose={() => setReviewOpen(false)}
          onBook={() => {
            setReviewOpen(false);
            router.push('/grillz-builder/confirm');
          }}
        />
      )}
    </div>
  );
}
