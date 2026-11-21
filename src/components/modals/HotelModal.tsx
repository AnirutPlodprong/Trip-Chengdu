'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { CloseIcon, ErrorIcon } from '@/components/Icons';
import { ModalDialog } from '@/components/ModalDialog';
import { useAccessibleFormValidation } from '@/lib/formValidation';
import { getTagColor, safeImageSrc } from '@/lib/tripUtils';
import type { HotelItem, TagItem } from '@/types/trip';

export interface HotelFormValues {
  id?: string;
  name: string;
  location: string;
  mapUrl: string;
  priceMin: number | null;
  priceMax: number | null;
  priceNote: string;
  bookingUrl: string;
  photo: string;
  tags: string[];
}

interface HotelModalProps {
  open: boolean;
  hotel: HotelItem | null;
  tags: TagItem[];
  onSave: (values: HotelFormValues) => void;
  onCreateInlineTag: (name: string) => TagItem;
  onClose: () => void;
}

interface HotelFormBodyProps {
  hotel: HotelItem | null;
  tags: TagItem[];
  onSave: (values: HotelFormValues) => void;
  onCreateInlineTag: (name: string) => TagItem;
  onClose: () => void;
}

function getInitialPhotoState(hotel: HotelItem | null) {
  const firstPhoto = hotel?.photos?.[0] || '';
  const isLocalOrData =
    firstPhoto.startsWith('data:image/') ||
    firstPhoto.startsWith('assets/images/') ||
    firstPhoto.startsWith('/assets/images/');
  return {
    pendingPhoto: isLocalOrData ? firstPhoto : '',
    imageUrl: isLocalOrData ? '' : firstPhoto,
    previewNote: isLocalOrData
      ? 'รูปภาพที่แนบไว้เดิม'
      : firstPhoto
        ? 'รูปภาพจากลิงก์ URL'
        : 'พร้อมบันทึก',
  };
}

function HotelFormBody({
  hotel,
  tags,
  onSave,
  onCreateInlineTag,
  onClose,
}: HotelFormBodyProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const maxPriceInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { syncFieldAria } = useAccessibleFormValidation(formRef);

  const initialPhoto = getInitialPhotoState(hotel);

  const [name, setName] = useState(hotel ? hotel.name : '');
  const [location, setLocation] = useState(hotel ? hotel.location : '');
  const [mapUrl, setMapUrl] = useState(hotel ? hotel.mapUrl || '' : '');
  const [priceMin, setPriceMin] = useState(
    hotel && typeof hotel.priceMin === 'number' ? String(hotel.priceMin) : '',
  );
  const [priceMax, setPriceMax] = useState(
    hotel && typeof hotel.priceMax === 'number' ? String(hotel.priceMax) : '',
  );
  const [priceNote, setPriceNote] = useState(hotel ? hotel.priceNote || '' : '');
  const [bookingUrl, setBookingUrl] = useState(hotel ? hotel.bookingUrl || '' : '');
  const [imageUrl, setImageUrl] = useState(initialPhoto.imageUrl);
  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState(initialPhoto.pendingPhoto);
  const [previewNote, setPreviewNote] = useState(initialPhoto.previewNote);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    hotel
      ? [...hotel.tags]
      : tags.some((t) => t.id === 'เมืองเฉิงตู')
        ? ['เมืองเฉิงตู']
        : [],
  );
  const [inlineNewTag, setInlineNewTag] = useState('');

  const previewSrc = safeImageSrc(pendingPhotoDataUrl || imageUrl);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        setPendingPhotoDataUrl(dataUrl);
        setImageUrl('');
        setPreviewNote(`อัปโหลดไฟล์ "${file.name}" เรียบร้อย`);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearImage = () => {
    setPendingPhotoDataUrl('');
    setImageUrl('');
    setPreviewNote('พร้อมบันทึก');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleInlineAddTag = () => {
    const rawName = inlineNewTag.trim();
    if (!rawName) return;
    const tagObj = onCreateInlineTag(rawName);
    setSelectedTags((prev) => (prev.includes(tagObj.id) ? prev : [...prev, tagObj.id]));
    setInlineNewTag('');
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = formRef.current;
    const maxEl = maxPriceInputRef.current;
    if (!form) return;

    const minVal = priceMin.trim() !== '' ? Number(priceMin) : null;
    const maxVal = priceMax.trim() !== '' ? Number(priceMax) : null;

    if (maxEl) {
      if (minVal !== null && maxVal !== null && maxVal < minVal) {
        maxEl.setCustomValidity('ราคา Max ต้องมากกว่าหรือเท่ากับราคา Min');
      } else {
        maxEl.setCustomValidity('');
      }
    }

    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(':invalid') as HTMLElement | null;
      if (firstInvalid) {
        firstInvalid.focus();
        if (
          firstInvalid instanceof HTMLInputElement ||
          firstInvalid instanceof HTMLSelectElement ||
          firstInvalid instanceof HTMLTextAreaElement
        ) {
          syncFieldAria(firstInvalid, false, true);
        }
      }
      return;
    }

    const finalMin = minVal !== null ? minVal : maxVal;
    const finalMax = maxVal !== null ? maxVal : minVal;

    onSave({
      id: hotel?.id,
      name: name.trim(),
      location: location.trim(),
      mapUrl: mapUrl.trim(),
      priceMin: finalMin,
      priceMax: finalMax,
      priceNote: priceNote.trim(),
      bookingUrl: bookingUrl.trim(),
      photo: pendingPhotoDataUrl || imageUrl.trim(),
      tags: selectedTags,
    });
  };

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit}>
      <div className="dialog-body">
        <div className="form-grid">
          <div className="field field-full">
            <label htmlFor="hotel-name-input">
              ชื่อที่พัก <span className="req-mark" aria-hidden="true">*</span>
            </label>
            <span id="hotel-name-hint" className="hint">
              กรอกชื่อภาษาไทยหรืออังกฤษ เช่น Atour Hotel Chunxi Road
            </span>
            <input
              type="text"
              id="hotel-name-input"
              name="name"
              className="text-input"
              required
              autoFocus
              aria-describedby="hotel-name-hint"
              data-error="hotel-name-error"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div id="hotel-name-error" className="error-msg">
              <ErrorIcon /> กรุณากรอกชื่อที่พัก
            </div>
          </div>

          <div className="field field-full">
            <label htmlFor="hotel-location-input">
              Location / ทำเลที่ตั้ง <span className="req-mark" aria-hidden="true">*</span>
            </label>
            <span id="hotel-location-hint" className="hint">
              ระบุย่าน ระยะทางจากจุดสำคัญ หรือชื่อสถานที่เพื่อใช้ปักหมุด Google Maps
            </span>
            <input
              type="text"
              id="hotel-location-input"
              name="location"
              className="text-input"
              required
              placeholder="เช่น ตรงข้ามตึก IFS / ใกล้สถานี Chunxi Road"
              aria-describedby="hotel-location-hint"
              data-error="hotel-location-error"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <div id="hotel-location-error" className="error-msg">
              <ErrorIcon /> กรุณากรอก Location หรือทำเลที่พัก
            </div>
          </div>

          <div className="field field-full">
            <label htmlFor="hotel-map-url-input">ลิงก์ Google Maps (ไม่บังคับ)</label>
            <span id="hotel-map-url-hint" className="hint">
              วางลิงก์จาก Google Maps ได้เลย (หากเว้นว่าง ระบบจะสร้างลิงก์เปิด Google Maps ให้จากชื่อและ Location อัตโนมัติ)
            </span>
            <input
              type="url"
              id="hotel-map-url-input"
              name="mapUrl"
              className="text-input"
              placeholder="https://maps.google.com/... หรือ https://maps.app.goo.gl/..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="hotel-map-url-hint"
              data-error="hotel-map-url-error"
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
            />
            <div id="hotel-map-url-error" className="error-msg">
              <ErrorIcon /> กรุณากรอก URL ที่ขึ้นต้นด้วย http:// หรือ https://
            </div>
          </div>

          <div className="field">
            <label htmlFor="hotel-price-min-input">ราคา Min (บาท/คืน)</label>
            <span id="hotel-price-min-hint" className="hint">
              เว้นว่างได้หากยังไม่ทราบราคา
            </span>
            <input
              type="number"
              id="hotel-price-min-input"
              name="priceMin"
              className="text-input"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder="เช่น 850"
              aria-describedby="hotel-price-min-hint"
              data-error="hotel-price-min-error"
              value={priceMin}
              onChange={(e) => {
                setPriceMin(e.target.value);
                if (maxPriceInputRef.current) {
                  maxPriceInputRef.current.setCustomValidity('');
                  syncFieldAria(maxPriceInputRef.current, false);
                }
              }}
            />
            <div id="hotel-price-min-error" className="error-msg">
              <ErrorIcon /> กรุณากรอกราคาต่ำสุดเป็นตัวเลข 0 ขึ้นไป
            </div>
          </div>

          <div className="field">
            <label htmlFor="hotel-price-max-input">ราคา Max (บาท/คืน)</label>
            <span id="hotel-price-max-hint" className="hint">
              หากมีราคาเดียวใส่เท่ากับ Min หรือเว้นว่าง
            </span>
            <input
              ref={maxPriceInputRef}
              type="number"
              id="hotel-price-max-input"
              name="priceMax"
              className="text-input"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder="เช่น 1200"
              aria-describedby="hotel-price-max-hint"
              data-error="hotel-price-max-error"
              value={priceMax}
              onChange={(e) => setPriceMax(e.target.value)}
            />
            <div id="hotel-price-max-error" className="error-msg">
              <ErrorIcon /> ราคา Max ต้องมากกว่าหรือเท่ากับราคา Min
            </div>
          </div>

          <div className="field field-full">
            <label htmlFor="hotel-price-note-input">รายละเอียดห้อง / สถานะราคา</label>
            <input
              type="text"
              id="hotel-price-note-input"
              name="priceNote"
              className="text-input"
              placeholder="เช่น Standard King Room : 850฿ หรือ Update [Trip เต็ม]"
              value={priceNote}
              onChange={(e) => setPriceNote(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="hotel-booking-url-input">ลิงก์จองที่พัก (Trip.com / Agoda / เว็บอื่นๆ)</label>
            <input
              type="url"
              id="hotel-booking-url-input"
              name="bookingUrl"
              className="text-input"
              placeholder="https://th.trip.com/hotels/..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-error="hotel-booking-url-error"
              value={bookingUrl}
              onChange={(e) => setBookingUrl(e.target.value)}
            />
            <div id="hotel-booking-url-error" className="error-msg">
              <ErrorIcon /> กรุณากรอกลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://
            </div>
          </div>
        </div>

        <fieldset className="fieldset-box">
          <legend>รูปภาพที่พัก (แนบไฟล์ หรือ แนบลิงก์รูปภาพจาก Trip.com)</legend>
          <div className="field">
            <label htmlFor="hotel-image-url-input">ลิงก์รูปภาพ (Image URL)</label>
            <span id="hotel-image-url-hint" className="hint">
              คลิกขวาที่รูปห้องบน Trip.com → Copy Image Address แล้วนำมาวางที่นี่
            </span>
            <input
              type="url"
              id="hotel-image-url-input"
              name="imageUrl"
              className="text-input"
              placeholder="https://ak-d.tripcdn.com/images/..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="hotel-image-url-hint"
              data-error="hotel-image-url-error"
              value={imageUrl}
              onChange={(e) => {
                const val = e.target.value;
                setImageUrl(val);
                if (val.trim()) {
                  setPendingPhotoDataUrl('');
                  setPreviewNote('ตัวอย่างรูปจากลิงก์');
                }
              }}
            />
            <div id="hotel-image-url-error" className="error-msg">
              <ErrorIcon /> กรุณากรอก URL รูปภาพที่ถูกต้อง
            </div>
          </div>

          <div className="field">
            <label htmlFor="hotel-image-file-input">หรืออัปโหลดไฟล์รูปภาพจากเครื่อง</label>
            <input
              ref={fileInputRef}
              type="file"
              id="hotel-image-file-input"
              accept="image/*"
              className="text-input"
              style={{ padding: '0.55rem' }}
              onChange={handleFileChange}
            />
          </div>

          <div className="image-preview-box" hidden={!previewSrc}>
            {previewSrc ? (
              <img
                src={previewSrc}
                className="image-preview-thumb"
                alt="ตัวอย่างรูปที่พัก"
              />
            ) : null}
            <div style={{ flex: '1 1 auto', minInlineSize: 0 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                ตัวอย่างรูปภาพที่จะแสดงในการ์ด
              </div>
              <div className="hint">{previewNote}</div>
            </div>
            <button
              type="button"
              className="btn btn-danger-soft btn-sm"
              onClick={handleClearImage}
            >
              ลบรูป
            </button>
          </div>
        </fieldset>

        <fieldset className="fieldset-box">
          <legend>Tag / Label ที่พัก</legend>
          <div className="tag-checkbox-grid">
            {tags.map((tag) => {
              const color = getTagColor(tag.colorId);
              const checked = selectedTags.includes(tag.id);
              return (
                <label key={tag.id} className="tag-choice-label">
                  <input
                    type="checkbox"
                    name="hotelTags"
                    value={tag.id}
                    checked={checked}
                    onChange={(e) => {
                      const isChecked = e.target.checked;
                      setSelectedTags((prev) =>
                        isChecked
                          ? prev.includes(tag.id)
                            ? prev
                            : [...prev, tag.id]
                          : prev.filter((id) => id !== tag.id),
                      );
                    }}
                  />
                  <span className="pill-dot" style={{ background: color.solid }} />
                  {tag.name}
                </label>
              );
            })}
          </div>
          <div className="inline-create-tag-row">
            <label className="visually-hidden" htmlFor="inline-new-tag-name">
              เพิ่ม Tag ใหม่
            </label>
            <input
              type="text"
              id="inline-new-tag-name"
              className="text-input"
              style={{ flex: '1 1 180px', minBlockSize: '40px' }}
              placeholder="พิมพ์ชื่อ Tag ใหม่ เช่น ใกล้รถไฟฟ้า"
              value={inlineNewTag}
              onChange={(e) => setInlineNewTag(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleInlineAddTag}
            >
              + สร้าง &amp; ติด Tag นี้
            </button>
          </div>
        </fieldset>
      </div>

      <div className="dialog-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          ยกเลิก
        </button>
        <button type="submit" className="btn btn-primary">
          บันทึกที่พัก
        </button>
      </div>
    </form>
  );
}

export function HotelModal({
  open,
  hotel,
  tags,
  onSave,
  onCreateInlineTag,
  onClose,
}: HotelModalProps) {
  return (
    <ModalDialog open={open} labelledBy="hotel-dialog-title" onClose={onClose}>
      <div className="dialog-header">
        <h2 id="hotel-dialog-title" className="dialog-title">
          {hotel ? 'แก้ไขข้อมูลที่พัก' : 'เพิ่มที่พักใหม่'}
        </h2>
        <button
          type="button"
          className="dialog-close-btn"
          aria-label="ปิดหน้าต่าง"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
      {open ? (
        <HotelFormBody
          key={hotel?.id || 'new-hotel'}
          hotel={hotel}
          tags={tags}
          onSave={onSave}
          onCreateInlineTag={onCreateInlineTag}
          onClose={onClose}
        />
      ) : null}
    </ModalDialog>
  );
}
