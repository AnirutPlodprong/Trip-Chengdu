'use client';

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { StarIcon } from '@/components/Icons';
import {
  buildGoogleMapsUrl,
  getBookingSourceLabel,
  getTagColor,
  getTagObj,
  safeExternalUrl,
  safeImageSrc,
} from '@/lib/tripUtils';
import type { HotelItem, TagItem } from '@/types/trip';

interface HotelCardProps {
  hotel: HotelItem;
  renderIdx: number;
  scaleMax: number;
  tags: TagItem[];
  onToggleStar: (hotelId: string) => void;
  onOpenEdit: (hotel: HotelItem) => void;
  onOpenQuickTag: (hotelId: string) => void;
  onDeleteHotel: (hotel: HotelItem) => void;
  onOpenLightbox: (src: string, title: string, hotel: HotelItem) => void;
}

export function HotelCard({
  hotel,
  renderIdx,
  scaleMax,
  tags,
  onToggleStar,
  onOpenEdit,
  onOpenQuickTag,
  onDeleteHotel,
  onOpenLightbox,
}: HotelCardProps) {
  const validPhotos = (hotel.photos || []).map(safeImageSrc).filter(Boolean);
  const validMapImage = safeImageSrc(hotel.mapImage);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const safeIdx = validPhotos.length ? photoIdx % validPhotos.length : 0;
  const activePhotoSrc = validPhotos[safeIdx] || '';
  const showPhoto = Boolean(activePhotoSrc) && failedSrc !== activePhotoSrc;

  const numLabel = `#${String(hotel.order || renderIdx + 1).padStart(2, '0')}`;
  const hasPrice = typeof hotel.priceMin === 'number';
  const maxVal = hasPrice
    ? typeof hotel.priceMax === 'number'
      ? Math.max(hotel.priceMax, hotel.priceMin as number)
      : (hotel.priceMin as number)
    : 0;

  let priceDisplay = 'ยังไม่ระบุราคา';
  if (hasPrice) {
    priceDisplay =
      hotel.priceMin === maxVal
        ? `${(hotel.priceMin as number).toLocaleString()} ฿`
        : `${(hotel.priceMin as number).toLocaleString()} – ${maxVal.toLocaleString()} ฿`;
  } else if (hotel.status === 'full') {
    priceDisplay = 'Trip เต็ม (รออัปเดต)';
  }

  const gaugePct = hasPrice ? Math.min(100, Math.max(8, (maxVal / scaleMax) * 100)) : 0;
  const safeBookUrl = safeExternalUrl(hotel.bookingUrl);

  return (
    <article
      id={`hotel-card-${hotel.id}`}
      className={`hotel-card${hotel.starred ? ' is-starred' : ''}`}
    >
      {/* Media Header */}
      <div className="card-media">
        {showPhoto ? (
          <img
            src={activePhotoSrc}
            alt={`รูปห้องพัก ${hotel.name}`}
            width={640}
            height={400}
            fetchPriority={renderIdx < 2 ? 'high' : undefined}
            loading={renderIdx > 2 ? 'lazy' : undefined}
            onError={() => setFailedSrc(activePhotoSrc)}
            onClick={() => onOpenLightbox(activePhotoSrc, `${hotel.name} — ภาพห้องพัก`, hotel)}
          />
        ) : (
          <div className="media-placeholder">
            <div className="media-placeholder-title">{hotel.name}</div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenEdit(hotel)}
            >
              + แนบรูปภาพ
            </button>
          </div>
        )}

        {(showPhoto && validPhotos.length > 1) || validMapImage ? (
          <div className="media-bottom-overlay">
            {showPhoto && validPhotos.length > 1 ? (
              <button
                type="button"
                className="media-pill-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhotoIdx((prev) => (prev + 1) % validPhotos.length);
                }}
              >
                รูป {safeIdx + 1}/{validPhotos.length}
              </button>
            ) : (
              <span />
            )}

            {validMapImage ? (
              <button
                type="button"
                className="media-pill-btn"
                onClick={() =>
                  onOpenLightbox(validMapImage, `แผนที่ตั้ง: ${hotel.name}`, hotel)
                }
              >
                {showPhoto && validPhotos.length > 1 ? 'ภาพแผนที่' : 'ดูภาพแผนที่'}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Top Overlay (Index + Status + Star) */}
        <div className="media-top-overlay">
          <div className="media-badges-left">
            <span className="index-badge">{numLabel}</span>
            {hotel.status === 'full' ? (
              <span className="status-badge status-full">Trip เต็ม</span>
            ) : hotel.status === 'tbd' ? (
              <span className="status-badge status-tbd">รอเช็กราคา</span>
            ) : hotel.isCustom ? (
              <span className="status-badge status-custom">เพิ่มเอง</span>
            ) : null}
          </div>

          <button
            type="button"
            className="star-btn"
            aria-pressed={Boolean(hotel.starred)}
            aria-label={hotel.starred ? `เอาดาวออกจาก ${hotel.name}` : `ติดดาวให้ ${hotel.name}`}
            onClick={() => onToggleStar(hotel.id)}
          >
            <StarIcon filled={Boolean(hotel.starred)} />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="card-body">
        <div className="card-title-row">
          <h3 className="card-title">{hotel.name}</h3>
          <span className="source-chip">{getBookingSourceLabel(hotel.bookingUrl)}</span>
        </div>

        {/* Tags Row */}
        <div className="card-tags">
          {hotel.tags.map((tid) => {
            const tagObj = getTagObj(tags, tid);
            const color = getTagColor(tagObj.colorId);
            return (
              <span
                key={tid}
                className="tag-badge"
                style={{
                  backgroundColor: color.bg,
                  color: color.fg,
                  borderColor: color.border,
                }}
              >
                {tagObj.name}
              </span>
            );
          })}
          <button
            type="button"
            className="inline-tag-btn"
            aria-label={`จัดการ Tag ของ ${hotel.name}`}
            onClick={() => onOpenQuickTag(hotel.id)}
          >
            + Tag
          </button>
        </div>

        {/* Location + Google Maps Direct Link */}
        <div className="location-box">
          <div className="location-text">
            <span>{hotel.location || 'ระบุตำแหน่งในเฉิงตู'}</span>
          </div>
          <a
            className="gmap-link"
            href={buildGoogleMapsUrl(hotel)}
            target="_blank"
            rel="noopener noreferrer"
          >
            เปิดใน Google Maps ↗
          </a>
        </div>

        {/* Price Infographic Box */}
        <div
          className={`price-box${hotel.status === 'full' ? ' is-full' : !hasPrice ? ' is-tbd' : ''}`}
        >
          <div className="price-main-row">
            <span className="price-amount">{priceDisplay}</span>
            {hasPrice ? <span className="price-unit">ต่อคืน (THB)</span> : null}
          </div>

          {hasPrice ? (
            <div className="price-gauge">
              <div className="price-gauge-fill" style={{ inlineSize: `${gaugePct.toFixed(1)}%` }} />
            </div>
          ) : null}

          {hotel.priceNote ? <div className="price-note">{hotel.priceNote}</div> : null}
        </div>
      </div>

      {/* Footer */}
      <div className="card-footer">
        {safeBookUrl ? (
          <a
            href={safeBookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm booking-btn"
          >
            ดูบน {getBookingSourceLabel(safeBookUrl)} ↗
          </a>
        ) : (
          <button
            type="button"
            className="btn btn-secondary btn-sm booking-btn"
            onClick={() => onOpenEdit(hotel)}
          >
            + เพิ่มรูป / ลิงก์ / ราคา
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onOpenEdit(hotel)}
        >
          แก้ไข
        </button>

        <button
          type="button"
          className="btn btn-danger-soft btn-sm"
          aria-label={`ลบที่พัก ${hotel.name}`}
          onClick={() => onDeleteHotel(hotel)}
        >
          ลบ
        </button>
      </div>
    </article>
  );
}
