export interface TagColorPaletteItem {
  id: string;
  label: string;
  bg: string;
  fg: string;
  border: string;
  solid: string;
}

export interface TagItem {
  id: string;
  name: string;
  colorId: string;
  system: boolean;
}

export type HotelStatus = 'available' | 'full' | 'tbd';

export interface HotelItem {
  id: string;
  order: number;
  name: string;
  location: string;
  mapQuery: string;
  mapUrl: string;
  priceMin: number | null;
  priceMax: number | null;
  priceNote: string;
  status: HotelStatus;
  bookingUrl: string;
  photos: string[];
  mapImage: string | null;
  tags: string[];
  starred: boolean;
  isCustom?: boolean;
}

export type CurrencyCode = 'THB' | 'CNY';

export type RentalPricingUnit = 'per_day' | 'per_person';

export interface RentalItem {
  id: string;
  name: string;
  badge: string;
  color: string;
  soft: string;
  vehicle: string;
  currency: CurrencyCode;
  pricingUnit?: RentalPricingUnit;
  dailyRate: number;
  packageLabel: string;
  route: string;
  hours: string;
  fuelIncluded: string;
  tollIncluded: string;
  driverIncluded: string;
  notes: string;
  link: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface SimConfig {
  pax: number;
  days: number;
  rate: number;
}

export interface TripState {
  hotels: HotelItem[];
  tags: TagItem[];
  rentals: RentalItem[];
  checklist: ChecklistItem[];
  sim: SimConfig;
}

export type TagFilterId = 'STARRED' | 'BUDGET' | (string & {});

export type TagMatchMode = 'OR' | 'AND';

export type HotelSortBy = 'default' | 'price-asc' | 'price-desc' | 'starred' | 'name-asc';

export type ActiveTabId = 'accommodations' | 'rentals';
