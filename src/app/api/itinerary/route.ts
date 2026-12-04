import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { updateItineraryState } from '@/lib/tripRepository';
import type { ItineraryState } from '@/types/trip';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request) {
  try {
    const db = requireDb();
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const itinerary = await updateItineraryState(db, body as Partial<ItineraryState>);
    return NextResponse.json({ itinerary });
  } catch (err) {
    return handleApiError(err);
  }
}
