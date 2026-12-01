// Server only: checks an incoming request, saves one order record (and any
// photos) to the orders folder, and optionally forwards it to a webhook.

import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import catalog from '@/data/catalog';
import { TOOTH_BY_NUMBER, cleanTeeth, countByArch } from '@/lib/teeth';
import {
  cleanDiamonds,
  estimate,
  findArtist,
  findDesign,
  findDiamondOption,
  findMetal,
  findProductLine,
  isPlainCapTooth,
} from '@/lib/pricing';
import { validateContact } from '@/lib/validate';
import { MAX_PHOTO_BYTES, PHOTO_VIEW_IDS } from '@/lib/photos';

const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O or 1/I

// Preview mode: on a hosted preview (Vercel) without a webhook there is nowhere to
// keep orders, so requests are checked and given a reference but not stored or sent.
// Set PREVIEW_MODE=1 to force it, or PREVIEW_MODE=0 to turn it off.
export function isPreviewMode() {
  if (process.env.PREVIEW_MODE === '1') return true;
  if (process.env.PREVIEW_MODE === '0') return false;
  return process.env.VERCEL === '1' && !process.env.ORDER_WEBHOOK_URL;
}

export function ordersDir() {
  return process.env.ORDERS_DIR ? path.resolve(process.env.ORDERS_DIR) : path.join(process.cwd(), 'orders');
}

function newOrderId(now = new Date()) {
  // Date on the computer running the site, e.g. 20261202.
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const bytes = randomBytes(6);
  let suffix = '';
  for (const b of bytes) suffix += ID_ALPHABET[b % ID_ALPHABET.length];
  return `GZ-${date}-${suffix}`;
}

const PHOTO_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif',
};

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

// Plain characters only, so the record reads correctly in any text viewer.
const plain = (s) =>
  s == null ? s : String(s).replace(/·/g, '-').replace(/×/g, 'x').replace(/—/g, '-').replace(/é/g, 'e');

const CLINIC_TIMEZONE = process.env.CLINIC_TIMEZONE || 'America/Chicago';

function localTime(date) {
  try {
    return `${date.toLocaleString('en-US', { timeZone: CLINIC_TIMEZONE, dateStyle: 'medium', timeStyle: 'short' })} (${CLINIC_TIMEZONE})`;
  } catch {
    return date.toISOString();
  }
}

export function checkOrderInput(input, photoEntries = []) {
  const errors = {};
  const teeth = cleanTeeth(input?.teeth);
  if (!teeth.length) errors.teeth = 'No teeth selected.';
  if (!findMetal(input?.metalId)) errors.metalId = 'Unknown metal.';
  if (!findDesign(input?.designId)) errors.designId = 'Unknown design.';
  // Stones: { toothNumber: optionId }. Every entry must be a known setting on a
  // picked tooth that can take stones ("none" entries are simply ignored).
  const rawDiamonds = input?.diamonds && typeof input.diamonds === 'object' ? input.diamonds : {};
  const diamonds = cleanDiamonds(rawDiamonds, teeth);
  const asked = Object.values(rawDiamonds).filter((id) => findDiamondOption(id)?.pattern !== 'none');
  if (asked.length !== Object.keys(diamonds).length) errors.diamonds = 'Unknown stone choice.';
  Object.assign(errors, validateContact(input?.contact || {}, input?.consents || {}));

  for (const { view, file } of photoEntries) {
    if (!PHOTO_VIEW_IDS.includes(view)) errors[`photo_${view}`] = 'Unknown photo.';
    else if (!PHOTO_TYPES[file.type]) errors[`photo_${view}`] = 'Photos must be JPG, PNG, WEBP or HEIC.';
    else if (file.size > MAX_PHOTO_BYTES) errors[`photo_${view}`] = 'Photo is too large.';
  }
  return { errors, teeth, diamonds };
}

async function sendToWebhook(record) {
  const url = process.env.ORDER_WEBHOOK_URL;
  if (!url) return { status: 'not configured' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(8000),
    });
    return { status: res.ok ? 'sent' : `failed (HTTP ${res.status})`, at: new Date().toISOString() };
  } catch (err) {
    return { status: `failed (${err?.name === 'TimeoutError' ? 'timed out' : 'could not connect'})`, at: new Date().toISOString() };
  }
}

export async function createOrder(input, photoEntries = []) {
  const { errors, teeth, diamonds } = checkOrderInput(input, photoEntries);
  if (Object.keys(errors).length) return { ok: false, errors };

  const metal = findMetal(input.metalId);
  const design = findDesign(input.designId);
  const artist = findArtist(design.artistId);
  const line = findProductLine(design.productLineId);
  const est = estimate({ teeth, metalId: metal.id, designId: design.id, diamonds });
  const contact = input.contact;
  const now = new Date();

  if (isPreviewMode()) {
    // Nothing is stored or sent, and no personal details are logged.
    return { ok: true, orderId: newOrderId(now), estimateTotal: est.total, preview: true };
  }

  const dir = ordersDir();
  await mkdir(dir, { recursive: true });

  // Reserve a unique order ID: the "wx" flag fails if the file already exists.
  let orderId;
  let recordPath;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    orderId = newOrderId(now);
    recordPath = path.join(dir, `${orderId}.json`);
    try {
      await writeFile(recordPath, '{}', { flag: 'wx' });
      break;
    } catch (err) {
      if (err.code !== 'EEXIST' || attempt === 4) throw err;
    }
  }

  // Save photos next to the record.
  const photos = [];
  if (photoEntries.length) {
    const photoDir = path.join(dir, 'photos', orderId);
    await mkdir(photoDir, { recursive: true });
    for (const { view, file } of photoEntries) {
      const fileName = `${view}${PHOTO_TYPES[file.type]}`;
      await writeFile(path.join(photoDir, fileName), Buffer.from(await file.arrayBuffer()));
      photos.push({ view, file: `photos/${orderId}/${fileName}`, bytes: file.size });
    }
  }

  const archCounts = countByArch(teeth);
  const record = {
    orderId,
    createdAt: now.toISOString(),
    createdAtClinicTime: localTime(now),
    status: 'New - waiting for clinic review',
    type: 'Grillz fitting request (no payment taken)',

    selection: {
      teeth: {
        count: teeth.length,
        upperCount: archCounts.upper,
        lowerCount: archCounts.lower,
        universalNumbers: teeth,
        list: teeth.map((n) => ({
          number: n,
          name: TOOTH_BY_NUMBER[n].name,
          finish: isPlainCapTooth(n) ? 'plain metal cap' : 'design',
          stones: plain(findDiamondOption(diamonds[n] || 'none')?.name || 'No stones'),
        })),
      },
      diamonds: {
        teethWithStones: Object.keys(diamonds).length,
        list: teeth
          .filter((n) => diamonds[n])
          .map((n) => ({
            number: n,
            name: TOOTH_BY_NUMBER[n].name,
            optionId: diamonds[n],
            optionName: plain(findDiamondOption(diamonds[n]).name),
          })),
      },
      metalId: metal.id,
      metalName: metal.name,
      designId: design.id,
      designName: design.name,
      artistId: artist ? artist.id : design.artistId,
      artistName: artist ? artist.name : null,
      productLineId: line ? line.id : design.productLineId,
      productLineName: line ? `${line.label} - ${line.name}` : null,
    },

    estimate: {
      isFinalQuote: false,
      note: 'Estimate only. Final price and fit are confirmed after a dentist scan at the fitting.',
      currency: est.currency,
      lines: est.lines.map((l) => ({ item: plain(l.label), detail: plain(l.detail), amount: l.amount })),
      total: est.total,
      totalShownToCustomer: Number.isFinite(input.estimateShownToCustomer) ? input.estimateShownToCustomer : null,
      catalogVersion: catalog.catalogVersion,
    },

    customer: {
      name: clean(contact.name, 100),
      phone: clean(contact.phone, 40),
      email: clean(contact.email, 200),
      preferredContact: ['text', 'call', 'email'].includes(contact.preferredContact) ? contact.preferredContact : 'text',
      notes: clean(contact.notes, 1000),
    },

    consents: {
      understandsEstimateNotFinalQuote: true,
      agreesToBeContacted: true,
      recordedAt: now.toISOString(),
    },

    photos,
    paymentTaken: false,
  };

  await writeFile(recordPath, JSON.stringify(record, null, 2));

  // Optional webhook. The order is already saved, so a failure here loses nothing.
  if (process.env.ORDER_WEBHOOK_URL) {
    record.webhook = await sendToWebhook(record);
    await writeFile(recordPath, JSON.stringify(record, null, 2));
  }

  return { ok: true, orderId, estimateTotal: est.total, recordPath };
}
