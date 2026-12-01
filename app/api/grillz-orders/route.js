// Receives a fitting request from screen 3 and saves it as one order record.

import { NextResponse } from 'next/server';
import { createOrder } from '@/lib/orders';
import { PHOTO_VIEW_IDS } from '@/lib/photos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (message, errors) => NextResponse.json({ ok: false, message, errors }, { status: 400 });

export async function POST(request) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return bad('The request could not be read.');
  }

  let input;
  try {
    input = JSON.parse(String(form.get('order') || ''));
  } catch {
    return bad('The request could not be read.');
  }

  const photoEntries = [];
  for (const view of PHOTO_VIEW_IDS) {
    const file = form.get(`photo_${view}`);
    if (file && typeof file === 'object' && typeof file.arrayBuffer === 'function' && file.size > 0) {
      photoEntries.push({ view, file });
    }
  }

  try {
    const result = await createOrder(input, photoEntries);
    if (!result.ok) {
      const photoProblem = Object.keys(result.errors).some((k) => k.startsWith('photo_'));
      return bad(
        photoProblem
          ? 'One of your photos could not be used. Please remove it or choose another, then try again.'
          : 'Please check the highlighted details.',
        result.errors,
      );
    }
    if (result.preview) {
      console.log(`[grillz-builder] Preview request ${result.orderId} (not stored)`);
    } else {
      console.log(`[grillz-builder] New order ${result.orderId} saved to ${result.recordPath}`);
    }
    return NextResponse.json({
      ok: true,
      orderId: result.orderId,
      estimateTotal: result.estimateTotal,
      preview: Boolean(result.preview),
    });
  } catch (err) {
    console.error('[grillz-builder] Could not save order:', err);
    return NextResponse.json(
      { ok: false, message: 'Sorry, your request could not be saved. Please try again or call the clinic.' },
      { status: 500 },
    );
  }
}
