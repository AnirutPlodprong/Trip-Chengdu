'use client';

import { useState } from 'react';
import { CloseIcon } from '@/components/Icons';
import { ModalDialog } from '@/components/ModalDialog';
import { getTagColor } from '@/lib/tripUtils';
import type { HotelItem, TagItem } from '@/types/trip';

interface QuickTagModalProps {
  hotel: HotelItem | null;
  tags: TagItem[];
  onToggleTag: (hotelId: string, tagId: string, checked: boolean) => void;
  onCreateAndAttachTag: (hotelId: string, tagName: string) => void;
  onClose: () => void;
}

export function QuickTagModal({
  hotel,
  tags,
  onToggleTag,
  onCreateAndAttachTag,
  onClose,
}: QuickTagModalProps) {
  const [newTagName, setNewTagName] = useState('');

  const handleClose = () => {
    setNewTagName('');
    onClose();
  };

  return (
    <ModalDialog
      open={Boolean(hotel)}
      labelledBy="quick-tag-title"
      className="dialog-compact"
      onClose={handleClose}
    >
      <div className="dialog-header">
        <h2 id="quick-tag-title" className="dialog-title">
          ติด Tag / Label
        </h2>
        <button
          type="button"
          className="dialog-close-btn"
          aria-label="ปิดหน้าต่าง"
          onClick={handleClose}
        >
          <CloseIcon />
        </button>
      </div>
      <div className="dialog-body">
        <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--jade-800)' }}>
          {hotel?.name || ''}
        </div>
        <div className="tag-checkbox-grid">
          {tags.map((tag) => {
            const color = getTagColor(tag.colorId);
            const checked = hotel ? hotel.tags.includes(tag.id) : false;
            return (
              <label key={tag.id} className="tag-choice-label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    if (hotel) onToggleTag(hotel.id, tag.id, e.target.checked);
                  }}
                />
                <span className="pill-dot" style={{ background: color.solid }} />
                {tag.name}
              </label>
            );
          })}
        </div>

        <form
          className="inline-create-tag-row"
          style={{ paddingBlockStart: '0.5rem', borderBlockStart: '1px solid var(--border)' }}
          onSubmit={(e) => {
            e.preventDefault();
            const raw = newTagName.trim();
            if (!raw || !hotel) return;
            onCreateAndAttachTag(hotel.id, raw);
            setNewTagName('');
          }}
        >
          <label className="visually-hidden" htmlFor="quick-new-tag-input">
            ชื่อ Tag ใหม่
          </label>
          <input
            type="text"
            id="quick-new-tag-input"
            className="text-input"
            style={{ flex: '1 1 160px', minBlockSize: '40px' }}
            placeholder="เพิ่ม Tag ใหม่..."
            required
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            + เพิ่ม
          </button>
        </form>
      </div>
      <div className="dialog-footer">
        <button type="button" className="btn btn-primary" onClick={handleClose}>
          เสร็จสิ้น
        </button>
      </div>
    </ModalDialog>
  );
}
