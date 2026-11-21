import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { toggleHotelTag } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const db = requireDb();
    const { id } = await context.params;
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const result = await toggleHotelTag(db, id, {
      tagId: typeof body.tagId === 'string' ? body.tagId : undefined,
      tagName: typeof body.tagName === 'string' ? body.tagName : undefined,
      attached: typeof body.attached === 'boolean' ? body.attached : undefined,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
