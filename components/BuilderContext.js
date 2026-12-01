'use client';

// Keeps the customer's choices while they move between the four screens.
// Choices are also kept in the browser tab (sessionStorage) so a refresh
// does not lose them. Photos are kept in memory only.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cleanTeeth } from '@/lib/teeth';
import { canSetStones, cleanDiamonds, estimate, findDesign, findDiamondOption, findMetal } from '@/lib/pricing';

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
  diamonds: {}, // { toothNumber: diamond option id }, only teeth with stones
  contact: EMPTY_CONTACT,
  consents: { estimateUnderstood: false, contactAllowed: false },
};

const BuilderContext = createContext(null);

function sanitize(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const teeth = cleanTeeth(s.teeth);
  return {
    teeth,
    diamonds: cleanDiamonds(s.diamonds, teeth),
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

  // Undo: remember the design (teeth, metal, stones, design) before each change.
  const choicesRef = useRef(choices);
  useEffect(() => {
    choicesRef.current = choices;
  }, [choices]);
  const historyRef = useRef([]);
  const [historySize, setHistorySize] = useState(0);
  const remember = useCallback(() => {
    const c = choicesRef.current;
    historyRef.current = [...historyRef.current.slice(-49), { teeth: c.teeth, diamonds: c.diamonds, metalId: c.metalId, designId: c.designId }];
    setHistorySize(historyRef.current.length);
  }, []);
  const forget = useCallback(() => {
    historyRef.current = [];
    setHistorySize(0);
  }, []);
  const undo = useCallback(() => {
    const last = historyRef.current.pop();
    setHistorySize(historyRef.current.length);
    if (last) setChoices((c) => ({ ...c, ...last }));
  }, []);

  const toggleTooth = useCallback((number) => {
    remember();
    setChoices((c) => {
      const has = c.teeth.includes(number);
      const teeth = cleanTeeth(has ? c.teeth.filter((n) => n !== number) : [...c.teeth, number]);
      return { ...c, teeth, diamonds: cleanDiamonds(c.diamonds, teeth) };
    });
  }, [remember]);

  const applyPreset = useCallback((preset, archTeeth) => {
    remember();
    setChoices((c) => {
      const archNumbers = new Set(archTeeth.map((t) => t.number));
      const others = c.teeth.filter((n) => !archNumbers.has(n));
      const teeth = cleanTeeth([...others, ...preset.numbers]);
      return { ...c, teeth, diamonds: cleanDiamonds(c.diamonds, teeth) };
    });
  }, [remember]);

  const clearTeeth = useCallback(() => {
    remember();
    setChoices((c) => ({ ...c, teeth: [], diamonds: {} }));
  }, [remember]);
  // Clear the whole design (teeth, stones, metal and design); Undo brings it back.
  const clearAll = useCallback(() => {
    remember();
    setChoices((c) => ({ ...c, teeth: [], diamonds: {}, metalId: null, designId: null }));
  }, [remember]);
  const setMetal = useCallback(
    (metalId) => {
      if (choicesRef.current.metalId === metalId) return;
      remember();
      setChoices((c) => ({ ...c, metalId }));
    },
    [remember],
  );
  const setDesign = useCallback(
    (designId) => {
      if (choicesRef.current.designId === designId) return;
      remember();
      setChoices((c) => ({ ...c, designId }));
    },
    [remember],
  );
  // Set the stones on some picked teeth (all of them, or one). "none" removes them.
  const setToothDiamonds = useCallback(
    (numbers, optionId) => {
      const option = findDiamondOption(optionId);
      if (!option) return;
      const c0 = choicesRef.current;
      const targets = numbers.filter((n) => c0.teeth.includes(n) && canSetStones(n));
      const want = option.pattern === 'none' ? undefined : option.id;
      if (!targets.length || targets.every((n) => c0.diamonds[n] === want)) return;
      remember();
      setChoices((c) => {
        const diamonds = { ...c.diamonds };
        targets.forEach((n) => {
          if (want) diamonds[n] = want;
          else delete diamonds[n];
        });
        return { ...c, diamonds: cleanDiamonds(diamonds, c.teeth) };
      });
    },
    [remember],
  );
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
    forget();
    setLastOrder(order);
    setChoices(EMPTY_CHOICES);
    setPhotos((p) => {
      Object.values(p).forEach((ph) => ph?.url && URL.revokeObjectURL(ph.url));
      return {};
    });
  }, [forget]);

  const startOver = useCallback(() => {
    forget();
    setLastOrder(null);
    setChoices(EMPTY_CHOICES);
  }, [forget]);

  const est = useMemo(
    () =>
      estimate({
        teeth: choices.teeth,
        metalId: choices.metalId,
        designId: choices.designId,
        diamonds: choices.diamonds,
      }),
    [choices.teeth, choices.metalId, choices.designId, choices.diamonds],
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
    clearAll,
    undo,
    canUndo: historySize > 0,
    setMetal,
    setDesign,
    setToothDiamonds,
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
