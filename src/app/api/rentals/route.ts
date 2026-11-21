import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { createRental, type SaveRentalInput } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const db = requireDb();
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const rental = await createRental(db, body as unknown as SaveRentalInput);
    return NextResponse.json({ rental }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
