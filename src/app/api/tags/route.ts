import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/apiHelpers';
import { requireDb } from '@/lib/db';
import { createTag } from '@/lib/tripRepository';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const db = requireDb();
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const result = await createTag(db, {
      id: typeof body.id === 'string' ? body.id : undefined,
      name: typeof body.name === 'string' ? body.name : '',
      colorId: typeof body.colorId === 'string' ? body.colorId : undefined,
    });
    return NextResponse.json(result, { status: result.created ? 201 : 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
