import { NextResponse } from 'next/server';
import { DatabaseUnavailableError } from '@/lib/db';

/** HTTP error with explicit status code for API route handlers. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/** Safely parses a JSON request body or throws a 400 `HttpError`. */
export async function parseJsonBody<T extends Record<string, unknown>>(
  request: Request,
): Promise<T> {
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(400, 'รูปแบบข้อมูล JSON ไม่ถูกต้อง');
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'ไม่สามารถอ่านข้อมูล JSON ได้');
  }
}

/** Formats route exceptions into structured JSON responses without leaking internals. */
export function handleApiError(err: unknown): NextResponse {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof DatabaseUnavailableError) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }
  console.error('[Trip API Error]', err);
  return NextResponse.json(
    { error: 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล กรุณาลองใหม่อีกครั้ง' },
    { status: 500 },
  );
}
