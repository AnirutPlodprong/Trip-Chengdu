'use client';

import { useMemo, useState } from 'react';
import { DEFAULT_ITINERARY } from '@/data/tripDefaults';
import { safeExternalUrl } from '@/lib/tripUtils';
import type {
  ItineraryCategory,
  ItineraryDay,
  ItineraryPeriod,
  ItineraryPlace,
  ItineraryScheduledItem,
  ItineraryState,
  ItineraryZone,
} from '@/types/trip';

interface ItineraryTabProps {
  itinerary: ItineraryState;
  onChangeItinerary: (next: ItineraryState, toastMessage?: string) => void;
  onAskConfirm: (message: string, okLabel?: string) => Promise<boolean>;
}

const ZONES: Array<{
  id: ItineraryZone;
  label: string;
  tagCls: string;
  borderCls: string;
}> = [
  { id: 'เมืองเฉิงตู', label: 'เมืองเฉิงตู', tagCls: 'itin-tag-blue', borderCls: 'itin-border-chengdu' },
  { id: 'สี่ดรุณี', label: 'สี่ดรุณี', tagCls: 'itin-tag-geekblue', borderCls: 'itin-border-siguniang' },
  { id: 'ปี้เผิงโกว', label: 'ปี้เผิงโกว', tagCls: 'itin-tag-orange', borderCls: 'itin-border-bipenggou' },
  { id: 'เขาหิมะซีหลิง', label: 'เขาหิมะซีหลิง', tagCls: 'itin-tag-cyan', borderCls: 'itin-border-xiling' },
  { id: 'อื่นๆ', label: 'อื่นๆ', tagCls: 'itin-tag-default', borderCls: 'itin-border-other' },
];

const CATEGORIES: Array<{ id: ItineraryCategory; label: string }> = [
  { id: 'ธรรมชาติ', label: 'ธรรมชาติ' },
  { id: 'แลนด์มาร์ก', label: 'แลนด์มาร์ก' },
  { id: 'อาหาร & คาเฟ่', label: 'อาหาร & คาเฟ่' },
  { id: 'ช้อปปิ้ง', label: 'ช้อปปิ้ง' },
  { id: 'เดินทาง', label: 'เดินทาง' },
];

const PERIODS: Array<{
  id: ItineraryPeriod;
  label: string;
  hint: string;
  dotCls: string;
}> = [
  { id: 'morning', label: 'เช้า', hint: '07:00 – 12:00', dotCls: 'itin-dot-morning' },
  { id: 'afternoon', label: 'บ่าย', hint: '12:00 – 17:00', dotCls: 'itin-dot-afternoon' },
  { id: 'evening', label: 'เย็น', hint: '17:00 – 20:00', dotCls: 'itin-dot-evening' },
  { id: 'night', label: 'ค่ำ', hint: '20:00 เป็นต้นไป', dotCls: 'itin-dot-night' },
];

type DragPayload =
  | { type: 'pool'; placeId: string }
  | { type: 'scheduled'; fromDayId: string; itemId: string };

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getZoneInfo(zone: ItineraryZone) {
  return ZONES.find((z) => z.id === zone) ?? ZONES[ZONES.length - 1];
}

function getPeriodInfo(period: ItineraryPeriod) {
  return PERIODS.find((p) => p.id === period) ?? PERIODS[0];
}

function getPlaceMapsUrl(place: ItineraryPlace): string {
  const custom = safeExternalUrl(place.mapsUrl);
  if (custom) return custom;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.zone} Sichuan`)}`;
}

/* Crisp Ant Design-style outline SVG icons (zero emojis) */
function IconGrip() {
  return (
    <svg className="itin-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="5.5" cy="3.5" r="1.1" />
      <circle cx="10.5" cy="3.5" r="1.1" />
      <circle cx="5.5" cy="8" r="1.1" />
      <circle cx="10.5" cy="8" r="1.1" />
      <circle cx="5.5" cy="12.5" r="1.1" />
      <circle cx="10.5" cy="12.5" r="1.1" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg className="itin-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M8 3.2v9.6M3.2 8h9.6" />
    </svg>
  );
}

function IconPin() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 14s4.5-4.1 4.5-7.5a4.5 4.5 0 1 0-9 0C3.5 9.9 8 14 8 14z" />
      <circle cx="8" cy="6.5" r="1.5" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3.2l2.2 1.3" />
    </svg>
  );
}

function IconTransit() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="4" width="11" height="7" rx="1.5" />
      <path d="M2.5 8h11M5 11v1.5M11 11v1.5M5 6h.01M11 6h.01" />
    </svg>
  );
}

function IconEdit() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11.2 2.8a1.5 1.5 0 0 1 2.1 2.1L6 12.2 3 13l.8-3 7.4-7.2z" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 4.5h11M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M4.5 4.5l.6 8.5a1 1 0 0 0 1 .9h3.8a1 1 0 0 0 1-.9l.6-8.5" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

function IconUp() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 12.5V3.5M4.5 7 8 3.5 11.5 7" />
    </svg>
  );
}

function IconDown() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3.5v9M4.5 9 8 12.5 11.5 9" />
    </svg>
  );
}

function IconExt() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 3.5H3.5v9h9v-3M9.5 2.5h4v4M13.5 2.5l-6 6" />
    </svg>
  );
}

function IconCalendar() {
  return (
    <svg className="itin-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="3" width="12" height="11" rx="1.5" />
      <path d="M5 1.8v2.4M11 1.8v2.4M2 6.5h12" />
    </svg>
  );
}

function IconGrid() {
  return (
    <svg className="itin-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2.5" width="5" height="5" rx="1" />
      <rect x="9" y="2.5" width="5" height="5" rx="1" />
      <rect x="2" y="9.5" width="5" height="5" rx="1" />
      <rect x="9" y="9.5" width="5" height="5" rx="1" />
    </svg>
  );
}

function IconReload() {
  return (
    <svg className="itin-icon-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 8a5.5 5.5 0 1 1 1.4 3.7" />
      <path d="M2.5 12V8.5H6" />
    </svg>
  );
}

export function ItineraryTab({ itinerary, onChangeItinerary, onAskConfirm }: ItineraryTabProps) {
  const [selectedDayId, setSelectedDayId] = useState<string>(itinerary.days[0]?.id ?? '');
  const [viewMode, setViewMode] = useState<'day' | 'overview'>('day');
  const [filterZone, setFilterZone] = useState<'ALL' | ItineraryZone>('ALL');
  const [filterCat, setFilterCat] = useState<'ALL' | ItineraryCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideScheduled, setHideScheduled] = useState(false);

  // Drag & Drop state
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  // Place Modal state
  const [placeModalOpen, setPlaceModalOpen] = useState(false);
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [placeZone, setPlaceZone] = useState<ItineraryZone>('เมืองเฉิงตู');
  const [placeCat, setPlaceCat] = useState<ItineraryCategory>('แลนด์มาร์ก');
  const [placeMapsUrl, setPlaceMapsUrl] = useState('');
  const [placeNote, setPlaceNote] = useState('');

  // Schedule Modal state (assign or edit)
  const [schedModalOpen, setSchedModalOpen] = useState(false);
  const [schedMode, setSchedMode] = useState<'assign' | 'edit'>('assign');
  const [schedOrigDayId, setSchedOrigDayId] = useState('');
  const [schedItemId, setSchedItemId] = useState('');
  const [schedPlaceId, setSchedPlaceId] = useState('');
  const [schedDayId, setSchedDayId] = useState('');
  const [schedPeriod, setSchedPeriod] = useState<ItineraryPeriod>('morning');
  const [schedTimeNote, setSchedTimeNote] = useState('');
  const [schedTransitNote, setSchedTransitNote] = useState('');

  // Quick Pick Modal state
  const [quickPickTarget, setQuickPickTarget] = useState<{
    dayId: string;
    period: ItineraryPeriod;
  } | null>(null);
  const [quickPickSearch, setQuickPickSearch] = useState('');

  const activeDayId = useMemo(() => {
    if (itinerary.days.some((d) => d.id === selectedDayId)) return selectedDayId;
    return itinerary.days[0]?.id ?? '';
  }, [itinerary.days, selectedDayId]);

  const activeDayIndex = useMemo(
    () => itinerary.days.findIndex((d) => d.id === activeDayId),
    [itinerary.days, activeDayId],
  );
  const activeDay: ItineraryDay | null = activeDayIndex >= 0 ? itinerary.days[activeDayIndex] : null;

  const placesById = useMemo(() => {
    const map = new Map<string, ItineraryPlace>();
    for (const p of itinerary.places) map.set(p.id, p);
    return map;
  }, [itinerary.places]);

  const schedulesByPlaceId = useMemo(() => {
    const map = new Map<
      string,
      Array<{ dayIndex: number; dayId: string; periodLabel: string }>
    >();
    itinerary.days.forEach((day, idx) => {
      day.items.forEach((item) => {
        const list = map.get(item.placeId) ?? [];
        list.push({
          dayIndex: idx + 1,
          dayId: day.id,
          periodLabel: getPeriodInfo(item.period).label,
        });
        map.set(item.placeId, list);
      });
    });
    return map;
  }, [itinerary.days]);

  const totalScheduled = useMemo(
    () => itinerary.days.reduce((sum, d) => sum + d.items.length, 0),
    [itinerary.days],
  );

  const unassignedCount = useMemo(
    () => itinerary.places.filter((p) => (schedulesByPlaceId.get(p.id)?.length ?? 0) === 0).length,
    [itinerary.places, schedulesByPlaceId],
  );

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return itinerary.places.filter((place) => {
      const scheds = schedulesByPlaceId.get(place.id) ?? [];
      if (hideScheduled && scheds.length > 0) return false;
      if (filterZone !== 'ALL' && place.zone !== filterZone) return false;
      if (filterCat !== 'ALL' && place.category !== filterCat) return false;
      if (q) {
        const hay = `${place.name} ${place.zone} ${place.category} ${place.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [itinerary.places, schedulesByPlaceId, hideScheduled, filterZone, filterCat, searchQuery]);

  const quickPickFiltered = useMemo(() => {
    const q = quickPickSearch.trim().toLowerCase();
    return itinerary.places.filter((p) => {
      if (!q) return true;
      return `${p.name} ${p.zone} ${p.category} ${p.note}`.toLowerCase().includes(q);
    });
  }, [itinerary.places, quickPickSearch]);

  // ============ Actions ============
  const openAddPlaceModal = () => {
    setEditingPlaceId(null);
    setPlaceName('');
    setPlaceZone('เมืองเฉิงตู');
    setPlaceCat('แลนด์มาร์ก');
    setPlaceMapsUrl('');
    setPlaceNote('');
    setPlaceModalOpen(true);
  };

  const openEditPlaceModal = (place: ItineraryPlace) => {
    setEditingPlaceId(place.id);
    setPlaceName(place.name);
    setPlaceZone(place.zone);
    setPlaceCat(place.category);
    setPlaceMapsUrl(place.mapsUrl);
    setPlaceNote(place.note);
    setPlaceModalOpen(true);
  };

  const handleSavePlace = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = placeName.trim();
    if (!trimmed) return;

    const payload = {
      name: trimmed,
      zone: placeZone,
      category: placeCat,
      mapsUrl: safeExternalUrl(placeMapsUrl),
      note: placeNote.trim(),
    };

    if (editingPlaceId) {
      const nextPlaces = itinerary.places.map((p) =>
        p.id === editingPlaceId ? { ...p, ...payload } : p,
      );
      onChangeItinerary({ ...itinerary, places: nextPlaces }, 'อัปเดตข้อมูลสถานที่แล้ว');
    } else {
      const newPlace: ItineraryPlace = { id: makeId('p'), ...payload };
      onChangeItinerary(
        { ...itinerary, places: [newPlace, ...itinerary.places] },
        `เพิ่ม "${trimmed}" เข้าคลังแล้ว`,
      );
    }
    setPlaceModalOpen(false);
  };

  const handleDeletePlace = async (place: ItineraryPlace) => {
    const confirmed = await onAskConfirm(
      `ลบ "${place.name}" ออกจากคลังและตารางทั้งหมด?`,
      'ลบสถานที่',
    );
    if (!confirmed) return;

    const nextPlaces = itinerary.places.filter((p) => p.id !== place.id);
    const nextDays = itinerary.days.map((d) => ({
      ...d,
      items: d.items.filter((it) => it.placeId !== place.id),
    }));
    onChangeItinerary({ places: nextPlaces, days: nextDays }, 'ลบสถานที่แล้ว');
  };

  const openAssignModal = (placeId: string) => {
    setSchedMode('assign');
    setSchedOrigDayId('');
    setSchedItemId('');
    setSchedPlaceId(placeId);
    setSchedDayId(activeDayId || itinerary.days[0]?.id || '');
    setSchedPeriod('morning');
    setSchedTimeNote('');
    setSchedTransitNote('');
    setSchedModalOpen(true);
  };

  const openEditScheduleModal = (dayId: string, item: ItineraryScheduledItem) => {
    setSchedMode('edit');
    setSchedOrigDayId(dayId);
    setSchedItemId(item.id);
    setSchedPlaceId(item.placeId);
    setSchedDayId(dayId);
    setSchedPeriod(item.period);
    setSchedTimeNote(item.timeNote);
    setSchedTransitNote(item.transitNote);
    setSchedModalOpen(true);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedDayId || !schedPlaceId) return;

    if (schedMode === 'edit') {
      let movedItem: ItineraryScheduledItem | null = null;
      const daysWithout = itinerary.days.map((d) => {
        if (d.id !== schedOrigDayId) return d;
        const found = d.items.find((it) => it.id === schedItemId) ?? null;
        if (found) {
          movedItem = {
            ...found,
            period: schedPeriod,
            timeNote: schedTimeNote.trim(),
            transitNote: schedTransitNote.trim(),
          };
        }
        return { ...d, items: d.items.filter((it) => it.id !== schedItemId) };
      });

      if (!movedItem) {
        setSchedModalOpen(false);
        return;
      }

      const finalItem = movedItem;
      const nextDays = daysWithout.map((d) =>
        d.id === schedDayId ? { ...d, items: [...d.items, finalItem] } : d,
      );
      onChangeItinerary({ ...itinerary, days: nextDays }, 'อัปเดตรายการในตารางแล้ว');
    } else {
      const newItem: ItineraryScheduledItem = {
        id: makeId('s'),
        placeId: schedPlaceId,
        period: schedPeriod,
        timeNote: schedTimeNote.trim(),
        transitNote: schedTransitNote.trim(),
      };
      const nextDays = itinerary.days.map((d) =>
        d.id === schedDayId ? { ...d, items: [...d.items, newItem] } : d,
      );
      setSelectedDayId(schedDayId);
      onChangeItinerary({ ...itinerary, days: nextDays }, 'จัดลงตารางเรียบร้อย');
    }
    setSchedModalOpen(false);
  };

  const handleQuickPickPlace = (place: ItineraryPlace) => {
    if (!quickPickTarget) return;
    const { dayId, period } = quickPickTarget;
    const newItem: ItineraryScheduledItem = {
      id: makeId('s'),
      placeId: place.id,
      period,
      timeNote: '',
      transitNote: '',
    };
    const nextDays = itinerary.days.map((d) =>
      d.id === dayId ? { ...d, items: [...d.items, newItem] } : d,
    );
    onChangeItinerary(
      { ...itinerary, days: nextDays },
      `เพิ่ม "${place.name}" ลงช่วง${getPeriodInfo(period).label}แล้ว`,
    );
    setQuickPickTarget(null);
  };

  const handleRemoveScheduledItem = (dayId: string, itemId: string) => {
    const day = itinerary.days.find((d) => d.id === dayId);
    const item = day?.items.find((it) => it.id === itemId);
    const place = item ? placesById.get(item.placeId) : null;
    const nextDays = itinerary.days.map((d) =>
      d.id === dayId ? { ...d, items: d.items.filter((it) => it.id !== itemId) } : d,
    );
    onChangeItinerary(
      { ...itinerary, days: nextDays },
      `เอา "${place?.name ?? 'รายการ'}" ออกจากวันแล้ว`,
    );
  };

  const handleMoveItemWithinPeriod = (dayId: string, itemId: string, direction: -1 | 1) => {
    const day = itinerary.days.find((d) => d.id === dayId);
    if (!day) return;
    const target = day.items.find((it) => it.id === itemId);
    if (!target) return;

    const samePeriodIndices: number[] = [];
    day.items.forEach((it, idx) => {
      if (it.period === target.period) samePeriodIndices.push(idx);
    });
    const pos = samePeriodIndices.findIndex((idx) => day.items[idx].id === itemId);
    const swapPos = pos + direction;
    if (pos < 0 || swapPos < 0 || swapPos >= samePeriodIndices.length) return;

    const nextItems = [...day.items];
    const idxA = samePeriodIndices[pos];
    const idxB = samePeriodIndices[swapPos];
    [nextItems[idxA], nextItems[idxB]] = [nextItems[idxB], nextItems[idxA]];

    const nextDays = itinerary.days.map((d) => (d.id === dayId ? { ...d, items: nextItems } : d));
    onChangeItinerary({ ...itinerary, days: nextDays });
  };

  const handleAddDay = () => {
    const nextNum = itinerary.days.length + 1;
    const dateNum = 14 + itinerary.days.length;
    const newDay: ItineraryDay = {
      id: makeId('d'),
      dateLabel: `${dateNum} ม.ค. 2027`,
      title: `แผนเที่ยววันที่ ${nextNum}`,
      items: [],
    };
    setSelectedDayId(newDay.id);
    onChangeItinerary({ ...itinerary, days: [...itinerary.days, newDay] }, `เพิ่ม Day ${nextNum} แล้ว`);
  };

  const handleDeleteDay = async (day: ItineraryDay, idx: number) => {
    if (itinerary.days.length <= 1) return;
    const confirmed = await onAskConfirm(
      `ต้องการลบ Day ${idx + 1} (${day.title}) ใช่หรือไม่? สถานที่ข้างในจะยังอยู่ในคลังที่เที่ยว`,
      `ลบ Day ${idx + 1}`,
    );
    if (!confirmed) return;

    const nextDays = itinerary.days.filter((d) => d.id !== day.id);
    setSelectedDayId(nextDays[Math.max(0, idx - 1)]?.id ?? '');
    onChangeItinerary({ ...itinerary, days: nextDays }, 'ลบวันออกจากแผนแล้ว');
  };

  const handleUpdateDayTitle = (dayId: string, rawTitle: string, dayIdx: number) => {
    const trimmed = rawTitle.trim() || `แผนเที่ยววันที่ ${dayIdx + 1}`;
    const current = itinerary.days.find((d) => d.id === dayId);
    if (!current || current.title === trimmed) return;
    const nextDays = itinerary.days.map((d) => (d.id === dayId ? { ...d, title: trimmed } : d));
    onChangeItinerary({ ...itinerary, days: nextDays }, 'บันทึกชื่อวันแล้ว');
  };

  const handleResetSample = async () => {
    const confirmed = await onAskConfirm(
      'รีเซ็ตแผนการเที่ยวและคลังที่เที่ยวกลับเป็นข้อมูลตัวอย่างเริ่มต้นทั้งหมด?',
      'รีเซ็ตข้อมูล',
    );
    if (!confirmed) return;
    const fresh = structuredClone(DEFAULT_ITINERARY);
    setSelectedDayId(fresh.days[0]?.id ?? '');
    onChangeItinerary(fresh, 'รีเซ็ตข้อมูลแผนการเที่ยวเรียบร้อย');
  };

  const handleDropIntoTarget = (targetDayId: string, targetPeriod: ItineraryPeriod | null) => {
    if (!dragPayload) return;
    setDragOverTarget(null);

    if (dragPayload.type === 'pool') {
      const place = placesById.get(dragPayload.placeId);
      if (!place) return;
      const periodToUse: ItineraryPeriod = targetPeriod ?? 'morning';
      const newItem: ItineraryScheduledItem = {
        id: makeId('s'),
        placeId: place.id,
        period: periodToUse,
        timeNote: '',
        transitNote: '',
      };
      const nextDays = itinerary.days.map((d) =>
        d.id === targetDayId ? { ...d, items: [...d.items, newItem] } : d,
      );
      onChangeItinerary(
        { ...itinerary, days: nextDays },
        `เพิ่ม "${place.name}" ลงช่วง${getPeriodInfo(periodToUse).label}แล้ว`,
      );
    } else if (dragPayload.type === 'scheduled') {
      const fromDay = itinerary.days.find((d) => d.id === dragPayload.fromDayId);
      const found = fromDay?.items.find((it) => it.id === dragPayload.itemId);
      if (!found) return;

      const moved: ItineraryScheduledItem = {
        ...found,
        period: targetPeriod ?? found.period,
      };
      const nextDays = itinerary.days.map((d) => {
        let items = d.items;
        if (d.id === dragPayload.fromDayId) {
          items = items.filter((it) => it.id !== dragPayload.itemId);
        }
        if (d.id === targetDayId) {
          items = [...items, moved];
        }
        return { ...d, items };
      });
      const place = placesById.get(moved.placeId);
      onChangeItinerary(
        { ...itinerary, days: nextDays },
        `ย้าย "${place?.name ?? 'รายการ'}" เรียบร้อย`,
      );
    }
    setDragPayload(null);
  };

  const schedPreviewPlace = schedPlaceId ? placesById.get(schedPlaceId) : null;

  return (
    <div className="itin-root">
      <div className={`itin-split ${viewMode === 'overview' ? 'itin-split-overview' : ''}`}>
        {/* LEFT: Places Pool */}
        <aside className="itin-card itin-pool-wrap" aria-label="คลังสถานที่เที่ยว">
          <div className="itin-card-head">
            <h2 className="itin-card-title">
              <span>คลังที่เที่ยว</span>
              <span className="itin-tag itin-tag-blue">
                {filteredPlaces.length}/{itinerary.places.length}
              </span>
            </h2>
            <button
              type="button"
              className="itin-btn itin-btn-primary itin-btn-sm"
              onClick={openAddPlaceModal}
            >
              <IconPlus />
              <span>เพิ่มที่เที่ยว</span>
            </button>
          </div>

          <div className="itin-pool-filters">
            <div className="itin-input-affix">
              <span className="itin-input-prefix">
                <IconSearch />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อสถานที่, โซน หรือโน้ต..."
                aria-label="ค้นหาสถานที่เที่ยว"
              />
            </div>

            <div className="itin-filter-section">
              <span className="itin-filter-label">โซนพื้นที่</span>
              <div className="itin-tag-group">
                <button
                  type="button"
                  className={`itin-tag-checkable ${filterZone === 'ALL' ? 'checked' : ''}`}
                  onClick={() => setFilterZone('ALL')}
                >
                  ทั้งหมด
                </button>
                {ZONES.filter(
                  (z) => z.id !== 'อื่นๆ' || itinerary.places.some((p) => p.zone === 'อื่นๆ'),
                ).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    className={`itin-tag-checkable ${filterZone === z.id ? 'checked' : ''}`}
                    onClick={() => setFilterZone(z.id)}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="itin-filter-section">
              <span className="itin-filter-label">หมวดหมู่</span>
              <div className="itin-tag-group">
                <button
                  type="button"
                  className={`itin-tag-checkable ${filterCat === 'ALL' ? 'checked' : ''}`}
                  onClick={() => setFilterCat('ALL')}
                >
                  ทั้งหมด
                </button>
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`itin-tag-checkable ${filterCat === c.id ? 'checked' : ''}`}
                    onClick={() => setFilterCat(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="itin-pool-meta">
              <label className="itin-checkbox">
                <input
                  type="checkbox"
                  checked={hideScheduled}
                  onChange={(e) => setHideScheduled(e.target.checked)}
                />
                <span>ซ่อนที่จัดลงแผนแล้ว</span>
              </label>
              <span>ยังไม่จัดลงวัน {unassignedCount} แห่ง</span>
            </div>
          </div>

          <div className="itin-pool-list">
            {filteredPlaces.length === 0 ? (
              <div className="itin-empty-pool">
                <div>ไม่พบสถานที่ที่ตรงกับเงื่อนไข</div>
                <button
                  type="button"
                  className="itin-btn itin-btn-sm"
                  onClick={() => {
                    setFilterZone('ALL');
                    setFilterCat('ALL');
                    setSearchQuery('');
                    setHideScheduled(false);
                  }}
                >
                  ล้างตัวกรอง
                </button>
              </div>
            ) : (
              filteredPlaces.map((place) => {
                const z = getZoneInfo(place.zone);
                const scheds = schedulesByPlaceId.get(place.id) ?? [];
                const isSched = scheds.length > 0;
                const isDragging =
                  dragPayload?.type === 'pool' && dragPayload.placeId === place.id;

                return (
                  <article
                    key={place.id}
                    className={`itin-place-item ${isSched ? 'is-scheduled' : ''} ${isDragging ? 'dragging' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      setDragPayload({ type: 'pool', placeId: place.id });
                      e.dataTransfer.effectAllowed = 'copyMove';
                      e.dataTransfer.setData('text/plain', place.id);
                    }}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setDragOverTarget(null);
                    }}
                  >
                    <div className="itin-place-head">
                      <span className="itin-drag-handle" title="ลากไปวางในตารางด้านขวา">
                        <IconGrip />
                      </span>
                      <h3 className="itin-place-title">{place.name}</h3>
                    </div>

                    <div className="itin-place-tags">
                      <span className={`itin-tag ${z.tagCls}`}>{z.label}</span>
                      <span className="itin-tag itin-tag-default">{place.category}</span>
                      {scheds.map((s, idx) => (
                        <span key={`${s.dayId}-${idx}`} className="itin-tag itin-tag-green">
                          Day {s.dayIndex} · {s.periodLabel}
                        </span>
                      ))}
                    </div>

                    {place.note ? <p className="itin-place-desc">{place.note}</p> : null}

                    <div className="itin-place-foot">
                      <a
                        className="itin-btn itin-btn-link itin-btn-sm"
                        href={getPlaceMapsUrl(place)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <IconPin />
                        <span>Maps</span>
                        <IconExt />
                      </a>
                      <div className="itin-place-foot-actions">
                        <button
                          type="button"
                          className="itin-btn itin-btn-text itin-btn-sm"
                          onClick={() => openEditPlaceModal(place)}
                          title="แก้ไขสถานที่"
                          aria-label={`แก้ไข ${place.name}`}
                        >
                          <IconEdit />
                        </button>
                        <button
                          type="button"
                          className="itin-btn itin-btn-text itin-btn-dangerous itin-btn-sm"
                          onClick={() => void handleDeletePlace(place)}
                          title="ลบสถานที่"
                          aria-label={`ลบ ${place.name}`}
                        >
                          <IconTrash />
                        </button>
                        <button
                          type="button"
                          className="itin-btn itin-btn-sm"
                          onClick={() => openAssignModal(place.id)}
                        >
                          <IconPlus />
                          <span>จัดลงวัน</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT: Day Planner */}
        <section className="itin-planner-col" aria-label="ตารางแผนการเที่ยวรายวัน">
          <div className="itin-card itin-toolbar">
            <div className="itin-toolbar-top">
              <div className="itin-segmented" role="group" aria-label="สลับมุมมองตาราง">
                <button
                  type="button"
                  className={`itin-segmented-item ${viewMode === 'day' ? 'selected' : ''}`}
                  onClick={() => setViewMode('day')}
                >
                  <IconCalendar />
                  <span>ทีละวัน (Day View)</span>
                </button>
                <button
                  type="button"
                  className={`itin-segmented-item ${viewMode === 'overview' ? 'selected' : ''}`}
                  onClick={() => setViewMode('overview')}
                >
                  <IconGrid />
                  <span>ภาพรวมทุกวัน (Overview)</span>
                </button>
              </div>

              <div className="itin-toolbar-right">
                <div className="itin-trip-summary">
                  <span>
                    รวม <strong>{itinerary.days.length}</strong> วัน
                  </span>
                  <span className="itin-divider-v" />
                  <span>
                    จัดลงแผนแล้ว <strong>{totalScheduled}</strong> จุด
                  </span>
                  <span className="itin-divider-v" />
                  <span>
                    คลังทั้งหมด <strong>{itinerary.places.length}</strong> แห่ง
                  </span>
                </div>
                <button
                  type="button"
                  className="itin-btn itin-btn-sm"
                  onClick={() => void handleResetSample()}
                  title="รีเซ็ตข้อมูลตัวอย่าง"
                >
                  <IconReload />
                  <span>รีเซ็ต</span>
                </button>
              </div>
            </div>

            <div className="itin-day-tabs">
              {viewMode === 'overview' ? (
                <>
                  <span className="itin-overview-hint">
                    ลากการ์ดจากคลังซ้าย หรือลากข้ามวันได้เลย · คลิกที่หัวการ์ดของแต่ละวันเพื่อเข้าไปแก้ไขละเอียด
                  </span>
                  <button
                    type="button"
                    className="itin-btn itin-btn-dashed"
                    style={{ marginLeft: 'auto' }}
                    onClick={handleAddDay}
                  >
                    <IconPlus />
                    <span>เพิ่มวัน</span>
                  </button>
                </>
              ) : (
                <>
                  {itinerary.days.map((day, idx) => {
                    const isActive = day.id === activeDayId;
                    return (
                      <button
                        key={day.id}
                        type="button"
                        className={`itin-day-tab-btn ${isActive ? 'active' : ''}`}
                        onClick={() => setSelectedDayId(day.id)}
                      >
                        <div className="itin-day-tab-top">
                          <span>Day {idx + 1}</span>
                          <span className="itin-day-tab-count">{day.items.length} จุด</span>
                        </div>
                        <span className="itin-day-tab-date">{day.dateLabel}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="itin-btn itin-btn-dashed itin-add-day-btn"
                    onClick={handleAddDay}
                  >
                    <IconPlus />
                    <span>เพิ่มวัน</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {viewMode === 'day' ? (
            activeDay ? (
              <>
                <div className="itin-card itin-day-header-card">
                  <div className="itin-day-header-main">
                    <div className="itin-day-header-meta">
                      <span className="itin-tag itin-tag-blue">
                        Day {activeDayIndex + 1} · {activeDay.dateLabel}
                      </span>
                      {Array.from(
                        new Set(
                          activeDay.items
                            .map((it) => placesById.get(it.placeId)?.zone)
                            .filter((z): z is ItineraryZone => Boolean(z)),
                        ),
                      ).map((zId) => {
                        const z = getZoneInfo(zId);
                        return (
                          <span key={zId} className={`itin-tag ${z.tagCls}`}>
                            {z.label}
                          </span>
                        );
                      })}
                      {activeDay.items.length === 0 ? (
                        <span className="itin-muted-xs">ยังไม่มีสถานที่ในวันนี้</span>
                      ) : null}
                    </div>
                    <input
                      key={activeDay.id}
                      type="text"
                      className="itin-day-title-input"
                      defaultValue={activeDay.title}
                      onBlur={(e) =>
                        handleUpdateDayTitle(activeDay.id, e.target.value, activeDayIndex)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        }
                      }}
                      placeholder="ตั้งชื่อธีมของวันนี้..."
                      aria-label="ชื่อหัวข้อของวันนี้"
                    />
                  </div>
                  {itinerary.days.length > 1 ? (
                    <button
                      type="button"
                      className="itin-btn itin-btn-dangerous itin-btn-sm"
                      onClick={() => void handleDeleteDay(activeDay, activeDayIndex)}
                    >
                      <IconTrash />
                      <span>ลบ Day {activeDayIndex + 1}</span>
                    </button>
                  ) : null}
                </div>

                <div className="itin-periods-list">
                  {PERIODS.map((period) => {
                    const items = activeDay.items.filter((it) => it.period === period.id);
                    const dropKey = `period:${activeDay.id}:${period.id}`;
                    const isOver = dragOverTarget === dropKey;

                    return (
                      <section
                        key={period.id}
                        className={`itin-card itin-period-card ${isOver ? 'drag-over' : ''}`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverTarget !== dropKey) setDragOverTarget(dropKey);
                        }}
                        onDragLeave={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                            setDragOverTarget((cur) => (cur === dropKey ? null : cur));
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropIntoTarget(activeDay.id, period.id);
                        }}
                      >
                        <div className="itin-period-head">
                          <div className="itin-period-title-wrap">
                            <span className={`itin-period-dot ${period.dotCls}`} />
                            <span className="itin-period-name">{period.label}</span>
                            <span className="itin-period-range">{period.hint}</span>
                            {items.length > 0 ? (
                              <span className="itin-badge-count">{items.length}</span>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            className="itin-btn itin-btn-sm"
                            onClick={() => {
                              setQuickPickSearch('');
                              setQuickPickTarget({ dayId: activeDay.id, period: period.id });
                            }}
                          >
                            <IconPlus />
                            <span>เลือกจากคลัง</span>
                          </button>
                        </div>

                        <div className="itin-period-body">
                          {items.length === 0 ? (
                            <div className="itin-empty-drop">
                              ลากสถานที่จากคลังด้านซ้ายมาวางช่วง <strong>{period.label}</strong>{' '}
                              หรือกด &quot;เลือกจากคลัง&quot;
                            </div>
                          ) : (
                            items.map((item, idx) => {
                              const place = placesById.get(item.placeId);
                              if (!place) return null;
                              const z = getZoneInfo(place.zone);
                              const isDragging =
                                dragPayload?.type === 'scheduled' &&
                                dragPayload.itemId === item.id;

                              return (
                                <article
                                  key={item.id}
                                  className={`itin-sched-item ${z.borderCls} ${isDragging ? 'dragging' : ''}`}
                                  draggable
                                  onDragStart={(e) => {
                                    setDragPayload({
                                      type: 'scheduled',
                                      fromDayId: activeDay.id,
                                      itemId: item.id,
                                    });
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', item.id);
                                  }}
                                  onDragEnd={() => {
                                    setDragPayload(null);
                                    setDragOverTarget(null);
                                  }}
                                >
                                  <div className="itin-sched-top">
                                    <span className="itin-drag-handle" title="ลากย้ายช่วงเวลาได้">
                                      <IconGrip />
                                    </span>
                                    <div className="itin-sched-body">
                                      <div className="itin-sched-meta-row">
                                        <button
                                          type="button"
                                          className={`itin-time-badge ${item.timeNote ? '' : 'empty'}`}
                                          onClick={() => openEditScheduleModal(activeDay.id, item)}
                                          title="คลิกเพื่อแก้ไขเวลา"
                                        >
                                          <IconClock />
                                          <span>{item.timeNote || 'ระบุเวลา'}</span>
                                        </button>
                                        <span className={`itin-tag ${z.tagCls}`}>{z.label}</span>
                                        <span className="itin-tag itin-tag-default">
                                          {place.category}
                                        </span>
                                      </div>
                                      <h4 className="itin-sched-title">{place.name}</h4>
                                    </div>
                                  </div>

                                  {item.transitNote ? (
                                    <div className="itin-transit-alert">
                                      <IconTransit />
                                      <span>{item.transitNote}</span>
                                    </div>
                                  ) : null}

                                  {place.note ? <p className="itin-sched-note">{place.note}</p> : null}

                                  <div className="itin-sched-foot">
                                    <a
                                      className="itin-btn itin-btn-link itin-btn-sm"
                                      href={getPlaceMapsUrl(place)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <IconPin />
                                      <span>เปิด Google Maps</span>
                                      <IconExt />
                                    </a>
                                    <div className="itin-sched-actions">
                                      {idx > 0 ? (
                                        <button
                                          type="button"
                                          className="itin-btn itin-btn-text itin-btn-sm"
                                          onClick={() =>
                                            handleMoveItemWithinPeriod(activeDay.id, item.id, -1)
                                          }
                                          title="เลื่อนขึ้น"
                                          aria-label="เลื่อนขึ้น"
                                        >
                                          <IconUp />
                                        </button>
                                      ) : null}
                                      {idx < items.length - 1 ? (
                                        <button
                                          type="button"
                                          className="itin-btn itin-btn-text itin-btn-sm"
                                          onClick={() =>
                                            handleMoveItemWithinPeriod(activeDay.id, item.id, 1)
                                          }
                                          title="เลื่อนลง"
                                          aria-label="เลื่อนลง"
                                        >
                                          <IconDown />
                                        </button>
                                      ) : null}
                                      <button
                                        type="button"
                                        className="itin-btn itin-btn-sm"
                                        onClick={() => openEditScheduleModal(activeDay.id, item)}
                                      >
                                        <IconEdit />
                                        <span>เวลา / การเดินทาง</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="itin-btn itin-btn-text itin-btn-dangerous itin-btn-sm"
                                        onClick={() =>
                                          handleRemoveScheduledItem(activeDay.id, item.id)
                                        }
                                      >
                                        <IconClose />
                                        <span>เอาออก</span>
                                      </button>
                                    </div>
                                  </div>
                                </article>
                              );
                            })
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="itin-card" style={{ padding: '2rem', textAlign: 'center' }}>
                ยังไม่มีวันในแผน
              </div>
            )
          ) : (
            <div className="itin-overview-grid">
              {itinerary.days.map((day, idx) => {
                const dropKey = `ov:${day.id}`;
                const isOver = dragOverTarget === dropKey;

                return (
                  <div
                    key={day.id}
                    className={`itin-card itin-ov-col ${isOver ? 'drag-over' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverTarget !== dropKey) setDragOverTarget(dropKey);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setDragOverTarget((cur) => (cur === dropKey ? null : cur));
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropIntoTarget(day.id, null);
                    }}
                  >
                    <button
                      type="button"
                      className="itin-ov-head"
                      onClick={() => {
                        setSelectedDayId(day.id);
                        setViewMode('day');
                      }}
                      title="คลิกเพื่อแก้ไขละเอียด"
                    >
                      <div className="itin-ov-head-top">
                        <span>
                          Day {idx + 1} · {day.dateLabel}
                        </span>
                        <span>{day.items.length} จุด</span>
                      </div>
                      <div className="itin-ov-head-title">{day.title}</div>
                    </button>

                    <div className="itin-ov-body">
                      {day.items.length === 0 ? (
                        <div className="itin-empty-drop" style={{ padding: '20px 10px' }}>
                          ลากที่เที่ยวมาวางใน Day {idx + 1}
                        </div>
                      ) : (
                        PERIODS.map((p) => {
                          const pItems = day.items.filter((it) => it.period === p.id);
                          if (pItems.length === 0) return null;
                          return (
                            <div key={p.id} className="itin-ov-group">
                              <div className="itin-ov-group-label">
                                <span className={`itin-period-dot ${p.dotCls}`} />
                                <span>{p.label}</span>
                              </div>
                              {pItems.map((it) => {
                                const place = placesById.get(it.placeId);
                                if (!place) return null;
                                const z = getZoneInfo(place.zone);
                                return (
                                  <div
                                    key={it.id}
                                    className={`itin-ov-item ${z.borderCls}`}
                                    draggable
                                    onDragStart={(e) => {
                                      setDragPayload({
                                        type: 'scheduled',
                                        fromDayId: day.id,
                                        itemId: it.id,
                                      });
                                      e.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragEnd={() => {
                                      setDragPayload(null);
                                      setDragOverTarget(null);
                                    }}
                                  >
                                    <div className="itin-ov-item-name">{place.name}</div>
                                    <div className="itin-ov-item-meta">
                                      {it.timeNote ? (
                                        <span className="itin-ov-time">
                                          <IconClock /> {it.timeNote}
                                        </span>
                                      ) : null}
                                      <span className={`itin-tag itin-tag-xs ${z.tagCls}`}>
                                        {z.label}
                                      </span>
                                    </div>
                                    {it.transitNote ? (
                                      <div className="itin-ov-transit">
                                        <IconTransit />
                                        <span>{it.transitNote}</span>
                                      </div>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal: Add / Edit Place */}
      {placeModalOpen ? (
        <div
          className="itin-modal-mask"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPlaceModalOpen(false);
          }}
        >
          <div className="itin-modal" role="dialog" aria-modal="true" aria-labelledby="itin-place-modal-title">
            <div className="itin-modal-header">
              <h3 className="itin-modal-title" id="itin-place-modal-title">
                {editingPlaceId ? 'แก้ไขสถานที่เที่ยว' : 'เพิ่มสถานที่เที่ยวใหม่'}
              </h3>
              <button
                type="button"
                className="itin-modal-close"
                onClick={() => setPlaceModalOpen(false)}
                aria-label="ปิด"
              >
                <IconClose />
              </button>
            </div>
            <form onSubmit={handleSavePlace}>
              <div className="itin-modal-body">
                <div className="itin-form-item">
                  <label htmlFor="itin-place-name">ชื่อสถานที่ *</label>
                  <input
                    id="itin-place-name"
                    type="text"
                    className="itin-input"
                    required
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    placeholder="เช่น ศูนย์อนุรักษ์หมีแพนด้าเฉิงตู"
                  />
                </div>

                <div className="itin-form-grid-2">
                  <div className="itin-form-item">
                    <label htmlFor="itin-place-zone">โซนพื้นที่</label>
                    <select
                      id="itin-place-zone"
                      className="itin-select"
                      value={placeZone}
                      onChange={(e) => setPlaceZone(e.target.value as ItineraryZone)}
                    >
                      {ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="itin-form-item">
                    <label htmlFor="itin-place-cat">หมวดหมู่</label>
                    <select
                      id="itin-place-cat"
                      className="itin-select"
                      value={placeCat}
                      onChange={(e) => setPlaceCat(e.target.value as ItineraryCategory)}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="itin-form-item">
                  <label htmlFor="itin-place-maps">
                    ลิงก์ Google Maps (เว้นว่างได้ ระบบจะสร้างลิงก์ค้นหาให้อัตโนมัติ)
                  </label>
                  <input
                    id="itin-place-maps"
                    type="url"
                    className="itin-input"
                    value={placeMapsUrl}
                    onChange={(e) => setPlaceMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                  />
                </div>

                <div className="itin-form-item">
                  <label htmlFor="itin-place-note">โน้ตสั้นๆ / ไฮไลต์</label>
                  <textarea
                    id="itin-place-note"
                    className="itin-textarea"
                    rows={2}
                    value={placeNote}
                    onChange={(e) => setPlaceNote(e.target.value)}
                    placeholder="เช่น ควรไปเช้าๆ คนไม่เยอะ, มีกระเช้าขึ้นยอดเขา"
                  />
                </div>
              </div>
              <div className="itin-modal-footer">
                <button
                  type="button"
                  className="itin-btn"
                  onClick={() => setPlaceModalOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="itin-btn itin-btn-primary">
                  บันทึกสถานที่
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Assign / Edit Scheduled Item */}
      {schedModalOpen ? (
        <div
          className="itin-modal-mask"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSchedModalOpen(false);
          }}
        >
          <div className="itin-modal" role="dialog" aria-modal="true" aria-labelledby="itin-sched-modal-title">
            <div className="itin-modal-header">
              <h3 className="itin-modal-title" id="itin-sched-modal-title">
                {schedMode === 'edit' ? 'แก้ไขเวลาและโน้ตการเดินทาง' : 'จัดสถานที่ลงแผนการเที่ยว'}
              </h3>
              <button
                type="button"
                className="itin-modal-close"
                onClick={() => setSchedModalOpen(false)}
                aria-label="ปิด"
              >
                <IconClose />
              </button>
            </div>
            <form onSubmit={handleSaveSchedule}>
              <div className="itin-modal-body">
                <div className="itin-preview-box">
                  <div className="itin-preview-kicker">สถานที่ที่เลือก</div>
                  <div className="itin-preview-name">{schedPreviewPlace?.name ?? ''}</div>
                </div>

                <div className="itin-form-grid-2">
                  <div className="itin-form-item">
                    <label htmlFor="itin-sched-day">เลือกวัน</label>
                    <select
                      id="itin-sched-day"
                      className="itin-select"
                      value={schedDayId}
                      onChange={(e) => setSchedDayId(e.target.value)}
                    >
                      {itinerary.days.map((d, i) => (
                        <option key={d.id} value={d.id}>
                          Day {i + 1} ({d.dateLabel}) — {d.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="itin-form-item">
                    <label htmlFor="itin-sched-period">ช่วงเวลา</label>
                    <select
                      id="itin-sched-period"
                      className="itin-select"
                      value={schedPeriod}
                      onChange={(e) => setSchedPeriod(e.target.value as ItineraryPeriod)}
                    >
                      {PERIODS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} ({p.hint})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="itin-form-item">
                  <label htmlFor="itin-sched-time">เวลาเพิ่มเติม (ไม่บังคับ)</label>
                  <input
                    id="itin-sched-time"
                    type="text"
                    className="itin-input"
                    value={schedTimeNote}
                    onChange={(e) => setSchedTimeNote(e.target.value)}
                    placeholder="เช่น 08:30–11:30 หรือ 19:00"
                  />
                </div>

                <div className="itin-form-item">
                  <label htmlFor="itin-sched-transit">โน้ตการเดินทาง / เวลาขับรถ (ไม่บังคับ)</label>
                  <input
                    id="itin-sched-transit"
                    type="text"
                    className="itin-input"
                    value={schedTransitNote}
                    onChange={(e) => setSchedTransitNote(e.target.value)}
                    placeholder="เช่น ขับรถจากเฉิงตู ~3.5 ชม. หรือ รถไฟใต้ดินสาย 2"
                  />
                </div>
              </div>
              <div className="itin-modal-footer">
                <button
                  type="button"
                  className="itin-btn"
                  onClick={() => setSchedModalOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="itin-btn itin-btn-primary">
                  บันทึกลงตาราง
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Quick Pick from Pool */}
      {quickPickTarget ? (
        <div
          className="itin-modal-mask"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickPickTarget(null);
          }}
        >
          <div className="itin-modal" role="dialog" aria-modal="true" aria-labelledby="itin-quickpick-title">
            <div className="itin-modal-header">
              <h3 className="itin-modal-title" id="itin-quickpick-title">
                เลือกที่เที่ยวลง Day{' '}
                {itinerary.days.findIndex((d) => d.id === quickPickTarget.dayId) + 1} · ช่วง
                {getPeriodInfo(quickPickTarget.period).label}
              </h3>
              <button
                type="button"
                className="itin-modal-close"
                onClick={() => setQuickPickTarget(null)}
                aria-label="ปิด"
              >
                <IconClose />
              </button>
            </div>
            <div className="itin-modal-body">
              <div className="itin-input-affix">
                <span className="itin-input-prefix">
                  <IconSearch />
                </span>
                <input
                  type="text"
                  value={quickPickSearch}
                  onChange={(e) => setQuickPickSearch(e.target.value)}
                  placeholder="พิมพ์ค้นหาชื่อสถานที่..."
                  autoFocus
                />
              </div>
              <div className="itin-quick-pick-list">
                {quickPickFiltered.length === 0 ? (
                  <div className="itin-empty-pool">ไม่พบสถานที่</div>
                ) : (
                  quickPickFiltered.map((p) => {
                    const z = getZoneInfo(p.zone);
                    const scheds = schedulesByPlaceId.get(p.id) ?? [];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="itin-quick-pick-row"
                        onClick={() => handleQuickPickPlace(p)}
                      >
                        <div>
                          <div className="itin-quick-pick-name">{p.name}</div>
                          <div className="itin-place-tags" style={{ margin: '4px 0 0' }}>
                            <span className={`itin-tag ${z.tagCls}`}>{z.label}</span>
                            {scheds.length > 0 ? (
                              <span className="itin-tag itin-tag-green">
                                จัดแล้ว ({scheds.map((s) => `D${s.dayIndex}`).join(', ')})
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <span className="itin-quick-pick-add">เพิ่ม</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
            <div className="itin-modal-footer">
              <button
                type="button"
                className="itin-btn"
                onClick={() => setQuickPickTarget(null)}
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
