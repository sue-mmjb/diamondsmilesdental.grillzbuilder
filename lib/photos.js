// The five optional smile photos, in the order customers are asked for them.
export const PHOTO_VIEWS = [
  { id: 'front', label: 'Front', tip: 'Smile wide with your teeth together, facing the camera.' },
  { id: 'left', label: 'Left side', tip: 'Turn your head to your right so your left-side teeth show.' },
  { id: 'right', label: 'Right side', tip: 'Turn your head to your left so your right-side teeth show.' },
  { id: 'upper', label: 'Top teeth', tip: 'Tilt your head back and open wide to show your top teeth.' },
  { id: 'lower', label: 'Bottom teeth', tip: 'Tilt your chin down and open wide to show your bottom teeth.' },
];

export const PHOTO_VIEW_IDS = PHOTO_VIEWS.map((v) => v.id);
export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
