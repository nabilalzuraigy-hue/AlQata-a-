import { AlertTriangle } from 'lucide-react';

interface ConfirmCommandModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'blue' | 'red' | 'green';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmCommandModal({
  open,
  title,
  description,
  confirmLabel = 'نعم، تأكيد التنفيذ',
  tone = 'blue',
  onConfirm,
  onCancel,
}: ConfirmCommandModalProps) {
  if (!open) return null;

  const btnColor =
    tone === 'red'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
      : tone === 'green'
        ? 'bg-[#15803D] hover:bg-[#166534] text-white'
        : 'bg-[#0D47A1] hover:bg-[#1565C0] text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#BFDBFE] bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FDE68A] bg-[#FEF9E7] text-[#B47800]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="confirm-modal-title"
              className="text-lg font-bold text-[#0D47A1]"
            >
              هل أنت متأكد؟ — {title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {description}
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#BFDBFE] bg-white px-5 py-2.5 text-sm font-semibold text-[#0D47A1] transition-colors hover:bg-[#E8F1FB] whitespace-nowrap"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap ${btnColor}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
