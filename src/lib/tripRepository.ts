import crypto from 'node:crypto';
import type { DatabaseConnection } from '@netlify/database';
import { DEFAULT_ITINERARY, DEFAULT_SIM, TAG_COLOR_PALETTE } from '@/data/tripDefaults';
import { HttpError } from '@/lib/apiHelpers';
import { withTransaction, type DbQueryClient } from '@/lib/db';
import { computeHotelStatus, safeExternalUrl, safeImageSrc } from '@/lib/tripUtils';
import type {
  ChecklistItem,
  CurrencyCode,
  HotelItem,
  ItineraryCategory,
  ItineraryDay,
  ItineraryPeriod,
  ItineraryPlace,
  ItineraryScheduledItem,
  ItineraryState,
  ItineraryZone,
  RentalItem,
  RentalPricingUnit,
  SimConfig,
  TagItem,
  TripState,
} from '@/types/trip';

const MAX_PHOTO_DATA_URL_CHARS = 2_000_000;

interface TagRow {
  id: string;
  name: string;
  color_id: string;
  sort_order: number;
}

interface HotelRow {
  id: string;
  sort_order: number;
  name: string;
  location: string;
  map_query: string;
  map_url: string;
  price_min: number | null;
  price_max: number | null;
  price_note: string;
  status: HotelItem['status'];
  booking_url: string;
  photos: unknown;
  map_image: string | null;
  starred: boolean;
  is_custom: boolean;
}

interface HotelTagRow {
  hotel_id: string;
  tag_id: string;
}

interface RentalRow {
  id: string;
  sort_order: number;
  name: string;
  badge: string;
  color: string;
  soft: string;
  vehicle: string;
  currency: string;
  pricing_unit: string;
  daily_rate: string | number;
  package_label: string;
  route: string;
  hours: string;
  fuel_included: string;
  toll_included: string;
  driver_included: string;
  notes: string;
  link: string;
}

interface ChecklistRow {
  id: string;
  sort_order: number;
  text: string;
  done: boolean;
}

interface SettingRow {
  value: unknown;
}

export interface SaveHotelInput {
  id?: string;
  name: string;
  location: string;
  mapUrl?: string;
  priceMin?: number | null;
  priceMax?: number | null;
  priceNote?: string;
  bookingUrl?: string;
  photos?: string[];
  tags?: string[];
}

export interface SaveRentalInput {
  id?: string;
  name: string;
  vehicle?: string;
  currency?: CurrencyCode;
  pricingUnit?: RentalPricingUnit;
  dailyRate: number;
  hours?: string;
  route?: string;
  fuelIncluded?: string;
  tollIncluded?: string;
  driverIncluded?: string;
  notes?: string;
  link?: string;
}

function mapTagRow(row: TagRow): TagItem {
  return {
    id: row.id,
    name: row.name,
    colorId: row.color_id || 'slate',
    system: false,
  };
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
}

function mapHotelRow(row: HotelRow, tagIds: string[]): HotelItem {
  return {
    id: row.id,
    order: Number(row.sort_order) || 0,
    name: row.name,
    location: row.location || '',
    mapQuery: row.map_query || '',
    mapUrl: row.map_url || '',
    priceMin: row.price_min === null || row.price_min === undefined ? null : Number(row.price_min),
    priceMax: row.price_max === null || row.price_max === undefined ? null : Number(row.price_max),
    priceNote: row.price_note || '',
    status: row.status,
    bookingUrl: row.booking_url || '',
    photos: normalizeStringArray(row.photos),
    mapImage: row.map_image || null,
    tags: tagIds,
    starred: Boolean(row.starred),
    isCustom: Boolean(row.is_custom),
  };
}

function mapRentalRow(row: RentalRow): RentalItem {
  return {
    id: row.id,
    name: row.name,
    badge: row.badge || '',
    color: row.color || '#0f766e',
    soft: row.soft || '#f0fdfa',
    vehicle: row.vehicle || '',
    currency: row.currency === 'CNY' ? 'CNY' : 'THB',
    pricingUnit: row.pricing_unit === 'per_person' ? 'per_person' : 'per_day',
    dailyRate: Number(row.daily_rate) || 0,
    packageLabel: row.package_label || '',
    route: row.route || '',
    hours: row.hours || '',
    fuelIncluded: row.fuel_included || '',
    tollIncluded: row.toll_included || '',
    driverIncluded: row.driver_included || '',
    notes: row.notes || '',
    link: row.link || '',
  };
}

function normalizePhotosInput(photos: unknown): string[] {
  if (!Array.isArray(photos)) return [];
  const cleaned: string[] = [];
  for (const item of photos) {
    if (typeof item !== 'string') continue;
    const safe = safeImageSrc(item);
    if (!safe) continue;
    if (safe.startsWith('data:image/') && safe.length > MAX_PHOTO_DATA_URL_CHARS) {
      throw new HttpError(413, 'ไฟล์รูปภาพมีขนาดใหญ่เกินไป กรุณาลดขนาดหรือใช้ลิงก์รูปแทน');
    }
    if (!cleaned.includes(safe)) cleaned.push(safe);
  }
  return cleaned;
}

function normalizeNullableInt(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    throw new HttpError(400, 'ราคาต้องเป็นตัวเลขที่ไม่ติดลบ');
  }
  return Math.round(num);
}

function buildDefaultPriceNote(priceMin: number | null, priceMax: number | null): string {
  if (priceMin === null) return 'รอเช็กราคา';
  if (priceMax !== null && priceMax !== priceMin) {
    return `${priceMin.toLocaleString()} – ${priceMax.toLocaleString()} ฿/คืน`;
  }
  return `${priceMin.toLocaleString()} ฿/คืน`;
}

async function replaceHotelTags(
  client: DbQueryClient,
  hotelId: string,
  tagIds: string[],
): Promise<string[]> {
  await client.query('DELETE FROM hotel_tags WHERE hotel_id = $1', [hotelId]);

  const uniqueIds = Array.from(
    new Set(tagIds.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)),
  );
  if (uniqueIds.length === 0) return [];

  const { rows: validRows } = await client.query<{ id: string }>(
    'SELECT id FROM tags WHERE id = ANY($1::text[])',
    [uniqueIds],
  );
  const validSet = new Set(validRows.map((r) => r.id));
  const attached: string[] = [];

  for (let i = 0; i < uniqueIds.length; i += 1) {
    const tagId = uniqueIds[i];
    if (!validSet.has(tagId)) continue;
    await client.query(
      'INSERT INTO hotel_tags (hotel_id, tag_id, sort_order) VALUES ($1, $2, $3) ON CONFLICT (hotel_id, tag_id) DO NOTHING',
      [hotelId, tagId, i + 1],
    );
    attached.push(tagId);
  }
  return attached;
}

async function getHotelTagIds(client: DbQueryClient, hotelId: string): Promise<string[]> {
  const { rows } = await client.query<{ tag_id: string }>(
    'SELECT tag_id FROM hotel_tags WHERE hotel_id = $1 ORDER BY sort_order ASC, created_at ASC',
    [hotelId],
  );
  return rows.map((r) => r.tag_id);
}

async function findOrCreateTag(
  client: DbQueryClient,
  rawName: string,
  preferredColorId?: string,
  preferredId?: string,
): Promise<{ tag: TagItem; created: boolean }> {
  const name = rawName.trim();
  if (!name) {
    throw new HttpError(400, 'กรุณากรอกชื่อ Tag');
  }

  const existing = await client.query<TagRow>(
    'SELECT id, name, color_id, sort_order FROM tags WHERE LOWER(name) = LOWER($1) LIMIT 1',
    [name],
  );
  if (existing.rows.length > 0) {
    return { tag: mapTagRow(existing.rows[0]), created: false };
  }

  const countRes = await client.query<{ total: string; max_order: string }>(
    'SELECT COUNT(*)::text AS total, COALESCE(MAX(sort_order), 0)::text AS max_order FROM tags',
  );
  const totalCount = Number(countRes.rows[0]?.total || 0);
  const nextOrder = Number(countRes.rows[0]?.max_order || 0) + 1;

  const validColor = TAG_COLOR_PALETTE.some((c) => c.id === preferredColorId)
    ? (preferredColorId as string)
    : TAG_COLOR_PALETTE[totalCount % TAG_COLOR_PALETTE.length].id;

  const newId =
    typeof preferredId === 'string' && preferredId.trim().length > 0
      ? preferredId.trim()
      : `tag-${crypto.randomUUID().slice(0, 8)}`;

  const inserted = await client.query<TagRow>(
    'INSERT INTO tags (id, name, color_id, sort_order) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name RETURNING id, name, color_id, sort_order',
    [newId, name, validColor, nextOrder],
  );

  return { tag: mapTagRow(inserted.rows[0]), created: true };
}

/** Loads the complete `TripState` from Postgres. */
export async function getFullTripState(db: DatabaseConnection): Promise<TripState> {
  const [tagRows, hotelRows, hotelTagRows, rentalRows, checklistRows, simRows, itineraryRows] =
    await Promise.all([
      db.sql<TagRow>`SELECT id, name, color_id, sort_order FROM tags ORDER BY sort_order ASC, created_at ASC`,
      db.sql<HotelRow>`
        SELECT id, sort_order, name, location, map_query, map_url, price_min, price_max,
               price_note, status, booking_url, photos, map_image, starred, is_custom
        FROM hotels
        ORDER BY is_custom DESC, CASE WHEN is_custom THEN -sort_order ELSE sort_order END ASC, created_at DESC
      `,
      db.sql<HotelTagRow>`SELECT hotel_id, tag_id FROM hotel_tags ORDER BY sort_order ASC, created_at ASC`,
      db.sql<RentalRow>`
        SELECT id, sort_order, name, badge, color, soft, vehicle, currency, pricing_unit,
               daily_rate, package_label, route, hours, fuel_included, toll_included,
               driver_included, notes, link
        FROM rentals
        ORDER BY sort_order ASC, created_at ASC
      `,
      db.sql<ChecklistRow>`SELECT id, sort_order, text, done FROM checklist_items ORDER BY sort_order ASC`,
      db.sql<SettingRow>`SELECT value FROM trip_settings WHERE key = 'sim' LIMIT 1`,
      db.sql<SettingRow>`SELECT value FROM trip_settings WHERE key = 'itinerary' LIMIT 1`,
    ]);

  const tagsByHotel = new Map<string, string[]>();
  for (const row of hotelTagRows) {
    const list = tagsByHotel.get(row.hotel_id);
    if (list) list.push(row.tag_id);
    else tagsByHotel.set(row.hotel_id, [row.tag_id]);
  }

  const simRaw = (simRows[0]?.value as Partial<SimConfig> | undefined) ?? {};
  const sim: SimConfig = {
    pax: Math.max(1, Number(simRaw.pax) || DEFAULT_SIM.pax),
    days: Math.max(1, Number(simRaw.days) || DEFAULT_SIM.days),
    rate: Math.max(0.1, Number(simRaw.rate) || DEFAULT_SIM.rate),
  };

  const itineraryRaw = itineraryRows[0]?.value as Partial<ItineraryState> | undefined;
  const itinerary: ItineraryState =
    itineraryRaw && Array.isArray(itineraryRaw.places) && Array.isArray(itineraryRaw.days)
      ? sanitizeItineraryState(itineraryRaw)
      : structuredClone(DEFAULT_ITINERARY);

  const checklist: ChecklistItem[] = checklistRows.map((row) => ({
    id: row.id,
    text: row.text,
    done: Boolean(row.done),
  }));

  return {
    tags: tagRows.map(mapTagRow),
    hotels: hotelRows.map((row) => mapHotelRow(row, tagsByHotel.get(row.id) ?? [])),
    rentals: rentalRows.map(mapRentalRow),
    checklist,
    sim,
    itinerary,
  };
}

/** Inserts a new custom hotel and attaches its tags atomically. */
export async function createHotel(
  db: DatabaseConnection,
  input: SaveHotelInput,
): Promise<HotelItem> {
  const name = (input.name || '').trim();
  const location = (input.location || '').trim();
  if (!name || !location) {
    throw new HttpError(400, 'กรุณากรอกชื่อที่พักและทำเลที่ตั้ง');
  }

  const priceMin = normalizeNullableInt(input.priceMin);
  const priceMax = normalizeNullableInt(input.priceMax);
  const finalMin = priceMin ?? priceMax;
  const finalMax = priceMax ?? priceMin;
  if (finalMin !== null && finalMax !== null && finalMax < finalMin) {
    throw new HttpError(400, 'ราคา Max ต้องมากกว่าหรือเท่ากับราคา Min');
  }

  const photos = normalizePhotosInput(input.photos);
  const mapUrl = safeExternalUrl(input.mapUrl);
  const bookingUrl = safeExternalUrl(input.bookingUrl);
  const mapQuery = `${name} ${location}`.trim();
  const priceNote = (input.priceNote || '').trim() || buildDefaultPriceNote(finalMin, finalMax);
  const id =
    typeof input.id === 'string' && input.id.trim().length > 0
      ? input.id.trim()
      : `h-${crypto.randomUUID().slice(0, 8)}`;

  return withTransaction(db, async (client) => {
    const orderRes = await client.query<{ max_order: string }>(
      'SELECT COALESCE(MAX(sort_order), 0)::text AS max_order FROM hotels',
    );
    const nextOrder = Number(orderRes.rows[0]?.max_order || 0) + 1;
    const requestedTags = Array.isArray(input.tags) ? input.tags : [];
    const status = computeHotelStatus(requestedTags, finalMin);

    const inserted = await client.query<HotelRow>(
      `INSERT INTO hotels (
        id, sort_order, name, location, map_query, map_url,
        price_min, price_max, price_note, status, booking_url,
        photos, map_image, starred, is_custom
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, NULL, FALSE, TRUE)
      RETURNING id, sort_order, name, location, map_query, map_url, price_min, price_max,
                price_note, status, booking_url, photos, map_image, starred, is_custom`,
      [
        id,
        nextOrder,
        name,
        location,
        mapQuery,
        mapUrl,
        finalMin,
        finalMax,
        priceNote,
        status,
        bookingUrl,
        JSON.stringify(photos),
      ],
    );

    const attachedTags = await replaceHotelTags(client, id, requestedTags);
    const finalStatus = computeHotelStatus(attachedTags, finalMin);
    if (finalStatus !== status) {
      await client.query('UPDATE hotels SET status = $2 WHERE id = $1', [id, finalStatus]);
      inserted.rows[0].status = finalStatus;
    }

    return mapHotelRow(inserted.rows[0], attachedTags);
  });
}

/** Updates either `starred` alone or full hotel details + tag assignments. */
export async function updateHotel(
  db: DatabaseConnection,
  hotelId: string,
  patch: Partial<SaveHotelInput> & { starred?: boolean },
): Promise<HotelItem> {
  return withTransaction(db, async (client) => {
    const currentRes = await client.query<HotelRow>(
      `SELECT id, sort_order, name, location, map_query, map_url, price_min, price_max,
              price_note, status, booking_url, photos, map_image, starred, is_custom
       FROM hotels WHERE id = $1 LIMIT 1`,
      [hotelId],
    );
    const existing = currentRes.rows[0];
    if (!existing) {
      throw new HttpError(404, 'ไม่พบที่พักที่ต้องการแก้ไข');
    }

    // Star-only toggle avoids touching any other fields edited concurrently by friends
    if (typeof patch.starred === 'boolean' && patch.name === undefined) {
      const updated = await client.query<HotelRow>(
        `UPDATE hotels SET starred = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING id, sort_order, name, location, map_query, map_url, price_min, price_max,
                   price_note, status, booking_url, photos, map_image, starred, is_custom`,
        [hotelId, patch.starred],
      );
      const tagIds = await getHotelTagIds(client, hotelId);
      return mapHotelRow(updated.rows[0], tagIds);
    }

    const name = (patch.name ?? existing.name).trim();
    const location = (patch.location ?? existing.location).trim();
    if (!name || !location) {
      throw new HttpError(400, 'กรุณากรอกชื่อที่พักและทำเลที่ตั้ง');
    }

    const priceMin =
      patch.priceMin !== undefined ? normalizeNullableInt(patch.priceMin) : existing.price_min;
    const priceMax =
      patch.priceMax !== undefined ? normalizeNullableInt(patch.priceMax) : existing.price_max;
    const finalMin = priceMin ?? priceMax;
    const finalMax = priceMax ?? priceMin;
    if (finalMin !== null && finalMax !== null && finalMax < finalMin) {
      throw new HttpError(400, 'ราคา Max ต้องมากกว่าหรือเท่ากับราคา Min');
    }

    const photos =
      patch.photos !== undefined
        ? normalizePhotosInput(patch.photos)
        : normalizeStringArray(existing.photos);
    const mapUrl = patch.mapUrl !== undefined ? safeExternalUrl(patch.mapUrl) : existing.map_url;
    const bookingUrl =
      patch.bookingUrl !== undefined ? safeExternalUrl(patch.bookingUrl) : existing.booking_url;
    const priceNote =
      patch.priceNote !== undefined
        ? patch.priceNote.trim()
        : existing.price_note;
    const mapQuery = `${name} ${location}`.trim();

    const attachedTags =
      patch.tags !== undefined
        ? await replaceHotelTags(client, hotelId, patch.tags)
        : await getHotelTagIds(client, hotelId);

    const status = computeHotelStatus(attachedTags, finalMin);

    const updated = await client.query<HotelRow>(
      `UPDATE hotels
       SET name = $2,
           location = $3,
           map_query = $4,
           map_url = $5,
           price_min = $6,
           price_max = $7,
           price_note = $8,
           status = $9,
           booking_url = $10,
           photos = $11::jsonb,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, sort_order, name, location, map_query, map_url, price_min, price_max,
                 price_note, status, booking_url, photos, map_image, starred, is_custom`,
      [
        hotelId,
        name,
        location,
        mapQuery,
        mapUrl,
        finalMin,
        finalMax,
        priceNote,
        status,
        bookingUrl,
        JSON.stringify(photos),
      ],
    );

    return mapHotelRow(updated.rows[0], attachedTags);
  });
}

/** Deletes a hotel row (cascade removes its `hotel_tags` rows). */
export async function deleteHotel(db: DatabaseConnection, hotelId: string): Promise<void> {
  const deleted = await db.sql<{ id: string }>`
    DELETE FROM hotels WHERE id = ${hotelId} RETURNING id
  `;
  if (deleted.length === 0) {
    throw new HttpError(404, 'ไม่พบที่พักที่ต้องการลบ');
  }
}

/**
 * Atomically attaches/detaches a single tag on a hotel, or creates and attaches a new tag.
 * Concurrent tag changes by different friends on the same hotel will not overwrite each other.
 */
export async function toggleHotelTag(
  db: DatabaseConnection,
  hotelId: string,
  input: { tagId?: string; tagName?: string; attached?: boolean },
): Promise<{ hotel: HotelItem; tag: TagItem | null }> {
  return withTransaction(db, async (client) => {
    const hotelRes = await client.query<HotelRow>(
      `SELECT id, sort_order, name, location, map_query, map_url, price_min, price_max,
              price_note, status, booking_url, photos, map_image, starred, is_custom
       FROM hotels WHERE id = $1 LIMIT 1`,
      [hotelId],
    );
    const hotelRow = hotelRes.rows[0];
    if (!hotelRow) {
      throw new HttpError(404, 'ไม่พบที่พักที่ต้องการติด Tag');
    }

    let createdOrFoundTag: TagItem | null = null;
    let targetTagId = typeof input.tagId === 'string' ? input.tagId.trim() : '';

    if (typeof input.tagName === 'string' && input.tagName.trim().length > 0) {
      const res = await findOrCreateTag(client, input.tagName);
      createdOrFoundTag = res.tag;
      targetTagId = res.tag.id;
    }

    if (!targetTagId) {
      throw new HttpError(400, 'กรุณาระบุ Tag ที่ต้องการปรับปรุง');
    }

    const shouldAttach = input.attached !== false;
    if (shouldAttach) {
      const tagExists = await client.query<{ id: string }>(
        'SELECT id FROM tags WHERE id = $1 LIMIT 1',
        [targetTagId],
      );
      if (tagExists.rows.length === 0) {
        throw new HttpError(404, 'ไม่พบ Tag ที่ระบุ');
      }
      const orderRes = await client.query<{ max_order: string }>(
        'SELECT COALESCE(MAX(sort_order), 0)::text AS max_order FROM hotel_tags WHERE hotel_id = $1',
        [hotelId],
      );
      const nextOrder = Number(orderRes.rows[0]?.max_order || 0) + 1;
      await client.query(
        'INSERT INTO hotel_tags (hotel_id, tag_id, sort_order) VALUES ($1, $2, $3) ON CONFLICT (hotel_id, tag_id) DO NOTHING',
        [hotelId, targetTagId, nextOrder],
      );
    } else {
      await client.query('DELETE FROM hotel_tags WHERE hotel_id = $1 AND tag_id = $2', [
        hotelId,
        targetTagId,
      ]);
    }

    const tagIds = await getHotelTagIds(client, hotelId);
    const nextStatus = computeHotelStatus(tagIds, hotelRow.price_min);
    if (nextStatus !== hotelRow.status) {
      await client.query('UPDATE hotels SET status = $2, updated_at = NOW() WHERE id = $1', [
        hotelId,
        nextStatus,
      ]);
      hotelRow.status = nextStatus;
    }

    return {
      hotel: mapHotelRow(hotelRow, tagIds),
      tag: createdOrFoundTag,
    };
  });
}

/** Creates a tag (or returns an existing case-insensitive match). */
export async function createTag(
  db: DatabaseConnection,
  input: { id?: string; name: string; colorId?: string },
): Promise<{ tag: TagItem; created: boolean }> {
  return withTransaction(db, (client) =>
    findOrCreateTag(client, input.name, input.colorId, input.id),
  );
}

/** Updates a tag's display name and color. */
export async function updateTag(
  db: DatabaseConnection,
  tagId: string,
  input: { name: string; colorId: string },
): Promise<TagItem> {
  const name = (input.name || '').trim();
  if (!name) {
    throw new HttpError(400, 'กรุณากรอกชื่อ Tag');
  }
  const colorId = TAG_COLOR_PALETTE.some((c) => c.id === input.colorId)
    ? input.colorId
    : TAG_COLOR_PALETTE[0].id;

  const dup = await db.sql<{ id: string }>`
    SELECT id FROM tags WHERE id <> ${tagId} AND LOWER(name) = LOWER(${name}) LIMIT 1
  `;
  if (dup.length > 0) {
    throw new HttpError(409, 'ชื่อ Tag นี้ซ้ำกับที่มีอยู่แล้ว');
  }

  const updated = await db.sql<TagRow>`
    UPDATE tags
    SET name = ${name}, color_id = ${colorId}
    WHERE id = ${tagId}
    RETURNING id, name, color_id, sort_order
  `;
  if (updated.length === 0) {
    throw new HttpError(404, 'ไม่พบ Tag ที่ต้องการแก้ไข');
  }
  return mapTagRow(updated[0]);
}

/** Deletes a tag globally and refreshes affected hotel statuses if needed. */
export async function deleteTag(db: DatabaseConnection, tagId: string): Promise<void> {
  await withTransaction(db, async (client) => {
    const deleted = await client.query<{ id: string }>(
      'DELETE FROM tags WHERE id = $1 RETURNING id',
      [tagId],
    );
    if (deleted.rows.length === 0) {
      throw new HttpError(404, 'ไม่พบ Tag ที่ต้องการลบ');
    }
    if (tagId === 'Trip เต็ม') {
      await client.query(`
        UPDATE hotels
        SET status = CASE WHEN price_min IS NOT NULL THEN 'available' ELSE 'tbd' END,
            updated_at = NOW()
        WHERE status = 'full'
      `);
    }
  });
}

function buildRentalPackageLabel(
  dailyRate: number,
  currency: CurrencyCode,
  pricingUnit: RentalPricingUnit,
): string {
  const unitLabel = pricingUnit === 'per_person' ? 'คน' : 'วัน';
  return `${dailyRate.toLocaleString()} ${currency === 'CNY' ? 'หยวน' : 'บาท'}/${unitLabel}`;
}

/** Creates a new car rental option. */
export async function createRental(
  db: DatabaseConnection,
  input: SaveRentalInput,
): Promise<RentalItem> {
  const name = (input.name || '').trim();
  const dailyRate = Number(input.dailyRate);
  if (!name || !Number.isFinite(dailyRate) || dailyRate <= 0) {
    throw new HttpError(400, 'กรุณากรอกชื่อผู้ให้บริการและเรตราคาที่ถูกต้อง');
  }

  const currency: CurrencyCode = input.currency === 'CNY' ? 'CNY' : 'THB';
  const pricingUnit: RentalPricingUnit =
    input.pricingUnit === 'per_person' ? 'per_person' : 'per_day';
  const packageLabel = buildRentalPackageLabel(dailyRate, currency, pricingUnit);
  const id =
    typeof input.id === 'string' && input.id.trim().length > 0
      ? input.id.trim()
      : `r-${crypto.randomUUID().slice(0, 8)}`;

  const rows = await db.sql<RentalRow>`
    INSERT INTO rentals (
      id, sort_order, name, badge, color, soft, vehicle, currency, pricing_unit,
      daily_rate, package_label, route, hours, fuel_included, toll_included,
      driver_included, notes, link
    )
    VALUES (
      ${id},
      (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM rentals),
      ${name},
      ${'ข้อมูลที่เพิ่มเอง'},
      ${'#0f766e'},
      ${'#f0fdfa'},
      ${(input.vehicle || '').trim()},
      ${currency},
      ${pricingUnit},
      ${dailyRate},
      ${packageLabel},
      ${(input.route || '').trim()},
      ${(input.hours || '').trim()},
      ${(input.fuelIncluded || 'ไม่ระบุ').trim()},
      ${(input.tollIncluded || 'ไม่ระบุ').trim()},
      ${(input.driverIncluded || 'ไม่ระบุ').trim()},
      ${(input.notes || '').trim()},
      ${safeExternalUrl(input.link)}
    )
    RETURNING id, sort_order, name, badge, color, soft, vehicle, currency, pricing_unit,
              daily_rate, package_label, route, hours, fuel_included, toll_included,
              driver_included, notes, link
  `;

  return mapRentalRow(rows[0]);
}

/** Updates an existing car rental option. */
export async function updateRental(
  db: DatabaseConnection,
  rentalId: string,
  input: SaveRentalInput,
): Promise<RentalItem> {
  const name = (input.name || '').trim();
  const dailyRate = Number(input.dailyRate);
  if (!name || !Number.isFinite(dailyRate) || dailyRate <= 0) {
    throw new HttpError(400, 'กรุณากรอกชื่อผู้ให้บริการและเรตราคาที่ถูกต้อง');
  }

  const currency: CurrencyCode = input.currency === 'CNY' ? 'CNY' : 'THB';
  const pricingUnit: RentalPricingUnit =
    input.pricingUnit === 'per_person' ? 'per_person' : 'per_day';
  const packageLabel = buildRentalPackageLabel(dailyRate, currency, pricingUnit);

  const rows = await db.sql<RentalRow>`
    UPDATE rentals
    SET name = ${name},
        vehicle = ${(input.vehicle || '').trim()},
        currency = ${currency},
        pricing_unit = ${pricingUnit},
        daily_rate = ${dailyRate},
        package_label = ${packageLabel},
        route = ${(input.route || '').trim()},
        hours = ${(input.hours || '').trim()},
        fuel_included = ${(input.fuelIncluded || 'ไม่ระบุ').trim()},
        toll_included = ${(input.tollIncluded || 'ไม่ระบุ').trim()},
        driver_included = ${(input.driverIncluded || 'ไม่ระบุ').trim()},
        notes = ${(input.notes || '').trim()},
        link = ${safeExternalUrl(input.link)}
    WHERE id = ${rentalId}
    RETURNING id, sort_order, name, badge, color, soft, vehicle, currency, pricing_unit,
              daily_rate, package_label, route, hours, fuel_included, toll_included,
              driver_included, notes, link
  `;
  if (rows.length === 0) {
    throw new HttpError(404, 'ไม่พบข้อมูลรถเช่าที่ต้องการแก้ไข');
  }
  return mapRentalRow(rows[0]);
}

/** Deletes a car rental option. */
export async function deleteRental(db: DatabaseConnection, rentalId: string): Promise<void> {
  const deleted = await db.sql<{ id: string }>`
    DELETE FROM rentals WHERE id = ${rentalId} RETURNING id
  `;
  if (deleted.length === 0) {
    throw new HttpError(404, 'ไม่พบข้อมูลรถเช่าที่ต้องการลบ');
  }
}

/** Updates the done flag on a single checklist item. */
export async function toggleChecklistItem(
  db: DatabaseConnection,
  itemId: string,
  done: boolean,
): Promise<ChecklistItem> {
  const rows = await db.sql<ChecklistRow>`
    UPDATE checklist_items SET done = ${Boolean(done)} WHERE id = ${itemId}
    RETURNING id, sort_order, text, done
  `;
  if (rows.length === 0) {
    throw new HttpError(404, 'ไม่พบรายการเช็กลิสต์');
  }
  return { id: rows[0].id, text: rows[0].text, done: Boolean(rows[0].done) };
}

/** Persists the shared rental cost simulator parameters. */
export async function updateSimConfig(
  db: DatabaseConnection,
  input: Partial<SimConfig>,
): Promise<SimConfig> {
  const next: SimConfig = {
    pax: Math.max(1, Math.min(99, Math.trunc(Number(input.pax) || DEFAULT_SIM.pax))),
    days: Math.max(1, Math.min(60, Math.trunc(Number(input.days) || DEFAULT_SIM.days))),
    rate: Math.max(0.1, Math.min(100, Number(input.rate) || DEFAULT_SIM.rate)),
  };

  await db.sql`
    INSERT INTO trip_settings (key, value, updated_at)
    VALUES ('sim', ${JSON.stringify(next)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return next;
}

const VALID_ITINERARY_ZONES: readonly ItineraryZone[] = [
  'เมืองเฉิงตู',
  'สี่ดรุณี',
  'ปี้เผิงโกว',
  'เขาหิมะซีหลิง',
  'อื่นๆ',
];

const VALID_ITINERARY_CATEGORIES: readonly ItineraryCategory[] = [
  'ธรรมชาติ',
  'แลนด์มาร์ก',
  'อาหาร & คาเฟ่',
  'ช้อปปิ้ง',
  'เดินทาง',
];

const VALID_ITINERARY_PERIODS: readonly ItineraryPeriod[] = [
  'morning',
  'afternoon',
  'evening',
  'night',
];

function sanitizeItineraryState(input: Partial<ItineraryState>): ItineraryState {
  const rawPlaces = Array.isArray(input.places) ? input.places : [];
  const places: ItineraryPlace[] = [];
  const seenPlaceIds = new Set<string>();

  for (const raw of rawPlaces) {
    if (!raw || typeof raw !== 'object') continue;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!name) continue;
    const id =
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim()
        : `p-${crypto.randomUUID().slice(0, 8)}`;
    if (seenPlaceIds.has(id)) continue;
    seenPlaceIds.add(id);

    const zone = VALID_ITINERARY_ZONES.includes(raw.zone as ItineraryZone)
      ? (raw.zone as ItineraryZone)
      : 'อื่นๆ';
    const category = VALID_ITINERARY_CATEGORIES.includes(raw.category as ItineraryCategory)
      ? (raw.category as ItineraryCategory)
      : 'แลนด์มาร์ก';

    places.push({
      id,
      name,
      zone,
      category,
      mapsUrl: safeExternalUrl(raw.mapsUrl),
      note: typeof raw.note === 'string' ? raw.note.trim() : '',
    });
  }

  const rawDays = Array.isArray(input.days) ? input.days : [];
  const days: ItineraryDay[] = [];
  const seenDayIds = new Set<string>();

  for (let i = 0; i < rawDays.length; i += 1) {
    const rawDay = rawDays[i];
    if (!rawDay || typeof rawDay !== 'object') continue;
    const dayId =
      typeof rawDay.id === 'string' && rawDay.id.trim().length > 0
        ? rawDay.id.trim()
        : `d-${crypto.randomUUID().slice(0, 8)}`;
    if (seenDayIds.has(dayId)) continue;
    seenDayIds.add(dayId);

    const items: ItineraryScheduledItem[] = [];
    const seenItemIds = new Set<string>();
    const rawItems = Array.isArray(rawDay.items) ? rawDay.items : [];

    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const placeId = typeof rawItem.placeId === 'string' ? rawItem.placeId.trim() : '';
      if (!placeId || !seenPlaceIds.has(placeId)) continue;
      const itemId =
        typeof rawItem.id === 'string' && rawItem.id.trim().length > 0
          ? rawItem.id.trim()
          : `s-${crypto.randomUUID().slice(0, 8)}`;
      if (seenItemIds.has(itemId)) continue;
      seenItemIds.add(itemId);

      const period = VALID_ITINERARY_PERIODS.includes(rawItem.period as ItineraryPeriod)
        ? (rawItem.period as ItineraryPeriod)
        : 'morning';

      items.push({
        id: itemId,
        placeId,
        period,
        timeNote: typeof rawItem.timeNote === 'string' ? rawItem.timeNote.trim() : '',
        transitNote: typeof rawItem.transitNote === 'string' ? rawItem.transitNote.trim() : '',
      });
    }

    days.push({
      id: dayId,
      dateLabel:
        typeof rawDay.dateLabel === 'string' && rawDay.dateLabel.trim()
          ? rawDay.dateLabel.trim()
          : `Day ${i + 1}`,
      title:
        typeof rawDay.title === 'string' && rawDay.title.trim()
          ? rawDay.title.trim()
          : `แผนเที่ยววันที่ ${i + 1}`,
      items,
    });
  }

  return { places, days };
}

/** Persists the shared trip itinerary (places bucket + day schedules). */
export async function updateItineraryState(
  db: DatabaseConnection,
  input: Partial<ItineraryState>,
): Promise<ItineraryState> {
  if (!Array.isArray(input.places) || !Array.isArray(input.days)) {
    throw new HttpError(400, 'ข้อมูลแผนการเที่ยวไม่ถูกต้อง');
  }
  const next = sanitizeItineraryState(input);

  await db.sql`
    INSERT INTO trip_settings (key, value, updated_at)
    VALUES ('itinerary', ${JSON.stringify(next)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
  return next;
}
