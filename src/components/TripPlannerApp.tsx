'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AccommodationsTab } from '@/components/AccommodationsTab';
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
  RentalItem,
  SimConfig,
  TagItem,
  TripState,
} from '@/types/trip';

type StorageMode = 'loading' | 'database' | 'local';

interface TabPanelProps {
  id: string;
  labelledBy: string;
  active: boolean;
  onActivate: () => void;
  children: React.ReactNode;
}

function makeClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function TabPanel({ id, labelledBy, active, onActivate, children }: TabPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const onActivateRef = useRef(onActivate);

  useEffect(() => {
    onActivateRef.current = onActivate;
  }, [onActivate]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    if (active) {
      el.removeAttribute('hidden');
    } else {
      el.setAttribute('hidden', 'until-found');
    }
  }, [active]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const handleBeforeMatch = () => {
      onActivateRef.current();
    };
    el.addEventListener('beforematch', handleBeforeMatch);
    return () => el.removeEventListener('beforematch', handleBeforeMatch);
  }, []);

  return (
    <section
      ref={panelRef}
      id={id}
      className="tab-panel"
      role="tabpanel"
      aria-labelledby={labelledBy}
      hidden={!active}
    >
      {children}
    </section>
  );
}

const TAB_ITEMS: Array<{
  id: ActiveTabId;
  tabDomId: string;
  panelId: string;
  label: string;
}> = [
  {
    id: 'accommodations',
    tabDomId: 'tab-accommodations',
    panelId: 'panel-accommodations',
    label: 'ที่พักเฉิงตู & รอบเมือง',
  },
  {
    id: 'rentals',
    tabDomId: 'tab-rentals',
    panelId: 'panel-rentals',
    label: 'ข้อมูลรถเช่า & คำนวณงบ',
  },
];

export function TripPlannerApp() {
  const [state, setState] = useState<TripState>(() => cloneDefaultState());
  const [storageMode, setStorageMode] = useState<StorageMode>('loading');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTabId>('accommodations');
  const [focusGroupReady, setFocusGroupReady] = useState(false);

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

  const tablistRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef<Record<ActiveTabId, HTMLButtonElement | null>>({
    accommodations: null,
    rentals: null,
  });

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

  // Focusgroup polyfill + scroll-fade IntersectionObserver fallback
  useEffect(() => {
    if (typeof HTMLElement !== 'undefined') {
      if (Object.hasOwn(HTMLElement.prototype, 'focusGroup')) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- detect browser native focusGroup support after SSR mount
        setFocusGroupReady(true);
      } else {
        import('@microsoft/focusgroup-polyfill')
          .then(({ polyfill }) => {
            polyfill(tablistRef.current ?? document.body);
            setFocusGroupReady(true);
          })
          .catch(() => {
            // Arrow-key fallback below remains active if dynamic import fails
          });
      }
    }

    const tablist = tablistRef.current;
    if (!tablist || typeof CSS === 'undefined' || CSS.supports('animation-timeline', 'scroll()')) {
      return;
    }

    const first = tablist.firstElementChild;
    const last = tablist.lastElementChild;
    if (!first || !last) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          tablist.classList.toggle(
            target === first ? 'more-start' : 'more-end',
            intersectionRatio < 1,
          );
        }
      },
      { root: tablist, threshold: 1, rootMargin: '1px' },
    );

    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, []);

  const selectTab = useCallback((nextTab: ActiveTabId, moveFocus = false) => {
    setActiveTab(nextTab);
    const btn = tabButtonRefs.current[nextTab];
    if (btn) {
      try {
        btn.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          container: 'nearest',
        } as ScrollIntoViewOptions);
      } catch {
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      if (moveFocus) btn.focus();
    }
  }, []);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (focusGroupReady) return;

    let targetIdx: number | null = null;
    if (e.key === 'ArrowRight') targetIdx = (idx + 1) % TAB_ITEMS.length;
    else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + TAB_ITEMS.length) % TAB_ITEMS.length;
    else if (e.key === 'Home') targetIdx = 0;
    else if (e.key === 'End') targetIdx = TAB_ITEMS.length - 1;

    if (targetIdx !== null) {
      e.preventDefault();
      selectTab(TAB_ITEMS[targetIdx].id, true);
    }
  };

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

  const quickTagHotel = quickTagHotelId
    ? state.hotels.find((h) => h.id === quickTagHotelId) ?? null
    : null;

  const tabCounts: Record<ActiveTabId, number> = {
    accommodations: state.hotels.length,
    rentals: state.rentals.length,
  };

  const syncStatusLabel =
    storageMode === 'database'
      ? `ฐานข้อมูลกลาง${lastSyncedAt ? ` • ซิงก์ ${lastSyncedAt}` : ''}`
      : storageMode === 'local'
        ? 'โหมดบันทึกในเครื่อง (Local)'
        : 'กำลังเชื่อมต่อฐานข้อมูล...';

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="header-top">
            <div>
              <div className="eyebrow">
                <span>Chengdu &amp; Western Sichuan Trip Infographic</span>
              </div>
              <h1 className="site-title">ศูนย์รวมวางแผนทริปเฉิงตู: ที่พัก และรถเช่า</h1>
              <p className="site-subtitle">
                สรุปข้อมูลจากเอกสาร <code>ที่พักเฉิงตู.docx</code> และตารางเปรียบเทียบบริการเดินทาง —
                ค้นหา กรอง Tag ปักหมุด Google Maps และเพิ่มรายการใหม่ได้ทันที
              </p>
            </div>

            <div className="header-sync-bar">
              <span className="sync-status-pill" aria-live="polite">
                {syncStatusLabel}
              </span>
              <button
                type="button"
                className="sync-refresh-btn"
                disabled={isSyncing}
                onClick={() =>
                  void syncFromServer({ silent: false, force: true, showSpinner: true })
                }
              >
                <span>{isSyncing ? 'กำลังซิงก์...' : 'ซิงก์ข้อมูลล่าสุด'}</span>
              </button>
            </div>
          </div>

          {/* Accessible Single-Row Tablist */}
          <div className="tabs-bar-wrap">
            <div
              ref={tablistRef}
              id="main-tablist"
              className="tablist"
              focusgroup="tablist nomemory"
              role="tablist"
              aria-label="หมวดหมู่ข้อมูลทริปเฉิงตู"
            >
              {TAB_ITEMS.map((tab, idx) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabButtonRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={tab.tabDomId}
                    className="tab-btn"
                    aria-selected={isSelected}
                    focusgroupstart={isSelected ? '' : undefined}
                    tabIndex={focusGroupReady ? undefined : isSelected ? 0 : -1}
                    onClick={() => selectTab(tab.id)}
                    onFocus={() => selectTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    <span>{tab.label}</span>
                    <span className="tab-count">{tabCounts[tab.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <main className="main-shell">
        <TabPanel
          id="panel-accommodations"
          labelledBy="tab-accommodations"
          active={activeTab === 'accommodations'}
          onActivate={() => selectTab('accommodations')}
        >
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
        </TabPanel>

        <TabPanel
          id="panel-rentals"
          labelledBy="tab-rentals"
          active={activeTab === 'rentals'}
          onActivate={() => selectTab('rentals')}
        >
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
        </TabPanel>
      </main>

      <footer className="site-footer">
        Chengdu Trip Infographic Planner •{' '}
        {storageMode === 'database'
          ? 'เชื่อมต่อ Netlify Database — ข้อมูลที่พักและ Tag ซิงก์ร่วมกันทุกคน'
          : 'โหมดบันทึกในเครื่อง (localStorage)'}
      </footer>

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

      <div className="toast-status" role="status" aria-live="polite" hidden={!toastMsg}>
        {toastMsg || ''}
      </div>
    </>
  );
}
