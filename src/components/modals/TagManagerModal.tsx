'use client';

import { useRef, useState } from 'react';
import { CloseIcon, ErrorIcon } from '@/components/Icons';
import { ModalDialog } from '@/components/ModalDialog';
import { TAG_COLOR_PALETTE } from '@/data/tripDefaults';
import { useAccessibleFormValidation } from '@/lib/formValidation';
import { getTagColor } from '@/lib/tripUtils';
import type { HotelItem, TagItem } from '@/types/trip';

interface TagManagerModalProps {
  open: boolean;
  tags: TagItem[];
  hotels: HotelItem[];
  onAddTag: (name: string, colorId: string) => void;
  onUpdateTag: (tagId: string, name: string, colorId: string) => void;
  onDeleteTag: (tagId: string) => void;
  onClose: () => void;
}

interface TagManagerBodyProps {
  tags: TagItem[];
  hotels: HotelItem[];
  onAddTag: (name: string, colorId: string) => void;
  onUpdateTag: (tagId: string, name: string, colorId: string) => void;
  onDeleteTag: (tagId: string) => void;
}

function TagManagerBody({
  tags,
  hotels,
  onAddTag,
  onUpdateTag,
  onDeleteTag,
}: TagManagerBodyProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState('');
  const [selectedColor, setSelectedColor] = useState(TAG_COLOR_PALETTE[0].id);
  const { resetValidation, syncFieldAria } = useAccessibleFormValidation(formRef);

  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColorId, setEditColorId] = useState(TAG_COLOR_PALETTE[0].id);
  const [editError, setEditError] = useState('');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = formRef.current;
    const nameInput = nameInputRef.current;
    if (!form || !nameInput) return;

    const val = label.trim();
    const dup = tags.some((t) => t.name.toLowerCase() === val.toLowerCase());
    nameInput.setCustomValidity(dup ? 'Tag นี้มีอยู่แล้ว' : '');

    if (!form.checkValidity()) {
      nameInput.focus();
      syncFieldAria(nameInput, false, true);
      return;
    }

    onAddTag(val, selectedColor);
    resetValidation();
    setLabel('');
    setSelectedColor(TAG_COLOR_PALETTE[0].id);
  };

  const startEditing = (tag: TagItem) => {
    setEditingTagId(tag.id);
    setEditName(tag.name);
    setEditColorId(tag.colorId);
    setEditError('');
  };

  const cancelEditing = () => {
    setEditingTagId(null);
    setEditName('');
    setEditError('');
  };

  const handleSaveEdit = (tagId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setEditError('กรุณากรอกชื่อ Tag');
      return;
    }
    const dup = tags.some(
      (t) => t.id !== tagId && t.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (dup) {
      setEditError('ชื่อ Tag นี้ซ้ำกับที่มีอยู่แล้ว');
      return;
    }
    onUpdateTag(tagId, trimmed, editColorId);
    cancelEditing();
  };

  return (
    <div className="dialog-body">
      <form ref={formRef} noValidate className="fieldset-box" onSubmit={handleSubmit}>
        <legend>สร้าง Tag / Label ใหม่</legend>
        <div className="field">
          <label htmlFor="new-tag-label-input">
            ชื่อ Tag <span className="req-mark" aria-hidden="true">*</span>
          </label>
          <input
            ref={nameInputRef}
            type="text"
            id="new-tag-label-input"
            className="text-input"
            required
            placeholder="เช่น ใกล้ IFS, ห้องใหญ่, ตัวเลือกหลัก"
            data-error="new-tag-error"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <div id="new-tag-error" className="error-msg">
            <ErrorIcon /> กรุณากรอกชื่อ Tag ที่ยังไม่ซ้ำ
          </div>
        </div>

        <div className="field">
          <span className="control-label">เลือกสี Tag</span>
          <div className="color-swatch-row">
            {TAG_COLOR_PALETTE.map((c) => (
              <label key={c.id} className="swatch-radio" aria-label={c.label}>
                <input
                  type="radio"
                  name="tagColor"
                  value={c.id}
                  checked={selectedColor === c.id}
                  onChange={() => setSelectedColor(c.id)}
                />
                <span className="swatch-dot" style={{ backgroundColor: c.solid }} />
              </label>
            ))}
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-sm">
          + เพิ่ม Tag
        </button>
      </form>

      <div>
        <h3 style={{ margin: '0 0 0.55rem', fontSize: '0.9rem', fontWeight: 800 }}>
          รายการ Tag ทั้งหมด ({tags.length})
        </h3>
        <ul className="tag-manage-list">
          {tags.map((tag) => {
            const color = getTagColor(tag.colorId);
            const count = hotels.filter((h) => h.tags.includes(tag.id)).length;
            const isEditing = editingTagId === tag.id;

            return (
              <li key={tag.id} className="tag-manage-item">
                {isEditing ? (
                  <form
                    className="tag-edit-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveEdit(tag.id);
                    }}
                  >
                    <div className="tag-edit-row">
                      <label className="visually-hidden" htmlFor={`edit-tag-${tag.id}`}>
                        แก้ไขชื่อ Tag {tag.name}
                      </label>
                      <input
                        id={`edit-tag-${tag.id}`}
                        type="text"
                        className="text-input"
                        style={{ flex: '1 1 160px', minBlockSize: '38px', padding: '0.4rem 0.7rem' }}
                        value={editName}
                        autoFocus
                        onChange={(e) => {
                          setEditName(e.target.value);
                          setEditError('');
                        }}
                      />
                      <button type="submit" className="btn btn-primary btn-sm">
                        บันทึก
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={cancelEditing}
                      >
                        ยกเลิก
                      </button>
                    </div>

                    <div className="color-swatch-row">
                      {TAG_COLOR_PALETTE.map((c) => (
                        <label key={c.id} className="swatch-radio" aria-label={c.label}>
                          <input
                            type="radio"
                            name={`editTagColor-${tag.id}`}
                            value={c.id}
                            checked={editColorId === c.id}
                            onChange={() => setEditColorId(c.id)}
                          />
                          <span className="swatch-dot" style={{ backgroundColor: c.solid }} />
                        </label>
                      ))}
                    </div>

                    {editError ? (
                      <div className="error-msg" style={{ display: 'flex' }}>
                        <ErrorIcon /> {editError}
                      </div>
                    ) : null}
                  </form>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span
                        className="tag-badge"
                        style={{
                          backgroundColor: color.bg,
                          color: color.fg,
                          borderColor: color.border,
                        }}
                      >
                        {tag.name}
                      </span>
                      <span className="hint">({count} ที่พัก)</span>
                    </div>
                    <div className="tag-manage-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label={`แก้ไข Tag ${tag.name}`}
                        onClick={() => startEditing(tag)}
                      >
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        aria-label={`ลบ Tag ${tag.name}`}
                        onClick={() => onDeleteTag(tag.id)}
                      >
                        ลบ
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function TagManagerModal({
  open,
  tags,
  hotels,
  onAddTag,
  onUpdateTag,
  onDeleteTag,
  onClose,
}: TagManagerModalProps) {
  return (
    <ModalDialog
      open={open}
      labelledBy="tag-manager-title"
      className="dialog-compact"
      onClose={onClose}
    >
      <div className="dialog-header">
        <h2 id="tag-manager-title" className="dialog-title">
          จัดการ Tag / Label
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
        <TagManagerBody
          tags={tags}
          hotels={hotels}
          onAddTag={onAddTag}
          onUpdateTag={onUpdateTag}
          onDeleteTag={onDeleteTag}
        />
      ) : null}
      <div className="dialog-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          ปิด
        </button>
      </div>
    </ModalDialog>
  );
}
