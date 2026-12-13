import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Modal({ open, title, subtitle, onClose, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="alba-modal-title"
    >
      <div
        className="bg-white border-t sm:border border-[#EAE6DF] rounded-t-[28px] sm:rounded-[28px] shadow-2xl w-full sm:max-w-lg max-h-[90dvh] flex flex-col sheet-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Material 3 Bottom Sheet Drag Handle (mobile) */}
        <div className="pt-3 pb-1 flex justify-center sm:hidden shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#D7D1C6]" aria-hidden="true" />
        </div>

        <div className="px-5 sm:px-6 pt-3 sm:pt-6 pb-3 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3
              id="alba-modal-title"
              className="font-display font-semibold text-xl text-[#1F1F1F] leading-snug"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="text-sm text-[#7A7670] mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-11 h-11 rounded-full flex items-center justify-center bg-[#F4F1EC] text-[#5F5B55] hover:text-[#1F1F1F] hover:bg-[#EAE5DC] active:scale-95 transition-all shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 pb-6 pb-safe overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
