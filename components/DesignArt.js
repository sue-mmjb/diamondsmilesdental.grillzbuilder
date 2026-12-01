// Neutral placeholder artwork for designs that have no real image yet.
// It is a plain geometric pattern on purpose, so nobody mistakes it for a
// product photo. Add a real image in data/catalog.js to replace it.

const INK = {
  'gen1-full-diamond': '#C9A24A',
  'gen2-hybrid': '#D9DDE3',
  'gen3-open-face': '#B8BEC4',
  'plain-caps': '#8A9198',
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function Pattern({ kind, ink }) {
  const common = { stroke: ink, fill: 'none', strokeWidth: 1.4 };
  switch (kind) {
    case 0: // diagonal lines
      return Array.from({ length: 14 }, (_, i) => (
        <line key={i} x1={i * 10 - 40} y1="0" x2={i * 10 + 60} y2="100" {...common} />
      ));
    case 1: // dot grid
      return Array.from({ length: 49 }, (_, i) => (
        <circle key={i} cx={14 + (i % 7) * 12} cy={14 + Math.floor(i / 7) * 12} r="2.2" fill={ink} />
      ));
    case 2: // diamond lattice
      return Array.from({ length: 25 }, (_, i) => {
        const cx = 10 + (i % 5) * 20;
        const cy = 10 + Math.floor(i / 5) * 20;
        return <path key={i} d={`M ${cx} ${cy - 8} L ${cx + 8} ${cy} L ${cx} ${cy + 8} L ${cx - 8} ${cy} Z`} {...common} />;
      });
    case 3: // rings
      return Array.from({ length: 7 }, (_, i) => <circle key={i} cx="50" cy="50" r={6 + i * 7} {...common} />);
    case 4: // chevrons
      return Array.from({ length: 9 }, (_, i) => (
        <polyline key={i} points={`0,${i * 12 - 4} 50,${i * 12 + 14} 100,${i * 12 - 4}`} {...common} />
      ));
    default: // waves
      return Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M 0 ${12 + i * 11} Q 25 ${4 + i * 11} 50 ${12 + i * 11} T 100 ${12 + i * 11}`} {...common} />
      ));
  }
}

export default function DesignArt({ design }) {
  if (design.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="design-art" src={design.image} alt={design.name} loading="lazy" />;
  }
  const kind = hash(design.id) % 6;
  const ink = INK[design.productLineId] || '#6B6B6B';
  return (
    <div className="design-art design-art--placeholder">
      <svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width="100" height="100" fill="#0D1012" />
        <g opacity="0.5">
          <Pattern kind={kind} ink={ink} />
        </g>
      </svg>
      <span className="design-art__tag">Placeholder art</span>
    </div>
  );
}
