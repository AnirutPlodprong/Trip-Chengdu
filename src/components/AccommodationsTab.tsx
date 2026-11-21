'use client';

import { useMemo, useState } from 'react';
import { HotelCard } from '@/components/HotelCard';
import { TAG_COLOR_PALETTE } from '@/data/tripDefaults';
import { getHotelMidPrice, getTagColor, getTagObj } from '@/lib/tripUtils';
import type { HotelItem, HotelSortBy, TagFilterId, TagItem, TagMatchMode } from '@/types/trip';

interface AccommodationsTabProps {
  hotels: HotelItem[];
  tags: TagItem[];
  onToggleStar: (hotelId: string) => void;
  onOpenAddHotel: () => void;
  onOpenEditHotel: (hotel: HotelItem) => void;
  onOpenManageTags: () => void;
  onOpenQuickTag: (hotelId: string) => void;
  onDeleteHotel: (hotel: HotelItem) => void;
  onOpenLightbox: (src: string, title: string, hotel: HotelItem) => void;
}

export function AccommodationsTab({
  hotels,
  tags,
  onToggleStar,
  onOpenAddHotel,
  onOpenEditHotel,
  onOpenManageTags,
  onOpenQuickTag,
  onDeleteHotel,
  onOpenLightbox,
}: AccommodationsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<TagFilterId[]>([]);
  const [matchMode, setMatchMode] = useState<TagMatchMode>('OR');
  const [sortBy, setSortBy] = useState<HotelSortBy>('default');

  const effectiveFilters = useMemo(
    () =>
      selectedFilters.filter(
        (id) => id === 'STARRED' || id === 'BUDGET' || tags.some((t) => t.id === id),
      ),
    [selectedFilters, tags],
  );

  const toggleFilter = (id: TagFilterId) => {
    setSelectedFilters((prev) => {
      const cleaned = prev.filter(
        (fid) => fid === 'STARRED' || fid === 'BUDGET' || tags.some((t) => t.id === fid),
      );
      return cleaned.includes(id)
        ? cleaned.filter((item) => item !== id)
        : [...cleaned, id];
    });
  };

  const kpis = useMemo(() => {
    const pricedHotels = hotels.filter((h) => typeof h.priceMin === 'number');
    const allMins = pricedHotels.map((h) => h.priceMin as number);
    const allMaxs = pricedHotels.map((h) =>
      typeof h.priceMax === 'number' ? h.priceMax : (h.priceMin as number),
    );
    const globalMin = allMins.length ? Math.min(...allMins) : 0;
    const globalMax = allMaxs.length ? Math.max(...allMaxs) : 2200;
    const avgMid = pricedHotels.length
      ? Math.round(
          pricedHotels.reduce((sum, h) => sum + (getHotelMidPrice(h) ?? 0), 0) /
            pricedHotels.length,
        )
      : 0;
    const budgetHotels = pricedHotels.filter((h) => (h.priceMin as number) < 900);
    const lowestHotel = pricedHotels
      .slice()
      .sort((a, b) => (a.priceMin as number) - (b.priceMin as number))[0];
    const starredCount = hotels.filter((h) => h.starred).length;
    const zoneTags = tags.slice(0, 3);
    const zoneBreakdown = zoneTags.map(
      (t) => `${t.name} ${hotels.filter((h) => h.tags.includes(t.id)).length}`,
    );
    const scaleMax = Math.max(globalMax, 1000);

    return {
      pricedCount: pricedHotels.length,
      hasMins: allMins.length > 0,
      globalMin,
      globalMax,
      avgMid,
      budgetCount: budgetHotels.length,
      lowestHotel,
      starredCount,
      zoneBreakdown,
      scaleMax,
    };
  }, [hotels, tags]);

  const filteredHotels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSingleFilter = (h: HotelItem, fid: TagFilterId) => {
      if (fid === 'STARRED') return Boolean(h.starred);
      if (fid === 'BUDGET') return typeof h.priceMin === 'number' && h.priceMin < 900;
      return h.tags.includes(fid);
    };

    const list = hotels.filter((h) => {
      if (effectiveFilters.length > 0) {
        const matched =
          matchMode === 'AND'
            ? effectiveFilters.every((fid) => matchesSingleFilter(h, fid))
            : effectiveFilters.some((fid) => matchesSingleFilter(h, fid));
        if (!matched) return false;
      }
      if (!q) return true;
      const tagNames = h.tags.map((tid) => getTagObj(tags, tid).name).join(' ');
      const hay = `${h.name} ${h.location} ${h.priceNote} ${tagNames}`.toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === 'default') return list;

    return list.slice().sort((a, b) => {
      if (sortBy === 'price-asc') {
        const pa = typeof a.priceMin === 'number' ? a.priceMin : 999999;
        const pb = typeof b.priceMin === 'number' ? b.priceMin : 999999;
        return pa - pb;
      }
      if (sortBy === 'price-desc') {
        const pa =
          typeof a.priceMax === 'number'
            ? a.priceMax
            : typeof a.priceMin === 'number'
              ? a.priceMin
              : -1;
        const pb =
          typeof b.priceMax === 'number'
            ? b.priceMax
            : typeof b.priceMin === 'number'
              ? b.priceMin
              : -1;
        return pb - pa;
      }
      if (sortBy === 'starred') {
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        return (a.order || 999) - (b.order || 999);
      }
      if (sortBy === 'name-asc') {
        return a.name.localeCompare(b.name, 'th');
      }
      return 0;
    });
  }, [hotels, tags, effectiveFilters, matchMode, searchQuery, sortBy]);

  return (
    <div className="panel-inner">
      {/* Infographic KPI Strip */}
      <div className="kpi-grid" aria-label="สรุปภาพรวมที่พัก">
        <article className="kpi-card" style={{ ['--kpi-accent' as string]: '#0d9488' }}>
          <div className="kpi-label">
            <span>จำนวนที่พักทั้งหมด</span>
          </div>
          <div className="kpi-value">{hotels.length} แห่ง</div>
          <div className="kpi-sub">
            {kpis.zoneBreakdown.length ? kpis.zoneBreakdown.join(' • ') : 'ยังไม่มี Tag'}
          </div>
        </article>

        <article className="kpi-card" style={{ ['--kpi-accent' as string]: '#0284c7' }}>
          <div className="kpi-label">
            <span>ช่วงราคาที่สำรวจ (ต่อคืน)</span>
          </div>
          <div className="kpi-value">
            {kpis.hasMins
              ? `${kpis.globalMin.toLocaleString()} – ${kpis.globalMax.toLocaleString()} ฿`
              : 'ยังไม่มีข้อมูลราคา'}
          </div>
          <div className="kpi-sub">
            {kpis.avgMid
              ? `ราคาเฉลี่ยกลาง ~${kpis.avgMid.toLocaleString()} ฿/คืน (มีราคา ${kpis.pricedCount} แห่ง)`
              : 'เพิ่มราคาที่พักเพื่อคำนวณค่าเฉลี่ย'}
          </div>
        </article>

        <article className="kpi-card" style={{ ['--kpi-accent' as string]: '#16a34a' }}>
          <div className="kpi-label">
            <span>ตัวเลือกคุ้มค่า (&lt; 900 ฿)</span>
            <button
              type="button"
              className="kpi-action-btn"
              onClick={() => toggleFilter('BUDGET')}
            >
              {effectiveFilters.includes('BUDGET') ? 'เอาตัวกรองออก' : 'กรองดูเลย'}
            </button>
          </div>
          <div className="kpi-value">{kpis.budgetCount} แห่ง</div>
          <div className="kpi-sub">
            {kpis.lowestHotel
              ? `ถูกสุด: ${kpis.lowestHotel.name.split('(')[0].trim()} (${(kpis.lowestHotel.priceMin as number).toLocaleString()} ฿)`
              : 'ยังไม่มีรายการที่ระบุราคา'}
          </div>
        </article>

        <article className="kpi-card" style={{ ['--kpi-accent' as string]: '#f59e0b' }}>
          <div className="kpi-label">
            <span>รายการที่พักติดดาว</span>
            <button
              type="button"
              className="kpi-action-btn"
              onClick={() => toggleFilter('STARRED')}
            >
              {effectiveFilters.includes('STARRED') ? 'เอาตัวกรองออก' : 'ดูเฉพาะที่ติดดาว'}
            </button>
          </div>
          <div className="kpi-value">{kpis.starredCount} แห่ง</div>
          <div className="kpi-sub">คลิกปุ่มดาวบนการ์ดเพื่อ Shortlist</div>
        </article>
      </div>

      {/* Search & Tag Filter Bar */}
      <search className="toolbar-card" aria-label="ค้นหาและกรองรายการที่พัก">
        <div className="toolbar-top">
          <div className="search-field-wrap">
            <label className="control-label" htmlFor="hotel-search-input">
              ค้นหาชื่อที่พัก / Location / Tag
            </label>
            <div className="input-icon-wrap">
              <svg
                className="input-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                id="hotel-search-input"
                className="text-input input-with-icon"
                placeholder="พิมพ์ชื่อโรงแรม เช่น Nicesoe, Taikoo Li, IFS, สี่ดรุณี..."
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="sort-wrap">
            <label className="control-label" htmlFor="hotel-sort-select">
              เรียงลำดับ
            </label>
            <select
              id="hotel-sort-select"
              className="select-input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as HotelSortBy)}
            >
              <option value="default">ลำดับตามเอกสารต้นฉบับ</option>
              <option value="price-asc">ราคาต่ำ → สูง</option>
              <option value="price-desc">ราคาสูง → ต่ำ</option>
              <option value="starred">ติดดาวขึ้นก่อน</option>
              <option value="name-asc">ชื่อที่พัก A → Z</option>
            </select>
          </div>

          <div className="toolbar-actions">
            <button type="button" className="btn btn-secondary" onClick={onOpenManageTags}>
              จัดการ Tag / Label
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenAddHotel}>
              <span aria-hidden="true">+</span> เพิ่มที่พัก
            </button>
          </div>
        </div>

        <div className="tag-filter-row" role="group" aria-label="กรองตาม Tag และ Label (เลือกได้หลายรายการ)">
          <button
            type="button"
            className="filter-pill"
            aria-pressed={effectiveFilters.length === 0}
            onClick={() => setSelectedFilters([])}
          >
            ทั้งหมด ({hotels.length})
          </button>

          <button
            type="button"
            className="filter-pill"
            aria-pressed={effectiveFilters.includes('STARRED')}
            style={{
              ['--pill-bg' as string]: TAG_COLOR_PALETTE[2].solid,
              ['--pill-border' as string]: TAG_COLOR_PALETTE[2].solid,
              ['--pill-fg' as string]: '#ffffff',
            }}
            onClick={() => toggleFilter('STARRED')}
          >
            <span
              className="pill-dot"
              style={
                !effectiveFilters.includes('STARRED')
                  ? { background: TAG_COLOR_PALETTE[2].solid }
                  : undefined
              }
            />
            ติดดาว ({kpis.starredCount})
          </button>

          <button
            type="button"
            className="filter-pill"
            aria-pressed={effectiveFilters.includes('BUDGET')}
            style={{
              ['--pill-bg' as string]: TAG_COLOR_PALETTE[3].solid,
              ['--pill-border' as string]: TAG_COLOR_PALETTE[3].solid,
              ['--pill-fg' as string]: '#ffffff',
            }}
            onClick={() => toggleFilter('BUDGET')}
          >
            <span
              className="pill-dot"
              style={
                !effectiveFilters.includes('BUDGET')
                  ? { background: TAG_COLOR_PALETTE[3].solid }
                  : undefined
              }
            />
            คุ้มค่า &lt; 900฿ ({kpis.budgetCount})
          </button>

          {tags.map((tag) => {
            const cnt = hotels.filter((h) => h.tags.includes(tag.id)).length;
            const color = getTagColor(tag.colorId);
            const isPressed = effectiveFilters.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                className="filter-pill"
                aria-pressed={isPressed}
                style={{
                  ['--pill-bg' as string]: color.solid,
                  ['--pill-border' as string]: color.solid,
                  ['--pill-fg' as string]: '#ffffff',
                }}
                onClick={() => toggleFilter(tag.id)}
              >
                <span
                  className="pill-dot"
                  style={!isPressed ? { background: color.solid } : undefined}
                />
                {tag.name} ({cnt})
              </button>
            );
          })}
        </div>
      </search>

      <div className="results-meta">
        <div>
          แสดง {filteredHotels.length} จาก {hotels.length} ที่พัก
          {effectiveFilters.length > 0 ? ` • เลือก ${effectiveFilters.length} ตัวกรอง` : ''}
        </div>
        <div className="results-meta-actions">
          {effectiveFilters.length >= 2 ? (
            <div className="match-mode-group" role="group" aria-label="เงื่อนไขการกรองหลาย Tag">
              <button
                type="button"
                className="match-mode-btn"
                aria-pressed={matchMode === 'OR'}
                onClick={() => setMatchMode('OR')}
              >
                อย่างน้อย 1 Tag (OR)
              </button>
              <button
                type="button"
                className="match-mode-btn"
                aria-pressed={matchMode === 'AND'}
                onClick={() => setMatchMode('AND')}
              >
                ครบทุก Tag (AND)
              </button>
            </div>
          ) : null}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            hidden={effectiveFilters.length === 0 && !searchQuery.trim()}
            onClick={() => {
              setSelectedFilters([]);
              setSearchQuery('');
            }}
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      </div>

      {/* Accommodation Cards Grid */}
      <div className="cards-grid">
        {!filteredHotels.length ? (
          <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
            <div>ไม่พบที่พักที่ตรงกับคำค้นหาหรือ Tag ที่เลือก</div>
            <p className="section-desc">
              ลองเปลี่ยนคำค้นหา ล้างตัวกรอง หรือเพิ่มที่พักใหม่ลงในรายการ
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSelectedFilters([]);
                setSearchQuery('');
              }}
            >
              แสดงที่พักทั้งหมด
            </button>
          </div>
        ) : (
          filteredHotels.map((hotel, idx) => (
            <HotelCard
              key={hotel.id}
              hotel={hotel}
              renderIdx={idx}
              scaleMax={kpis.scaleMax}
              tags={tags}
              onToggleStar={onToggleStar}
              onOpenEdit={onOpenEditHotel}
              onOpenQuickTag={onOpenQuickTag}
              onDeleteHotel={onDeleteHotel}
              onOpenLightbox={onOpenLightbox}
            />
          ))
        )}
      </div>
    </div>
  );
}
