import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/apiHelpers';
import { tryGetDb } from '@/lib/db';
import { getFullTripState } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = tryGetDb();
    if (!db) {
      return NextResponse.json(
        { mode: 'local', state: null },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    const state = await getFullTripState(db);
    return NextResponse.json(
      { mode: 'database', state },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleApiError(err);
  }
}
