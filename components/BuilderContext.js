'use client';

// Keeps the customer's choices while they move between the four screens.
// Choices are also kept in the browser tab (sessionStorage) so a refresh
// does not lose them. Photos are kept in memory only.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cleanTeeth } from '@/lib/teeth';
import { estimate, findDesign, findMetal } from '@/lib/pricing';

const STORAGE_KEY = 'ds-grillz-builder-v1';

const EMPTY_CONTACT = {
  name: '',
  phone: '',
  email: '',
  preferredContact: 'text',
  notes: '',
};

const EMPTY_CHOICES = {
  teeth: [],
  metalId: null,
  designId: null,
  contact: EMPTY_CONTACT,
  consents: { estimateUnderstood: false, contactAllowed: false },
};

const BuilderContext = createContext(null);

function sanitize(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  return {
    teeth: cleanTeeth(s.teeth),
    metalId: findMetal(s.metalId) ? s.metalId : null,
    designId: findDesign(s.designId) ? s.designId : null,
    contact: { ...EMPTY_CONTACT, ...(s.contact || {}) },
    consents: { ...EMPTY_CHOICES.consents, ...(s.consents || {}) },
  };
}

export function BuilderProvider({ children }) {
  const [choices, setChoices] = useState(EMPTY_CHOICES);
  const [lastOrder, setLastOrder] = useState(null);
  const [photos, setPhotos] = useState({}); // view -> { blob, url, name }
  const [hydrated, setHydrated] = useState(false);
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Load saved choices once, in the browser.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setChoices(sanitize(parsed.choices));
        setLastOrder(parsed.lastOrder || null);
      }
    } catch {
      // Storage blocked or corrupt: start fresh.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ choices, lastOrder }));
    } catch {
      // Ignore: the builder still works without storage.
    }
  }, [choices, lastOrder, hydrated]);

  // Free photo previews when the builder closes.
  useEffect(() => () => {
    Object.values(photosRef.current).forEach((p) => p?.url && URL.revokeObjectURL(p.url));
  }, []);

  const toggleTooth = useCallback((number) => {
    setChoices((c) => {
      const has = c.teeth.includes(number);
      const teeth = has ? c.teeth.filter((n) => n !== number) : [...c.teeth, number];
      return { ...c, teeth: cleanTeeth(teeth) };
    });
  }, []);

  const applyPreset = useCallback((preset, archTeeth) => {
    setChoices((c) => {
      const archNumbers = new Set(archTeeth.map((t) => t.number));
      const others = c.teeth.filter((n) => !archNumbers.has(n));
      return { ...c, teeth: cleanTeeth([...others, ...preset.numbers]) };
    });
  }, []);

  const clearTeeth = useCallback(() => setChoices((c) => ({ ...c, teeth: [] })), []);
  const setMetal = useCallback((metalId) => setChoices((c) => ({ ...c, metalId })), []);
  const setDesign = useCallback((designId) => setChoices((c) => ({ ...c, designId })), []);
  const updateContact = useCallback(
    (field, value) => setChoices((c) => ({ ...c, contact: { ...c.contact, [field]: value } })),
    [],
  );
  const setConsent = useCallback(
    (field, value) => setChoices((c) => ({ ...c, consents: { ...c.consents, [field]: value } })),
    [],
  );

  const setPhoto = useCallback((view, photo) => {
    setPhotos((p) => {
      if (p[view]?.url) URL.revokeObjectURL(p[view].url);
      const next = { ...p };
      if (photo) next[view] = photo;
      else delete next[view];
      return next;
    });
  }, []);

  const completeOrder = useCallback((order) => {
    setLastOrder(order);
    setChoices(EMPTY_CHOICES);
    setPhotos((p) => {
      Object.values(p).forEach((ph) => ph?.url && URL.revokeObjectURL(ph.url));
      return {};
    });
  }, []);

  const startOver = useCallback(() => {
    setLastOrder(null);
    setChoices(EMPTY_CHOICES);
  }, []);

  const est = useMemo(
    () => estimate({ teeth: choices.teeth, metalId: choices.metalId, designId: choices.designId }),
    [choices.teeth, choices.metalId, choices.designId],
  );

  const value = {
    hydrated,
    choices,
    est,
    photos,
    lastOrder,
    toggleTooth,
    applyPreset,
    clearTeeth,
    setMetal,
    setDesign,
    updateContact,
    setConsent,
    setPhoto,
    completeOrder,
    startOver,
  };

  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>;
}

export function useBuilder() {
  const ctx = useContext(BuilderContext);
  if (!ctx) throw new Error('useBuilder must be used inside BuilderProvider');
  return ctx;
}
