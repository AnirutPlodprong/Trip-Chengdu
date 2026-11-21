import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { deleteTag, updateTag } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const db = requireDb();
    const { id } = await context.params;
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const tag = await updateTag(db, id, {
      name: typeof body.name === 'string' ? body.name : '',
      colorId: typeof body.colorId === 'string' ? body.colorId : 'slate',
    });
    return NextResponse.json({ tag });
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
    await deleteTag(db, id);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
