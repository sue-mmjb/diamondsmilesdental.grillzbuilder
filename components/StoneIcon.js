// Small tooth drawing showing a stone setting: plain, one stone, a line, a halo
// or full pave. Used on the Diamonds tab (option cards and the tooth picker).

const TOOTH_PATH = 'M6 4Q16 1 26 4L27 28Q27 33 22 33H10Q5 33 5 28Z';

const dots = (xs, y, r) => xs.map((x) => [x, y, r]);

const STONE_DOTS = {
  none: [],
  single: [[16, 18.5, 3.6]],
  line: dots([9.6, 13.9, 18.1, 22.4], 19, 1.9),
  halo: [
    ...dots([10, 14, 18, 22], 8, 1.5),
    ...dots([10, 14, 18, 22], 28, 1.5),
    ...[13, 18, 23].flatMap((y) => [
      [10, y, 1.5],
      [22, y, 1.5],
    ]),
  ],
  pave: [8, 12, 16, 20, 24, 28].flatMap((y, row) =>
    row % 2 ? dots([12, 16, 20], y, 1.5) : dots([10, 14, 18, 22], y, 1.5),
  ),
};

// lower: draw it upside down, as bottom teeth sit on the model
export default function StoneIcon({ pattern = 'none', color = '#D4AF37', lower = false }) {
  return (
    <svg viewBox="0 0 32 36" className={`stone-icon${lower ? ' stone-icon--lower' : ''}`} aria-hidden="true">
      <path d={TOOTH_PATH} fill={color} />
      {(STONE_DOTS[pattern] || []).map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
      ))}
    </svg>
  );
}
