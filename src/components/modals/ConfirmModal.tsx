'use client';

import { CloseIcon } from '@/components/Icons';
import { ModalDialog } from '@/components/ModalDialog';

interface ConfirmModalProps {
  open: boolean;
  message: string;
  okLabel: string;
  onResolve: (confirmed: boolean) => void;
}

export function ConfirmModal({ open, message, okLabel, onResolve }: ConfirmModalProps) {
  return (
    <ModalDialog
      open={open}
      labelledBy="confirm-dialog-title"
      className="dialog-compact"
      onClose={(returnValue) => onResolve(returnValue === 'confirm')}
    >
      <div className="dialog-header">
        <h2 id="confirm-dialog-title" className="dialog-title">
          ยืนยันการดำเนินการ
        </h2>
        <button
          type="button"
          className="dialog-close-btn"
          aria-label="ปิดหน้าต่าง"
          onClick={() => onResolve(false)}
        >
          <CloseIcon />
        </button>
      </div>
      <form method="dialog">
        <div className="dialog-body">
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-muted)' }}>{message}</p>
        </div>
        <div className="dialog-footer">
          <button type="submit" value="cancel" className="btn btn-secondary" autoFocus>
            ยกเลิก
          </button>
          <button type="submit" value="confirm" className="btn btn-danger-soft">
            {okLabel}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
