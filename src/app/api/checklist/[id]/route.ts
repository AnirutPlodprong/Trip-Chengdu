import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { toggleChecklistItem } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const db = requireDb();
    const { id } = await context.params;
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const item = await toggleChecklistItem(db, id, Boolean(body.done));
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
