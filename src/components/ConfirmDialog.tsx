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
      className="fixed inset-0 z-50 bg-[#090E1A]/80 flex items-center justify-center px-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[320px] rounded-2xl bg-[#161F33] border border-slate-700/80 p-5 text-center shadow-2xl animate-modal-enter"
      >
        <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center mx-auto mb-3">
          <RotateCcw className="w-5 h-5" />
        </div>
        <h2
          id="confirm-dialog-title"
          className="font-display text-lg font-extrabold text-white"
        >
          {title}
        </h2>
        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
          {description}
        </p>

        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-bold text-slate-950 transition-colors cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
