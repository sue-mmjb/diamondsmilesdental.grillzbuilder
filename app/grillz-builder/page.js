'use client';

// Design studio (screen 1). Everything happens on one screen: the model on top
// (left on computers) and one panel with Teeth / Metal / Diamonds / Design tabs
// that change in place. The model reacts to every choice; the price is always
// visible. "Review" opens a summary over the studio, then booking (screen 2),
// then thank-you (screen 3).

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import Smile3D from '@/components/Smile3D';
import PhotoMap from '@/components/PhotoMap';
import DesignArt from '@/components/DesignArt';
import StoneIcon from '@/components/StoneIcon';
import ReviewSheet from '@/components/ReviewSheet';
import catalog from '@/data/catalog';
import { LOWER_TEETH, PRESETS, TOOTH_BY_NUMBER, UPPER_TEETH, countByArch } from '@/lib/teeth';
import {
  DIAMOND_OPTIONS,
  canSetStones,
  findArtist,
  findDesign,
  findDiamondOption,
  findMetal,
  findProductLine,
  formatMoney,
  isPlainCapTooth,
} from '@/lib/pricing';

const TABS = [
  { id: 'teeth', label: 'Teeth' },
  { id: 'metal', label: 'Metal' },
  { id: 'diamonds', label: 'Diamonds' },
  { id: 'design', label: 'Design' },
];
const ROWS = [
  { id: 'both', label: 'Both' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
];
const BRAND_GOLD = '#D4AF37';
const linesWithDesigns = catalog.productLines.filter((p) => catalog.designs.some((d) => d.productLineId === p.id));
const artistsWithDesigns = catalog.artists.filter((a) => catalog.designs.some((d) => d.artistId === a.id));
const teethWord = (n) => `${n} ${n === 1 ? 'tooth' : 'teeth'}`;

// Teeth in the order they sit on the model, left to right: top row, then bottom row.
function onModelOrder(a, b) {
  const ta = TOOTH_BY_NUMBER[a];
  const tb = TOOTH_BY_NUMBER[b];
  if (ta.arch !== tb.arch) return ta.arch === 'upper' ? -1 : 1;
  return ta.arch === 'upper' ? a - b : b - a;
}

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
  const { choices, est, toggleTooth, applyPreset, clearAll, undo, canUndo, setMetal, setDesign, setToothDiamonds } =
    useBuilder();
  const [tab, setTab] = useState('teeth');
  const [row, setRow] = useState('both');
  const [wideOnDesign, setWideOnDesign] = useState(false); // zoomed back out on the Diamonds / Design tab
  const [photoView, setPhotoView] = useState(false);
  const [lineFilter, setLineFilter] = useState('all');
  const [artistFilter, setArtistFilter] = useState('all');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stoneTarget, setStoneTarget] = useState('all'); // 'all' or one tooth number
  const [note, setNote] = useState(''); // short message that replaces the guide line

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
  const metalColor = metal ? metal.swatch : BRAND_GOLD;

  // Diamonds: which picked teeth can take stones, and which ones the options change.
  const stoneTeeth = choices.teeth.filter(canSetStones).sort(onModelOrder);
  const target = typeof stoneTarget === 'number' && stoneTeeth.includes(stoneTarget) ? stoneTarget : 'all';
  const targetTeeth = target === 'all' ? stoneTeeth : [target];
  const stoneOf = (n) => choices.diamonds[n] || 'none';
  const targetIds = [...new Set(targetTeeth.map(stoneOf))];
  const currentStone = targetIds.length === 1 ? targetIds[0] : null; // null = a mix
  const stoneStep = stoneTeeth.length > 0;

  // Camera: the chosen row, or a close-up of the picked teeth (or the one tooth
  // being set) on the Diamonds and Design tabs.
  const closeUp = (tab === 'diamonds' || tab === 'design') && count > 0 && !wideOnDesign;
  const camView = closeUp ? 'focus' : row;
  const focus = tab === 'diamonds' ? targetTeeth : null;

  const openTab = (id) => {
    setTab(id);
    setWideOnDesign(false);
    setStoneTarget('all');
    setNote('');
  };
  const chooseRow = (id) => {
    setRow(id);
    setWideOnDesign(true);
  };
  const chooseTarget = (n) => {
    setStoneTarget(n);
    setWideOnDesign(false);
    setNote('');
  };
  const chooseStone = (optionId) => {
    setToothDiamonds(targetTeeth, optionId);
    setNote('');
  };

  // Tapping the model: on the Diamonds tab a picked tooth is chosen for its own
  // stones (tap it again for all teeth); everywhere else it picks or unpicks.
  const onTooth = (n) => {
    if (tab === 'diamonds' && choices.teeth.includes(n)) {
      if (canSetStones(n)) chooseTarget(target === n ? 'all' : n);
      else setNote('Back teeth get a plain metal cap, so they have no stones.');
      return;
    }
    setNote('');
    toggleTooth(n);
  };

  const picked = upper && lower ? `${upper} top, ${lower} bottom` : upper ? `${teethWord(upper)} on top` : `${teethWord(lower)} on the bottom`;
  const stonesPart = est.stoneCount ? ` · stones on ${teethWord(est.stoneCount)}` : '';
  let guide = 'Tap the teeth you want covered.';
  if (count && !metal) guide = `${picked}. Next: choose a metal.`;
  else if (count && !design)
    guide = `${picked} · ${metal.name}${stonesPart}. Next: ${stoneStep && !est.stoneCount ? 'add diamonds or ' : ''}choose a design.`;
  else if (count) guide = `${picked} · ${metal.name}${stonesPart} · ${design.name}. Ready to review.`;

  if (tab === 'diamonds' && stoneStep) {
    const option = findDiamondOption(currentStone);
    if (target !== 'all') {
      const who = TOOTH_BY_NUMBER[target].friendly;
      guide = `${who}: ${option.name.toLowerCase()}. Tap it again to set all teeth.`;
    } else if (!currentStone) {
      guide = `A mix of stones. Choosing one here sets all ${teethWord(stoneTeeth.length)}.`;
    } else if (currentStone === 'none') {
      guide = `Choose stones for ${stoneTeeth.length === 1 ? 'your tooth' : `all ${teethWord(stoneTeeth.length)}`}, or tap one tooth on the model.`;
    } else {
      guide = `${option.name} on ${stoneTeeth.length === 1 ? 'your tooth' : `all ${teethWord(stoneTeeth.length)}`}. Tap a tooth to change just that one.`;
    }
  }
  if (note) guide = note;

  // Main button: the next step, then Review. Diamonds are optional, so they are
  // offered once after the metal and skipped if no picked tooth can take stones.
  let action = 'Review';
  let nextTab = null;
  if (count && !metal) nextTab = 'metal';
  else if (count && !design) nextTab = stoneStep && (tab === 'teeth' || tab === 'metal') ? 'diamonds' : 'design';
  if (nextTab) action = `Next: ${nextTab}`;

  const onAction = () => {
    if (!count) return;
    if (nextTab) return openTab(nextTab);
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
          <PhotoMap selected={choices.teeth} onToggle={onTooth} metal={metal} />
        ) : (
          <Smile3D
            selected={choices.teeth}
            diamonds={choices.diamonds}
            onToggle={onTooth}
            metal={metal}
            view={camView}
            focus={focus}
          />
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
              {t.id === 'diamonds' && est.stoneCount > 0 && <span className="tabs__dot tabs__dot--stone" aria-hidden="true" />}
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

          {tab === 'diamonds' &&
            (stoneStep ? (
              <>
                <div className="stone-target" role="group" aria-label="Which teeth">
                  <button
                    type="button"
                    className={`chip chip--sm${target === 'all' ? ' is-on' : ''}`}
                    aria-pressed={target === 'all'}
                    onClick={() => chooseTarget('all')}
                  >
                    {stoneTeeth.length === 1 ? 'Your tooth' : `All ${stoneTeeth.length}`}
                  </button>
                  {stoneTeeth.length > 1 && (
                    <div className="stone-teeth">
                      {stoneTeeth.map((n, i) => {
                        const t = TOOTH_BY_NUMBER[n];
                        const option = findDiamondOption(stoneOf(n));
                        const newRow = i > 0 && TOOTH_BY_NUMBER[stoneTeeth[i - 1]].arch !== t.arch;
                        return (
                          <button
                            key={n}
                            type="button"
                            className={`stone-tooth${target === n ? ' is-on' : ''}${newRow ? ' is-new-row' : ''}`}
                            aria-pressed={target === n}
                            aria-label={`${t.friendly}: ${option.name}`}
                            title={`${t.friendly}: ${option.name}`}
                            onClick={() => chooseTarget(target === n ? 'all' : n)}
                          >
                            <StoneIcon pattern={option.pattern} color={metalColor} lower={t.arch === 'lower'} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="metal-row" role="radiogroup" aria-label="Stones">
                  {DIAMOND_OPTIONS.map((o) => {
                    const on = currentStone === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        className={`metal-opt stone-opt${on ? ' is-on' : ''}`}
                        onClick={() => chooseStone(o.id)}
                      >
                        <StoneIcon pattern={o.pattern} color={metalColor} />
                        <span className="metal-opt__name">{o.name}</span>
                        <span className="metal-opt__price">
                          {o.pricePerTooth ? `+${formatMoney(o.pricePerTooth)}/tooth` : 'No charge'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="stone-empty">
                <p className="hint hint--center">
                  {count
                    ? 'Back teeth get a plain metal cap, so they have no stones. Pick front or side teeth to add diamonds.'
                    : 'Pick your teeth first, then add diamonds.'}
                </p>
                <button type="button" className="chip chip--sm" onClick={() => openTab('teeth')}>
                  Pick teeth
                </button>
              </div>
            ))}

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
              Teeth {part('teeth')} · Metal {part('metal')}
              {est.stoneCount ? ` · Stones ${part('diamonds')}` : ''} · Design {part('design')}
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
