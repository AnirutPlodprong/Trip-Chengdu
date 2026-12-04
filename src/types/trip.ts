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

export type ItineraryPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export type ItineraryZone = 'เมืองเฉิงตู' | 'สี่ดรุณี' | 'ปี้เผิงโกว' | 'เขาหิมะซีหลิง' | 'อื่นๆ';

export type ItineraryCategory = 'ธรรมชาติ' | 'แลนด์มาร์ก' | 'อาหาร & คาเฟ่' | 'ช้อปปิ้ง' | 'เดินทาง';

export interface ItineraryPlace {
  id: string;
  name: string;
  zone: ItineraryZone;
  category: ItineraryCategory;
  mapsUrl: string;
  note: string;
}

export interface ItineraryScheduledItem {
  id: string;
  placeId: string;
  period: ItineraryPeriod;
  timeNote: string;
  transitNote: string;
}

export interface ItineraryDay {
  id: string;
  dateLabel: string;
  title: string;
  items: ItineraryScheduledItem[];
}

export interface ItineraryState {
  places: ItineraryPlace[];
  days: ItineraryDay[];
}

export interface TripState {
  hotels: HotelItem[];
  tags: TagItem[];
  rentals: RentalItem[];
  checklist: ChecklistItem[];
  sim: SimConfig;
  itinerary: ItineraryState;
}

export type TagFilterId = 'STARRED' | 'BUDGET' | (string & {});

export type TagMatchMode = 'OR' | 'AND';

export type HotelSortBy = 'default' | 'price-asc' | 'price-desc' | 'starred' | 'name-asc';

export type ActiveTabId = 'accommodations' | 'rentals' | 'itinerary';
