'use client';

// Guided photo step on the booking page: the customer sends photos of their
// teeth (front, left, right, top and bottom) with the request. Optional, and
// always on show so it is not missed. Uses the phone's normal photo picker
// (camera or library). No live camera.

import { useState } from 'react';
import { useBuilder } from '@/components/BuilderContext';
import { MAX_PHOTO_BYTES, PHOTO_VIEWS } from '@/lib/photos';

// Make large phone photos smaller before upload. Falls back to the original.
async function shrinkImage(file, maxSide = 1600) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    if (bitmap.close) bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (blob) return blob;
  } catch {
    // Some formats (for example HEIC on some browsers) cannot be resized here.
  }
  if (!file.type && /\.(heic|heif)$/i.test(file.name)) {
    return new Blob([file], { type: 'image/heic' });
  }
  return file;
}

export default function PhotoSteps() {
  const { photos, setPhoto } = useBuilder();
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(null);
  const added = Object.keys(photos).length;

  async function onPick(view, e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
      setErrors((x) => ({ ...x, [view]: 'Please choose a photo.' }));
      return;
    }
    setBusy(view);
    const blob = await shrinkImage(file);
    setBusy(null);
    if (blob.size > MAX_PHOTO_BYTES) {
      setErrors((x) => ({ ...x, [view]: 'This photo is too large. Please try another.' }));
      return;
    }
    setErrors((x) => ({ ...x, [view]: undefined }));
    setPhoto(view, { blob, url: URL.createObjectURL(blob), name: file.name });
  }

  return (
    <section className="photos" aria-labelledby="photos-heading">
      <div className="photos__head">
        <h3 id="photos-heading">
          Send photos of your teeth <span className="optional">optional</span>
        </h3>
        <span className="photos__count" aria-label={`${added} of 5 photos added`}>
          {added}/5
        </span>
      </div>
      <p className="hint">
        Five quick photos help the clinic prepare for your fitting. Use good light and hold the phone at mouth
        height.
      </p>
      <ol className="photo-list">
        {PHOTO_VIEWS.map((v, i) => {
          const photo = photos[v.id];
          const inputId = `photo-${v.id}`;
          return (
            <li key={v.id} className={`photo${photo ? ' has-photo' : ''}`}>
              <div className="photo__thumb">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo.url} alt={`${v.label} photo`} />
                ) : (
                  <span aria-hidden="true">{i + 1}</span>
                )}
              </div>
              <div className="photo__text">
                <span className="photo__label">{v.label}</span>
                <span className="photo__tip">{v.tip}</span>
                {errors[v.id] && <span className="field__error">{errors[v.id]}</span>}
                <span className="photo__actions">
                  <label htmlFor={inputId} className="chip">
                    {busy === v.id ? 'Adding…' : photo ? 'Replace' : 'Add photo'}
                  </label>
                  <input
                    id={inputId}
                    type="file"
                    accept="image/*,.heic,.heif"
                    className="visually-hidden"
                    onChange={(e) => onPick(v.id, e)}
                  />
                  {photo && (
                    <button type="button" className="chip chip--ghost" onClick={() => setPhoto(v.id, null)}>
                      Remove
                    </button>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
