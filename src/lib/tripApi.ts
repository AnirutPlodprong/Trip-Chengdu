import type {
  ChecklistItem,
  HotelItem,
  ItineraryState,
  RentalItem,
  SimConfig,
  TagItem,
  TripState,
} from '@/types/trip';
import type { SaveHotelInput, SaveRentalInput } from '@/lib/tripRepository';

export interface TripLoadResponse {
  mode: 'database' | 'local';
  state: TripState | null;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `คำขอไม่สำเร็จ (${res.status})`);
  }
  return data;
}

export function fetchTripState(): Promise<TripLoadResponse> {
  return requestJson<TripLoadResponse>('/api/trip');
}

export function apiCreateHotel(input: SaveHotelInput): Promise<{ hotel: HotelItem }> {
  return requestJson<{ hotel: HotelItem }>('/api/hotels', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function apiUpdateHotel(
  hotelId: string,
  patch: Partial<SaveHotelInput> & { starred?: boolean },
): Promise<{ hotel: HotelItem }> {
  return requestJson<{ hotel: HotelItem }>(`/api/hotels/${encodeURIComponent(hotelId)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function apiDeleteHotel(hotelId: string): Promise<{ deleted: true; id: string }> {
  return requestJson<{ deleted: true; id: string }>(
    `/api/hotels/${encodeURIComponent(hotelId)}`,
    { method: 'DELETE' },
  );
}

export function apiToggleHotelTag(
  hotelId: string,
  payload: { tagId?: string; tagName?: string; attached?: boolean },
): Promise<{ hotel: HotelItem; tag: TagItem | null }> {
  return requestJson<{ hotel: HotelItem; tag: TagItem | null }>(
    `/api/hotels/${encodeURIComponent(hotelId)}/tags`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function apiCreateTag(payload: {
  id?: string;
  name: string;
  colorId?: string;
}): Promise<{ tag: TagItem; created: boolean }> {
  return requestJson<{ tag: TagItem; created: boolean }>('/api/tags', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiUpdateTag(
  tagId: string,
  payload: { name: string; colorId: string },
): Promise<{ tag: TagItem }> {
  return requestJson<{ tag: TagItem }>(`/api/tags/${encodeURIComponent(tagId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function apiDeleteTag(tagId: string): Promise<{ deleted: true; id: string }> {
  return requestJson<{ deleted: true; id: string }>(`/api/tags/${encodeURIComponent(tagId)}`, {
    method: 'DELETE',
  });
}

export function apiCreateRental(input: SaveRentalInput): Promise<{ rental: RentalItem }> {
  return requestJson<{ rental: RentalItem }>('/api/rentals', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function apiUpdateRental(
  rentalId: string,
  input: SaveRentalInput,
): Promise<{ rental: RentalItem }> {
  return requestJson<{ rental: RentalItem }>(`/api/rentals/${encodeURIComponent(rentalId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function apiDeleteRental(rentalId: string): Promise<{ deleted: true; id: string }> {
  return requestJson<{ deleted: true; id: string }>(
    `/api/rentals/${encodeURIComponent(rentalId)}`,
    { method: 'DELETE' },
  );
}

export function apiToggleChecklist(
  itemId: string,
  done: boolean,
): Promise<{ item: ChecklistItem }> {
  return requestJson<{ item: ChecklistItem }>(`/api/checklist/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ done }),
  });
}

export function apiUpdateSim(sim: SimConfig): Promise<{ sim: SimConfig }> {
  return requestJson<{ sim: SimConfig }>('/api/sim', {
    method: 'PATCH',
    body: JSON.stringify(sim),
  });
}

export function apiUpdateItinerary(
  itinerary: ItineraryState,
): Promise<{ itinerary: ItineraryState }> {
  return requestJson<{ itinerary: ItineraryState }>('/api/itinerary', {
    method: 'PUT',
    body: JSON.stringify(itinerary),
  });
}
