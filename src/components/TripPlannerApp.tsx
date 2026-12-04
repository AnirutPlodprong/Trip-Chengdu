'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Code,
  Container,
  Flex,
  Heading,
  HStack,
  Tabs,
  Text,
} from '@chakra-ui/react';
import { AccommodationsTab } from '@/components/AccommodationsTab';
import { ItineraryTab } from '@/components/ItineraryTab';
import { RentalsTab } from '@/components/RentalsTab';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { HotelModal, type HotelFormValues } from '@/components/modals/HotelModal';
import {
  MediaLightboxModal,
  type MediaLightboxData,
} from '@/components/modals/MediaLightboxModal';
import { QuickTagModal } from '@/components/modals/QuickTagModal';
import { RentalModal, type RentalFormValues } from '@/components/modals/RentalModal';
import { TagManagerModal } from '@/components/modals/TagManagerModal';
import { TAG_COLOR_PALETTE } from '@/data/tripDefaults';
import {
  apiCreateHotel,
  apiCreateRental,
  apiCreateTag,
  apiDeleteHotel,
  apiDeleteRental,
  apiDeleteTag,
  apiToggleChecklist,
  apiToggleHotelTag,
  apiUpdateHotel,
  apiUpdateItinerary,
  apiUpdateRental,
  apiUpdateSim,
  apiUpdateTag,
  fetchTripState,
} from '@/lib/tripApi';
import {
  buildGoogleMapsUrl,
  cloneDefaultState,
  computeHotelStatus,
  loadTripState,
  saveTripState,
} from '@/lib/tripUtils';
import type {
  ActiveTabId,
  HotelItem,
  ItineraryState,
  RentalItem,
  SimConfig,
  TagItem,
  TripState,
} from '@/types/trip';

type StorageMode = 'loading' | 'database' | 'local';

function makeClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const TAB_ITEMS: Array<{
  id: ActiveTabId;
  label: string;
}> = [
  {
    id: 'accommodations',
    label: 'ที่พักเฉิงตู & รอบเมือง',
  },
  {
    id: 'rentals',
    label: 'ข้อมูลรถเช่า & คำนวณงบ',
  },
  {
    id: 'itinerary',
    label: 'วางแผนการเที่ยว',
  },
];

export function TripPlannerApp() {
  const [state, setState] = useState<TripState>(() => cloneDefaultState());
  const [storageMode, setStorageMode] = useState<StorageMode>('loading');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTabId>('accommodations');

  // Modal states
  const [hotelModalState, setHotelModalState] = useState<{
    open: boolean;
    hotel: HotelItem | null;
  }>({ open: false, hotel: null });
  const [quickTagHotelId, setQuickTagHotelId] = useState<string | null>(null);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [lightboxData, setLightboxData] = useState<MediaLightboxData | null>(null);
  const [rentalModalState, setRentalModalState] = useState<{
    open: boolean;
    rental: RentalItem | null;
  }>({ open: false, rental: null });
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    okLabel: string;
  }>({ open: false, message: '', okLabel: 'ยืนยัน' });

  const confirmResolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  // Toast notification state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync / concurrency tracking refs
  const stateRef = useRef<TripState>(state);
  const storageModeRef = useRef<StorageMode>(storageMode);
  const pendingMutationsRef = useRef(0);
  const isSyncingRef = useRef(false);
  const lastSyncMsRef = useRef(0);
  const simSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    storageModeRef.current = storageMode;
  }, [storageMode]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  }, []);

  const markSyncedNow = useCallback(() => {
    lastSyncMsRef.current = Date.now();
    setLastSyncedAt(
      new Date().toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    );
  }, []);

  const syncFromServer = useCallback(
    async (options?: { silent?: boolean; force?: boolean; showSpinner?: boolean }) => {
      const silent = options?.silent ?? true;
      const force = options?.force ?? false;
      const showSpinner = options?.showSpinner ?? false;
      if (isSyncingRef.current) return;
      if (!force && pendingMutationsRef.current > 0) return;

      isSyncingRef.current = true;
      if (showSpinner) setIsSyncing(true);
      try {
        const res = await fetchTripState();
        if (res.mode === 'database' && res.state) {
          setStorageMode('database');
          setState(res.state);
          markSyncedNow();
          if (!silent) showToast('ซิงก์ข้อมูลล่าสุดจากฐานข้อมูลแล้ว');
        } else {
          setStorageMode('local');
          setState(loadTripState());
          if (!silent) showToast('กำลังทำงานในโหมดบันทึกในเครื่อง (ยังไม่ได้ต่อ Netlify DB)');
        }
      } catch (err) {
        if (storageModeRef.current === 'loading') {
          setStorageMode('local');
          setState(loadTripState());
        }
        if (!silent || storageModeRef.current === 'loading') {
          const msg = err instanceof Error ? err.message : 'เชื่อมต่อฐานข้อมูลไม่สำเร็จ';
          showToast(msg);
        }
      } finally {
        isSyncingRef.current = false;
        if (showSpinner) setIsSyncing(false);
      }
    },
    [markSyncedNow, showToast],
  );

  // Initial load from /api/trip (with automatic localStorage fallback if DB isn't configured)
  useEffect(() => {
    let active = true;
    fetchTripState()
      .then((res) => {
        if (!active) return;
        if (res.mode === 'database' && res.state) {
          setStorageMode('database');
          setState(res.state);
          markSyncedNow();
        } else {
          setStorageMode('local');
          setState(loadTripState());
        }
      })
      .catch((err) => {
        if (!active) return;
        setStorageMode('local');
        setState(loadTripState());
        const msg = err instanceof Error ? err.message : 'เชื่อมต่อฐานข้อมูลไม่สำเร็จ';
        showToast(msg);
      });
    return () => {
      active = false;
    };
  }, [markSyncedNow, showToast]);

  // Keep shared database state fresh when returning to tab or periodically in background
  useEffect(() => {
    if (storageMode !== 'database') return;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastSyncMsRef.current < 5000) return;
      void syncFromServer({ silent: true });
    };

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromServer({ silent: true });
      }
    }, 20000);

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [storageMode, syncFromServer]);

  const commitLocalState = useCallback(
    (updater: (prev: TripState) => TripState) => {
      setState((prev) => {
        const next = updater(prev);
        if (storageModeRef.current === 'local') {
          const saved = saveTripState(next);
          if (!saved) {
            showToast('พื้นที่จัดเก็บเต็ม — รูปอัปโหลดอาจมีขนาดใหญ่เกินไป ลองใช้ลิงก์รูปแทน');
          }
        }
        return next;
      });
    },
    [showToast],
  );

  const runDbMutation = useCallback(
    async <T,>(operation: () => Promise<T>, onSuccess?: (result: T) => void) => {
      pendingMutationsRef.current += 1;
      try {
        const result = await operation();
        onSuccess?.(result);
        markSyncedNow();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'บันทึกข้อมูลลงฐานข้อมูลไม่สำเร็จ';
        showToast(msg);
        await syncFromServer({ silent: true, force: true });
      } finally {
        pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
      }
    },
    [markSyncedNow, showToast, syncFromServer],
  );

  const askConfirmation = useCallback((message: string, okLabel = 'ยืนยัน') => {
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({ open: true, message, okLabel });
    });
  }, []);

  const handleConfirmResolve = useCallback((confirmed: boolean) => {
    setConfirmState((prev) => ({ ...prev, open: false }));
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    resolver?.(confirmed);
  }, []);

  // ============ Hotel Handlers ============
  const handleToggleStar = useCallback(
    (hotelId: string) => {
      const target = stateRef.current.hotels.find((h) => h.id === hotelId);
      if (!target) return;
      const nextStarred = !target.starred;

      commitLocalState((prev) => ({
        ...prev,
        hotels: prev.hotels.map((h) => (h.id === hotelId ? { ...h, starred: nextStarred } : h)),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiUpdateHotel(hotelId, { starred: nextStarred }),
          ({ hotel }) => {
            setState((prev) => ({
              ...prev,
              hotels: prev.hotels.map((h) => (h.id === hotel.id ? hotel : h)),
            }));
          },
        );
      }
    },
    [commitLocalState, runDbMutation],
  );

  const handleSaveHotel = useCallback(
    (values: HotelFormValues) => {
      if (values.id) {
        const existing = stateRef.current.hotels.find((h) => h.id === values.id);
        const nextPhotos = values.photo
          ? [values.photo, ...(existing?.photos || []).slice(1).filter((p) => p !== values.photo)]
          : [];
        const nextStatus = computeHotelStatus(values.tags, values.priceMin);

        commitLocalState((prev) => ({
          ...prev,
          hotels: prev.hotels.map((h) =>
            h.id === values.id
              ? {
                  ...h,
                  name: values.name,
                  location: values.location,
                  mapQuery: `${values.name} ${values.location}`,
                  mapUrl: values.mapUrl,
                  priceMin: values.priceMin,
                  priceMax: values.priceMax,
                  priceNote: values.priceNote,
                  bookingUrl: values.bookingUrl,
                  tags: values.tags,
                  status: nextStatus,
                  photos: nextPhotos,
                }
              : h,
          ),
        }));

        if (storageModeRef.current === 'database') {
          const targetId = values.id;
          void runDbMutation(
            () =>
              apiUpdateHotel(targetId, {
                name: values.name,
                location: values.location,
                mapUrl: values.mapUrl,
                priceMin: values.priceMin,
                priceMax: values.priceMax,
                priceNote: values.priceNote,
                bookingUrl: values.bookingUrl,
                photos: nextPhotos,
                tags: values.tags,
              }),
            ({ hotel }) => {
              setState((prev) => ({
                ...prev,
                hotels: prev.hotels.map((h) => (h.id === hotel.id ? hotel : h)),
              }));
            },
          );
        }

        showToast('อัปเดตข้อมูลที่พักเรียบร้อย');
        setHotelModalState({ open: false, hotel: null });
        return;
      }

      const newId = makeClientId('h');
      const maxOrder = stateRef.current.hotels.reduce((m, item) => Math.max(m, item.order || 0), 0);
      const defaultPriceNote =
        values.priceMin !== null
          ? `${values.priceMin.toLocaleString()}${
              values.priceMax !== values.priceMin && values.priceMax !== null
                ? ` – ${values.priceMax.toLocaleString()}`
                : ''
            } ฿/คืน`
          : 'รอเช็กราคา';
      const photos = values.photo ? [values.photo] : [];
      const newHotel: HotelItem = {
        id: newId,
        order: maxOrder + 1,
        name: values.name,
        location: values.location,
        mapQuery: `${values.name} ${values.location}`,
        mapUrl: values.mapUrl,
        priceMin: values.priceMin,
        priceMax: values.priceMax,
        priceNote: values.priceNote || defaultPriceNote,
        status: computeHotelStatus(values.tags, values.priceMin),
        bookingUrl: values.bookingUrl,
        photos,
        mapImage: null,
        tags: values.tags,
        starred: false,
        isCustom: true,
      };

      commitLocalState((prev) => ({
        ...prev,
        hotels: [newHotel, ...prev.hotels],
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () =>
            apiCreateHotel({
              id: newId,
              name: values.name,
              location: values.location,
              mapUrl: values.mapUrl,
              priceMin: values.priceMin,
              priceMax: values.priceMax,
              priceNote: values.priceNote,
              bookingUrl: values.bookingUrl,
              photos,
              tags: values.tags,
            }),
          ({ hotel }) => {
            setState((prev) => ({
              ...prev,
              hotels: prev.hotels.map((h) => (h.id === newId ? hotel : h)),
            }));
          },
        );
      }

      showToast('เพิ่มที่พักใหม่เรียบร้อย');
      setHotelModalState({ open: false, hotel: null });
    },
    [commitLocalState, runDbMutation, showToast],
  );

  const handleDeleteHotel = useCallback(
    async (hotel: HotelItem) => {
      const ok = await askConfirmation(
        `ต้องการลบที่พัก "${hotel.name}" ออกจากรายการหรือไม่?`,
        'ลบที่พัก',
      );
      if (!ok) return;

      commitLocalState((prev) => ({
        ...prev,
        hotels: prev.hotels.filter((item) => item.id !== hotel.id),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(() => apiDeleteHotel(hotel.id));
      }

      showToast('ลบที่พักเรียบร้อยแล้ว');
    },
    [askConfirmation, commitLocalState, runDbMutation, showToast],
  );

  const handleCreateInlineTag = useCallback(
    (rawName: string): TagItem => {
      const existing = stateRef.current.tags.find(
        (t) => t.name.toLowerCase() === rawName.toLowerCase(),
      );
      if (existing) return existing;

      const color =
        TAG_COLOR_PALETTE[stateRef.current.tags.length % TAG_COLOR_PALETTE.length];
      const created: TagItem = {
        id: makeClientId('tag'),
        name: rawName,
        colorId: color.id,
        system: false,
      };

      commitLocalState((prev) => ({
        ...prev,
        tags: [...prev.tags, created],
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiCreateTag({ id: created.id, name: created.name, colorId: created.colorId }),
          ({ tag }) => {
            setState((prev) => ({
              ...prev,
              tags: prev.tags.some((t) => t.id === tag.id)
                ? prev.tags.map((t) => (t.id === created.id ? tag : t))
                : [...prev.tags.filter((t) => t.id !== created.id), tag],
            }));
          },
        );
      }

      return created;
    },
    [commitLocalState, runDbMutation],
  );

  const handleToggleQuickTag = useCallback(
    (hotelId: string, tagId: string, checked: boolean) => {
      commitLocalState((prev) => ({
        ...prev,
        hotels: prev.hotels.map((h) => {
          if (h.id !== hotelId) return h;
          const nextTags = checked
            ? h.tags.includes(tagId)
              ? h.tags
              : [...h.tags, tagId]
            : h.tags.filter((t) => t !== tagId);
          return {
            ...h,
            tags: nextTags,
            status: computeHotelStatus(nextTags, h.priceMin),
          };
        }),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiToggleHotelTag(hotelId, { tagId, attached: checked }),
          ({ hotel }) => {
            setState((prev) => ({
              ...prev,
              hotels: prev.hotels.map((h) => (h.id === hotel.id ? hotel : h)),
            }));
          },
        );
      }
    },
    [commitLocalState, runDbMutation],
  );

  const handleCreateAndAttachQuickTag = useCallback(
    (hotelId: string, rawName: string) => {
      const existing = stateRef.current.tags.find(
        (t) => t.name.toLowerCase() === rawName.toLowerCase(),
      );
      const color =
        TAG_COLOR_PALETTE[stateRef.current.tags.length % TAG_COLOR_PALETTE.length];
      const tempTag: TagItem =
        existing ?? {
          id: makeClientId('tag'),
          name: rawName,
          colorId: color.id,
          system: false,
        };

      commitLocalState((prev) => ({
        ...prev,
        tags: prev.tags.some((t) => t.id === tempTag.id) ? prev.tags : [...prev.tags, tempTag],
        hotels: prev.hotels.map((h) => {
          if (h.id !== hotelId || h.tags.includes(tempTag.id)) return h;
          const nextTags = [...h.tags, tempTag.id];
          return {
            ...h,
            tags: nextTags,
            status: computeHotelStatus(nextTags, h.priceMin),
          };
        }),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiToggleHotelTag(hotelId, { tagName: rawName }),
          ({ hotel, tag }) => {
            setState((prev) => {
              const nextTags = tag
                ? prev.tags.some((t) => t.id === tag.id)
                  ? prev.tags.filter((t) => t.id === tag.id || t.id !== tempTag.id)
                  : [...prev.tags.filter((t) => t.id !== tempTag.id), tag]
                : prev.tags;
              return {
                ...prev,
                tags: nextTags,
                hotels: prev.hotels.map((h) => (h.id === hotel.id ? hotel : h)),
              };
            });
          },
        );
      }
    },
    [commitLocalState, runDbMutation],
  );

  const handleAddTag = useCallback(
    (name: string, colorId: string) => {
      const newTag: TagItem = {
        id: makeClientId('tag'),
        name,
        colorId,
        system: false,
      };

      commitLocalState((prev) => ({
        ...prev,
        tags: [...prev.tags, newTag],
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiCreateTag({ id: newTag.id, name, colorId }),
          ({ tag }) => {
            setState((prev) => ({
              ...prev,
              tags: prev.tags.some((t) => t.id === tag.id)
                ? prev.tags.map((t) => (t.id === newTag.id ? tag : t))
                : [...prev.tags.filter((t) => t.id !== newTag.id), tag],
            }));
          },
        );
      }

      showToast(`เพิ่ม Tag "${name}" แล้ว`);
    },
    [commitLocalState, runDbMutation, showToast],
  );

  const handleUpdateTag = useCallback(
    (tagId: string, name: string, colorId: string) => {
      commitLocalState((prev) => ({
        ...prev,
        tags: prev.tags.map((t) => (t.id === tagId ? { ...t, name, colorId } : t)),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiUpdateTag(tagId, { name, colorId }),
          ({ tag }) => {
            setState((prev) => ({
              ...prev,
              tags: prev.tags.map((t) => (t.id === tag.id ? tag : t)),
            }));
          },
        );
      }

      showToast(`แก้ไข Tag เป็น "${name}" แล้ว`);
    },
    [commitLocalState, runDbMutation, showToast],
  );

  const handleDeleteTag = useCallback(
    (tagId: string) => {
      commitLocalState((prev) => ({
        ...prev,
        tags: prev.tags.filter((t) => t.id !== tagId),
        hotels: prev.hotels.map((h) => {
          const nextTags = h.tags.filter((tid) => tid !== tagId);
          return {
            ...h,
            tags: nextTags,
            status: computeHotelStatus(nextTags, h.priceMin),
          };
        }),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(() => apiDeleteTag(tagId));
      }

      showToast('ลบ Tag เรียบร้อยแล้ว');
    },
    [commitLocalState, runDbMutation, showToast],
  );

  // ============ Rental Handlers ============
  const handleUpdateSim = useCallback(
    (nextSim: SimConfig) => {
      commitLocalState((prev) => ({
        ...prev,
        sim: nextSim,
      }));

      if (storageModeRef.current === 'database') {
        if (simSaveTimerRef.current) clearTimeout(simSaveTimerRef.current);
        simSaveTimerRef.current = setTimeout(() => {
          void runDbMutation(
            () => apiUpdateSim(nextSim),
            ({ sim }) => {
              setState((prev) => ({ ...prev, sim }));
            },
          );
        }, 350);
      }
    },
    [commitLocalState, runDbMutation],
  );

  const handleToggleChecklist = useCallback(
    (id: string, done: boolean) => {
      commitLocalState((prev) => ({
        ...prev,
        checklist: prev.checklist.map((item) => (item.id === id ? { ...item, done } : item)),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiToggleChecklist(id, done),
          ({ item }) => {
            setState((prev) => ({
              ...prev,
              checklist: prev.checklist.map((c) => (c.id === item.id ? item : c)),
            }));
          },
        );
      }
    },
    [commitLocalState, runDbMutation],
  );

  const handleSaveRental = useCallback(
    (values: RentalFormValues) => {
      const unitLabel = values.pricingUnit === 'per_person' ? 'คน' : 'วัน';
      const packageLabel = `${values.dailyRate.toLocaleString()} ${
        values.currency === 'CNY' ? 'หยวน' : 'บาท'
      }/${unitLabel}`;

      if (values.id) {
        const targetId = values.id;
        commitLocalState((prev) => ({
          ...prev,
          rentals: prev.rentals.map((r) =>
            r.id === targetId
              ? {
                  ...r,
                  name: values.name,
                  vehicle: values.vehicle,
                  currency: values.currency,
                  pricingUnit: values.pricingUnit,
                  dailyRate: values.dailyRate,
                  packageLabel,
                  hours: values.hours,
                  route: values.route,
                  fuelIncluded: values.fuelIncluded,
                  tollIncluded: values.tollIncluded,
                  driverIncluded: values.driverIncluded,
                  notes: values.notes,
                  link: values.link,
                }
              : r,
          ),
        }));

        if (storageModeRef.current === 'database') {
          void runDbMutation(
            () =>
              apiUpdateRental(targetId, {
                name: values.name,
                vehicle: values.vehicle,
                currency: values.currency,
                pricingUnit: values.pricingUnit,
                dailyRate: values.dailyRate,
                hours: values.hours,
                route: values.route,
                fuelIncluded: values.fuelIncluded,
                tollIncluded: values.tollIncluded,
                driverIncluded: values.driverIncluded,
                notes: values.notes,
                link: values.link,
              }),
            ({ rental }) => {
              setState((prev) => ({
                ...prev,
                rentals: prev.rentals.map((r) => (r.id === rental.id ? rental : r)),
              }));
            },
          );
        }

        showToast('อัปเดตข้อมูลรถเช่าแล้ว');
        setRentalModalState({ open: false, rental: null });
        return;
      }

      const newId = makeClientId('r');
      const newRental: RentalItem = {
        id: newId,
        name: values.name,
        badge: 'ข้อมูลที่เพิ่มเอง',
        color: '#0f766e',
        soft: '#f0fdfa',
        vehicle: values.vehicle,
        currency: values.currency,
        pricingUnit: values.pricingUnit,
        dailyRate: values.dailyRate,
        packageLabel,
        route: values.route,
        hours: values.hours,
        fuelIncluded: values.fuelIncluded,
        tollIncluded: values.tollIncluded,
        driverIncluded: values.driverIncluded,
        notes: values.notes,
        link: values.link,
      };

      commitLocalState((prev) => ({
        ...prev,
        rentals: [...prev.rentals, newRental],
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () =>
            apiCreateRental({
              id: newId,
              name: values.name,
              vehicle: values.vehicle,
              currency: values.currency,
              pricingUnit: values.pricingUnit,
              dailyRate: values.dailyRate,
              hours: values.hours,
              route: values.route,
              fuelIncluded: values.fuelIncluded,
              tollIncluded: values.tollIncluded,
              driverIncluded: values.driverIncluded,
              notes: values.notes,
              link: values.link,
            }),
          ({ rental }) => {
            setState((prev) => ({
              ...prev,
              rentals: prev.rentals.map((r) => (r.id === newId ? rental : r)),
            }));
          },
        );
      }

      showToast('เพิ่มข้อมูลรถเช่าแล้ว');
      setRentalModalState({ open: false, rental: null });
    },
    [commitLocalState, runDbMutation, showToast],
  );

  const handleDeleteRental = useCallback(
    async (rental: RentalItem) => {
      const ok = await askConfirmation(`ลบข้อมูลรถเช่า "${rental.name}" หรือไม่?`, 'ลบรถเช่า');
      if (!ok) return;

      commitLocalState((prev) => ({
        ...prev,
        rentals: prev.rentals.filter((r) => r.id !== rental.id),
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(() => apiDeleteRental(rental.id));
      }

      showToast('ลบข้อมูลรถเช่าแล้ว');
    },
    [askConfirmation, commitLocalState, runDbMutation, showToast],
  );

  const handleUpdateItinerary = useCallback(
    (nextItinerary: ItineraryState, toastMessage?: string) => {
      commitLocalState((prev) => ({
        ...prev,
        itinerary: nextItinerary,
      }));

      if (storageModeRef.current === 'database') {
        void runDbMutation(
          () => apiUpdateItinerary(nextItinerary),
          ({ itinerary }) => {
            setState((prev) => ({
              ...prev,
              itinerary,
            }));
          },
        );
      }

      if (toastMessage) {
        showToast(toastMessage);
      }
    },
    [commitLocalState, runDbMutation, showToast],
  );

  const quickTagHotel = quickTagHotelId
    ? state.hotels.find((h) => h.id === quickTagHotelId) ?? null
    : null;

  const tabCounts: Record<ActiveTabId, number> = {
    accommodations: state.hotels.length,
    rentals: state.rentals.length,
    itinerary: state.itinerary.days.reduce((sum, d) => sum + d.items.length, 0),
  };

  const syncStatusLabel =
    storageMode === 'database'
      ? `ฐานข้อมูลกลาง${lastSyncedAt ? ` • ซิงก์ ${lastSyncedAt}` : ''}`
      : storageMode === 'local'
        ? 'โหมดบันทึกในเครื่อง (Local)'
        : 'กำลังเชื่อมต่อฐานข้อมูล...';

  return (
    <Box minH="100dvh" bg="#f4f6f4" color="gray.900" display="flex" flexDirection="column">
      <Tabs.Root
        value={activeTab}
        onValueChange={(details) => setActiveTab(details.value as ActiveTabId)}
        variant="plain"
        flex="1"
        display="flex"
        flexDirection="column"
      >
        <Box
          as="header"
          color="white"
          borderBottomWidth="1px"
          borderColor="whiteAlpha.200"
          backgroundImage="radial-gradient(circle at 85% 20%, rgba(20, 184, 166, 0.28), transparent 45%), radial-gradient(circle at 10% 80%, rgba(245, 158, 11, 0.16), transparent 40%), linear-gradient(135deg, #052e2b 0%, #0a3f38 52%, #134e4a 100%)"
        >
          <Container maxW="1320px" pt={6} px={{ base: 4, md: 5 }} pb={0}>
            <Flex
              wrap="wrap"
              align="flex-start"
              justify="space-between"
              gap={{ base: 4, md: 6 }}
              pb={5}
            >
              <Box>
                <Badge
                  display="inline-flex"
                  alignItems="center"
                  px={3}
                  py={1}
                  rounded="full"
                  bg="whiteAlpha.200"
                  color="teal.100"
                  borderWidth="1px"
                  borderColor="whiteAlpha.300"
                  fontSize="xs"
                  fontWeight="semibold"
                  letterSpacing="wide"
                  textTransform="none"
                  mb={2.5}
                >
                  Chengdu &amp; Western Sichuan Trip Infographic
                </Badge>
                <Heading
                  as="h1"
                  size={{ base: 'xl', md: '2xl' }}
                  fontWeight="extrabold"
                  letterSpacing="-0.015em"
                  lineHeight="1.25"
                >
                  ศูนย์รวมวางแผนทริปเฉิงตู: ที่พัก รถเช่า และแผนการเที่ยว
                </Heading>
                <Text mt={1.5} fontSize="sm" color="whiteAlpha.800" maxW="72ch">
                  สรุปข้อมูลจากเอกสาร{' '}
                  <Code
                    bg="whiteAlpha.200"
                    color="white"
                    px={1.5}
                    py={0.5}
                    rounded="sm"
                    fontSize="xs"
                  >
                    ที่พักเฉิงตู.docx
                  </Code>{' '}
                  และตารางเปรียบเทียบบริการเดินทาง — ค้นหา กรอง Tag ปักหมุด Google Maps
                  และเพิ่มรายการใหม่ได้ทันที
                </Text>
              </Box>

              <HStack gap={2.5} flexWrap="wrap" align="center">
                <Badge
                  aria-live="polite"
                  px={3}
                  py={1.5}
                  rounded="full"
                  bg="whiteAlpha.200"
                  color="white"
                  borderWidth="1px"
                  borderColor="whiteAlpha.300"
                  fontSize="xs"
                  fontWeight="medium"
                  textTransform="none"
                >
                  {syncStatusLabel}
                </Badge>
                <Button
                  size="sm"
                  rounded="full"
                  variant="outline"
                  color="white"
                  borderColor="whiteAlpha.400"
                  bg="whiteAlpha.100"
                  _hover={{ bg: 'whiteAlpha.250', borderColor: 'whiteAlpha.600' }}
                  disabled={isSyncing}
                  onClick={() =>
                    void syncFromServer({ silent: false, force: true, showSpinner: true })
                  }
                >
                  {isSyncing ? 'กำลังซิงก์...' : 'ซิงก์ข้อมูลล่าสุด'}
                </Button>
              </HStack>
            </Flex>

            <Tabs.List
              aria-label="หมวดหมู่ข้อมูลทริปเฉิงตู"
              display="flex"
              gap={2}
              overflowX="auto"
              borderBottom="none"
              pb={0}
            >
              {TAB_ITEMS.map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <Tabs.Trigger
                    key={tab.id}
                    value={tab.id}
                    px={{ base: 4, md: 5 }}
                    py={3}
                    roundedTop="xl"
                    roundedBottom="none"
                    fontWeight="bold"
                    fontSize="sm"
                    whiteSpace="nowrap"
                    bg={isSelected ? '#f4f6f4' : 'whiteAlpha.150'}
                    color={isSelected ? 'jade.900' : 'whiteAlpha.900'}
                    _hover={{
                      bg: isSelected ? '#f4f6f4' : 'whiteAlpha.250',
                      color: isSelected ? 'jade.900' : 'white',
                    }}
                    transition="all 0.15s ease"
                  >
                    <HStack gap={2}>
                      <Text as="span">{tab.label}</Text>
                      <Badge
                        px={2}
                        py={0.5}
                        rounded="full"
                        fontSize="xs"
                        fontWeight="bold"
                        bg={isSelected ? 'jade.100' : 'whiteAlpha.250'}
                        color={isSelected ? 'jade.800' : 'white'}
                      >
                        {tabCounts[tab.id]}
                      </Badge>
                    </HStack>
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>
          </Container>
        </Box>

        <Container as="main" maxW="1320px" flex="1" py={{ base: 4, md: 6 }} px={{ base: 3, md: 5 }}>
          <Tabs.Content value="accommodations" p={0}>
            <AccommodationsTab
              hotels={state.hotels}
              tags={state.tags}
              onToggleStar={handleToggleStar}
              onOpenAddHotel={() => setHotelModalState({ open: true, hotel: null })}
              onOpenEditHotel={(hotel) => setHotelModalState({ open: true, hotel })}
              onOpenManageTags={() => setTagManagerOpen(true)}
              onOpenQuickTag={(hotelId) => setQuickTagHotelId(hotelId)}
              onDeleteHotel={handleDeleteHotel}
              onOpenLightbox={(src, title, hotel) =>
                setLightboxData({
                  imageSrc: src,
                  title,
                  caption: `${hotel.location} • ${hotel.priceNote || ''}`,
                  googleMapsUrl: buildGoogleMapsUrl(hotel),
                })
              }
            />
          </Tabs.Content>

          <Tabs.Content value="rentals" p={0}>
            <RentalsTab
              rentals={state.rentals}
              checklist={state.checklist}
              sim={state.sim}
              onUpdateSim={handleUpdateSim}
              onToggleChecklist={handleToggleChecklist}
              onOpenAddRental={() => setRentalModalState({ open: true, rental: null })}
              onOpenEditRental={(rental) => setRentalModalState({ open: true, rental })}
              onDeleteRental={handleDeleteRental}
            />
          </Tabs.Content>

          <Tabs.Content value="itinerary" p={0}>
            <ItineraryTab
              itinerary={state.itinerary}
              onChangeItinerary={handleUpdateItinerary}
              onAskConfirm={askConfirmation}
            />
          </Tabs.Content>
        </Container>
      </Tabs.Root>

      <Box
        as="footer"
        textAlign="center"
        py={6}
        px={4}
        fontSize="xs"
        color="gray.500"
        borderTopWidth="1px"
        borderColor="gray.200"
        bg="white"
      >
        Chengdu Trip Infographic Planner •{' '}
        {storageMode === 'database'
          ? 'เชื่อมต่อ Netlify Database — ข้อมูลที่พักและ Tag ซิงก์ร่วมกันทุกคน'
          : 'โหมดบันทึกในเครื่อง (localStorage)'}
      </Box>

      {/* Modals */}
      <HotelModal
        open={hotelModalState.open}
        hotel={hotelModalState.hotel}
        tags={state.tags}
        onSave={handleSaveHotel}
        onCreateInlineTag={handleCreateInlineTag}
        onClose={() => setHotelModalState({ open: false, hotel: null })}
      />

      <QuickTagModal
        hotel={quickTagHotel}
        tags={state.tags}
        onToggleTag={handleToggleQuickTag}
        onCreateAndAttachTag={handleCreateAndAttachQuickTag}
        onClose={() => setQuickTagHotelId(null)}
      />

      <TagManagerModal
        open={tagManagerOpen}
        tags={state.tags}
        hotels={state.hotels}
        onAddTag={handleAddTag}
        onUpdateTag={handleUpdateTag}
        onDeleteTag={handleDeleteTag}
        onClose={() => setTagManagerOpen(false)}
      />

      <MediaLightboxModal data={lightboxData} onClose={() => setLightboxData(null)} />

      <RentalModal
        open={rentalModalState.open}
        rental={rentalModalState.rental}
        onSave={handleSaveRental}
        onClose={() => setRentalModalState({ open: false, rental: null })}
      />

      <ConfirmModal
        open={confirmState.open}
        message={confirmState.message}
        okLabel={confirmState.okLabel}
        onResolve={handleConfirmResolve}
      />

      {toastMsg ? (
        <Box
          role="status"
          aria-live="polite"
          position="fixed"
          bottom={5}
          left="50%"
          transform="translateX(-50%)"
          zIndex={1400}
          bg="jade.900"
          color="white"
          px={5}
          py={2.5}
          rounded="full"
          shadow="lg"
          fontSize="sm"
          fontWeight="medium"
          borderWidth="1px"
          borderColor="jade.700"
        >
          {toastMsg}
        </Box>
      ) : null}
    </Box>
  );
}
