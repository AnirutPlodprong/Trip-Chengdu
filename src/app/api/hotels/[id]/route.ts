import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { deleteHotel, updateHotel, type SaveHotelInput } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const db = requireDb();
    const { id } = await context.params;
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const hotel = await updateHotel(
      db,
      id,
      body as Partial<SaveHotelInput> & { starred?: boolean },
    );
    return NextResponse.json({ hotel });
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
    await deleteHotel(db, id);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
