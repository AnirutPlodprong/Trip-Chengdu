import {
  DEFAULT_CHECKLIST,
  DEFAULT_HOTELS,
  DEFAULT_ITINERARY,
  DEFAULT_RENTALS,
  DEFAULT_SIM,
  DEFAULT_TAGS,
  STORAGE_KEY,
  TAG_COLOR_PALETTE,
} from '@/data/tripDefaults';
import type {
  HotelItem,
  RentalItem,
  TagColorPaletteItem,
  TagItem,
  TripState,
} from '@/types/trip';

export function cloneDefaultState(): TripState {
  return {
    hotels: structuredClone(DEFAULT_HOTELS),
    tags: structuredClone(DEFAULT_TAGS),
    rentals: structuredClone(DEFAULT_RENTALS),
    checklist: structuredClone(DEFAULT_CHECKLIST),
    sim: { ...DEFAULT_SIM },
    itinerary: structuredClone(DEFAULT_ITINERARY),
  };
}

export function loadTripState(): TripState {
  if (typeof window === 'undefined') return cloneDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultState();
    const parsed = JSON.parse(raw) as Partial<TripState>;
    const def = cloneDefaultState();
    const loadedTags = Array.isArray(parsed.tags)
      ? parsed.tags.map((t) => ({ ...t, system: false }))
      : def.tags;
    const loadedRentals = Array.isArray(parsed.rentals)
      ? parsed.rentals.map((r) => ({
          ...r,
          pricingUnit: r.pricingUnit === 'per_person' ? ('per_person' as const) : ('per_day' as const),
        }))
      : def.rentals;
    const loadedItinerary =
      parsed.itinerary &&
      typeof parsed.itinerary === 'object' &&
      Array.isArray(parsed.itinerary.places) &&
      Array.isArray(parsed.itinerary.days)
        ? parsed.itinerary
        : def.itinerary;
    return {
      hotels: Array.isArray(parsed.hotels) ? parsed.hotels : def.hotels,
      tags: loadedTags,
      rentals: loadedRentals,
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : def.checklist,
      sim:
        parsed.sim && typeof parsed.sim === 'object'
          ? { ...def.sim, ...parsed.sim }
          : def.sim,
      itinerary: loadedItinerary,
    };
  } catch {
    return cloneDefaultState();
  }
}

export function saveTripState(state: TripState): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function safeExternalUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function safeImageSrc(src: string | null | undefined): string {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (trimmed.startsWith('/assets/images/')) return trimmed;
  if (trimmed.startsWith('assets/images/')) return `/${trimmed}`;
  if (trimmed.startsWith('data:image/')) return trimmed;
  return safeExternalUrl(trimmed);
}

export function buildGoogleMapsUrl(
  hotel: Pick<HotelItem, 'mapUrl' | 'mapQuery' | 'name' | 'location'>,
): string {
  const custom = safeExternalUrl(hotel.mapUrl);
  if (custom) return custom;
  const query = (hotel.mapQuery || `${hotel.name} ${hotel.location || ''} Sichuan China`).trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function getBookingSourceLabel(url: string | null | undefined): string {
  if (!url) return 'ไม่มีลิงก์';
  if (url.includes('trip.com')) return 'Trip.com';
  if (url.includes('agoda.com')) return 'Agoda';
  return 'เว็บไซต์';
}

export function getTagColor(colorId: string): TagColorPaletteItem {
  return TAG_COLOR_PALETTE.find((c) => c.id === colorId) || TAG_COLOR_PALETTE[0];
}

export function getTagObj(tags: TagItem[], tagId: string): TagItem {
  return (
    tags.find((t) => t.id === tagId) || { id: tagId, name: tagId, colorId: 'slate', system: false }
  );
}

export function computeHotelStatus(
  tags: readonly string[],
  priceMin: number | null | undefined,
): HotelItem['status'] {
  if (tags.includes('Trip เต็ม')) return 'full';
  return typeof priceMin === 'number' ? 'available' : 'tbd';
}

export function getHotelMidPrice(hotel: Pick<HotelItem, 'priceMin' | 'priceMax'>): number | null {
  if (typeof hotel.priceMin === 'number' && typeof hotel.priceMax === 'number') {
    return (hotel.priceMin + hotel.priceMax) / 2;
  }
  if (typeof hotel.priceMin === 'number') return hotel.priceMin;
  if (typeof hotel.priceMax === 'number') return hotel.priceMax;
  return null;
}

export function computeRentalCosts(
  rental: Pick<RentalItem, 'dailyRate' | 'currency' | 'pricingUnit'>,
  pax: number,
  days: number,
  rate: number,
): { totalNative: number; totalThb: number; perPaxThb: number } {
  const safePax = Math.max(1, pax);
  const safeDays = Math.max(1, days);
  const unit = rental.pricingUnit === 'per_person' ? 'per_person' : 'per_day';
  const totalNative =
    unit === 'per_person'
      ? Math.round(rental.dailyRate * safePax)
      : Math.round(rental.dailyRate * safeDays);
  const totalThb = rental.currency === 'CNY' ? Math.round(totalNative * rate) : totalNative;
  const perPaxThb = Math.round(totalThb / safePax);
  return { totalNative, totalThb, perPaxThb };
}
