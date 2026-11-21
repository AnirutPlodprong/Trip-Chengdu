import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { deleteRental, updateRental, type SaveRentalInput } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const db = requireDb();
    const { id } = await context.params;
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const rental = await updateRental(db, id, body as unknown as SaveRentalInput);
    return NextResponse.json({ rental });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const db = requireDb();
    const { id } = await context.params;
    await deleteRental(db, id);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
