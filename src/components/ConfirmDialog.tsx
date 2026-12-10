import { RotateCcw } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
      className="fixed inset-0 z-50 bg-[#0B1120]/70 backdrop-blur-xs flex items-center justify-center px-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[320px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 text-center shadow-[0_8px_0_#131C33] animate-modal-enter"
      >
        <div className="w-11 h-11 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] text-[#131C33] flex items-center justify-center mx-auto mb-3 shadow-[0_2px_0_#131C33]">
          <RotateCcw className="w-5 h-5" />
        </div>
        <h2
          id="confirm-dialog-title"
          className="font-display text-lg font-extrabold text-[#131C33]"
        >
          {title}
        </h2>
        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
          {description}
        </p>

        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] text-xs font-bold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
