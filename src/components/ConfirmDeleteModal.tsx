import React, { useEffect, useRef } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';

export interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  targetSummary: string;
  targetSubtext?: string;
  consequence: string;
  paidWarning?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  targetSummary,
  targetSubtext,
  consequence,
  paidWarning,
  confirmLabel = '確定刪除',
  onCancel,
  onConfirm,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Default focus on "取消" to prevent accidental confirmation via Enter/Space
    cancelBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[360px] rounded-2xl bg-[#16131D] border border-rose-500/40 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5 text-rose-400" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3
              id="confirm-delete-title"
              className="font-serif-tc text-base font-black text-white"
            >
              {title}
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">{consequence}</p>
          </div>
        </div>

        {/* Target item identification */}
        <div className="rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 space-y-0.5">
          <p className="text-xs font-bold text-white break-words">{targetSummary}</p>
          {targetSubtext && (
            <p className="text-[11px] text-zinc-400 leading-snug break-words">
              {targetSubtext}
            </p>
          )}
        </div>

        {/* Paid content warning (non-recoverable & non-refundable) */}
        {paidWarning && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-400/45 px-3 py-2.5 flex items-start gap-2 text-[11px] text-amber-100 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>{paidWarning}</span>
          </div>
        )}

        {/* Action buttons: default focus on 取消, red warning on 確定刪除 */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white shadow-lg shadow-rose-900/40 transition focus:outline-none focus:ring-2 focus:ring-rose-300"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
