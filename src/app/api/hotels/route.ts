import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { createHotel, type SaveHotelInput } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const db = requireDb();
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const hotel = await createHotel(db, body as unknown as SaveHotelInput);
    return NextResponse.json({ hotel }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
