'use client';

/* eslint-disable @next/next/no-img-element */
import { CloseIcon } from '@/components/Icons';
import { ModalDialog } from '@/components/ModalDialog';

export interface MediaLightboxData {
  imageSrc: string;
  title: string;
  caption: string;
  googleMapsUrl: string;
}

interface MediaLightboxModalProps {
  data: MediaLightboxData | null;
  onClose: () => void;
}

export function MediaLightboxModal({ data, onClose }: MediaLightboxModalProps) {
  return (
    <ModalDialog
      open={Boolean(data)}
      labelledBy="media-dialog-title"
      className="dialog-wide"
      onClose={onClose}
    >
      <div className="dialog-header">
        <h2 id="media-dialog-title" className="dialog-title">
          {data?.title || 'ภาพแผนที่และที่พัก'}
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
      <div className="dialog-body">
        {data?.imageSrc ? (
          <img
            src={data.imageSrc}
            alt={data.title}
            className="lightbox-img"
            fetchPriority="low"
          />
        ) : null}
        {data?.caption ? (
          <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>{data.caption}</div>
        ) : null}
      </div>
      <div className="dialog-footer">
        <a
          href={data?.googleMapsUrl || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          เปิดตำแหน่งใน Google Maps
        </a>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          ปิด
        </button>
      </div>
    </ModalDialog>
  );
}
