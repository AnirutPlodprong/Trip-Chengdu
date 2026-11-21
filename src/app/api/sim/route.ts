import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { updateSimConfig } from '@/lib/tripRepository';
import type { SimConfig } from '@/types/trip';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    const db = requireDb();
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const sim = await updateSimConfig(db, body as Partial<SimConfig>);
    return NextResponse.json({ sim });
  } catch (err) {
    return handleApiError(err);
  }
}
