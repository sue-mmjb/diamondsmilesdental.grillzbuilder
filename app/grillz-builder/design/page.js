'use client';

// Screen 2 of 4: metal and design.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useBuilder } from '@/components/BuilderContext';
import StepHeader from '@/components/StepHeader';
import Smile3D from '@/components/Smile3D';
import DesignArt from '@/components/DesignArt';
import EstimateStrip from '@/components/EstimateStrip';
import catalog from '@/data/catalog';
import { findArtist, findMetal, findProductLine, formatMoney } from '@/lib/pricing';

const linesWithDesigns = catalog.productLines.filter((p) =>
  catalog.designs.some((d) => d.productLineId === p.id),
);
const artistsWithDesigns = catalog.artists.filter((a) => catalog.designs.some((d) => d.artistId === a.id));

export default function DesignScreen() {
  const router = useRouter();
  const { hydrated, choices, est, setMetal, setDesign } = useBuilder();
  const [lineFilter, setLineFilter] = useState('all');
  const [artistFilter, setArtistFilter] = useState('all');

  useEffect(() => {
    if (hydrated && choices.teeth.length === 0) router.replace('/grillz-builder');
  }, [hydrated, choices.teeth.length, router]);

  if (!hydrated || choices.teeth.length === 0) return <div className="loading" aria-busy="true" />;

  const metal = findMetal(choices.metalId);
  const designs = catalog.designs.filter(
    (d) =>
      (lineFilter === 'all' || d.productLineId === lineFilter) &&
      (artistFilter === 'all' || d.artistId === artistFilter),
  );
  const missing = [!choices.metalId && 'a metal', !choices.designId && 'a design'].filter(Boolean);
  const activeLine = lineFilter === 'all' ? null : findProductLine(lineFilter);

  return (
    <div className="split">
      <StepHeader step={2} title={<>Choose metal <em>and design.</em></>} />

      <section className="split__stage" aria-label="Your smile">
        <Smile3D selected={choices.teeth} metal={metal} interactive={false} compact label="Your selected teeth in the chosen metal" />
      </section>

      <div className="split__controls">
      <section className="section" aria-labelledby="metal-heading">
        <h2 id="metal-heading">Metal</h2>
        <div className="metal-grid" role="radiogroup" aria-labelledby="metal-heading">
          {catalog.metals.map((m) => {
            const checked = choices.metalId === m.id;
            return (
              <label key={m.id} className={`metal${checked ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="metal"
                  value={m.id}
                  checked={checked}
                  onChange={() => setMetal(m.id)}
                  className="visually-hidden"
                />
                <span className="metal__swatch" style={{ background: m.swatch }} aria-hidden="true" />
                <span className="metal__text">
                  <span className="metal__name">{m.name}</span>
                  <span className="metal__price">
                    {m.pricePerTooth ? `+${formatMoney(m.pricePerTooth)} per tooth` : 'Included'}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="design-heading">
        <h2 id="design-heading">Design</h2>
        {est.frontCount === 0 && <p className="hint hint--tight">Back teeth only: “Plain polished” fits best.</p>}
        <div className="filters">
          <div className="filter-chips" role="group" aria-label="Filter by style">
            <button
              type="button"
              className={`chip${lineFilter === 'all' ? ' is-on' : ''}`}
              aria-pressed={lineFilter === 'all'}
              onClick={() => setLineFilter('all')}
            >
              All
            </button>
            {linesWithDesigns.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`chip${lineFilter === p.id ? ' is-on' : ''}`}
                aria-pressed={lineFilter === p.id}
                onClick={() => setLineFilter(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <label className="select">
            <span className="visually-hidden">Filter by artist</span>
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

        {activeLine?.example && (
          <figure className="style-example">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={activeLine.example} alt={`Example of the ${activeLine.name} style`} loading="lazy" />
            <figcaption>
              <strong>{activeLine.name}</strong> {activeLine.description}
            </figcaption>
          </figure>
        )}

        {designs.length === 0 ? (
          <p className="hint">No designs match these filters.</p>
        ) : (
          <div className="design-grid" role="radiogroup" aria-labelledby="design-heading">
            {designs.map((d) => {
              const artist = findArtist(d.artistId);
              const line = findProductLine(d.productLineId);
              const checked = choices.designId === d.id;
              return (
                <label key={d.id} className={`design${checked ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="design"
                    value={d.id}
                    checked={checked}
                    onChange={() => setDesign(d.id)}
                    className="visually-hidden"
                  />
                  <DesignArt design={d} />
                  <span className="design__body">
                    {line && <span className="design__line">{line.name}</span>}
                    <span className="design__name">{d.name}</span>
                    <span className="design__artist">by {artist ? artist.name : 'Unknown artist'}</span>
                    <span className="design__premium">{d.premium ? `+${formatMoney(d.premium)}` : 'No extra charge'}</span>
                  </span>
                  {checked && <span className="design__check" aria-hidden="true">✓</span>}
                </label>
              );
            })}
          </div>
        )}
      </section>

      </div>

      <div className="pricebar">
        <EstimateStrip est={est} />
        <button
          type="button"
          className="btn btn--primary btn--block"
          disabled={!est.isComplete}
          onClick={() => router.push('/grillz-builder/confirm')}
        >
          {missing.length ? `Choose ${missing.join(' and ')}` : 'Next: review'}
        </button>
      </div>
    </div>
  );
}
