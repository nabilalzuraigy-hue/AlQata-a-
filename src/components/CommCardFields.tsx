import { AlertTriangle } from 'lucide-react';
import { SEPARATE_CARD_ALERT, WEG_FIXED_ALERT } from '../constants';
import { CommCardInfo, CommCardStatus } from '../types';

interface CommCardFieldsProps {
  value: CommCardInfo;
  onChange: (next: CommCardInfo) => void;
  isWeg?: boolean;
  labelPrefix?: string;
}

export function CommCardFields({
  value,
  onChange,
  isWeg = false,
  labelPrefix = 'كرت الاتصال (حقل إلزامي)',
}: CommCardFieldsProps) {
  const showSeparateWarning = value.status === 'separate' && !value.installed;

  return (
    <div className="space-y-3 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-bold text-[#0D47A1]">
          {labelPrefix} *
        </label>
        <span className="text-xs text-slate-600">
          المهندس هو من يحدد نوع الكرت بعد فحص الجهاز الحقيقي
        </span>
      </div>

      {isWeg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm font-semibold text-[#B91C1C]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{WEG_FIXED_ALERT}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {(
          [
            { id: 'builtin', label: 'مدمج في الجهاز' },
            { id: 'separate', label: 'كرت منفصل يطلب ويركب' },
            { id: 'none', label: 'لا يوجد' },
          ] as { id: CommCardStatus; label: string }[]
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() =>
              onChange({
                status: opt.id,
                cardName: opt.id === 'separate' ? value.cardName : '',
                installed: opt.id === 'builtin' ? true : opt.id === 'separate' ? value.installed : false,
              })
            }
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
              value.status === opt.id
                ? 'border-[#0D47A1] bg-[#0D47A1] text-white'
                : 'border-[#BFDBFE] bg-white text-[#0D47A1] hover:bg-[#E8F1FB]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {value.status === 'separate' && (
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              اسم كرت الاتصال المنفصل *
            </label>
            <input
              type="text"
              value={value.cardName}
              onChange={(e) => onChange({ ...value, cardName: e.target.value })}
              placeholder="مثال: RS485 Modbus-RTU الإضافي"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0D47A1] focus:ring-2 focus:ring-[#0D47A1]/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              هل ركّب الكرت؟ *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...value, installed: true })}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-bold transition-colors ${
                  value.installed
                    ? 'border-[#15803D] bg-[#15803D] text-white'
                    : 'border-[#BFDBFE] bg-white text-slate-700 hover:bg-[#ECFDF3]'
                }`}
              >
                نعم، تم التركيب
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...value, installed: false })}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-bold transition-colors ${
                  !value.installed
                    ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                    : 'border-[#BFDBFE] bg-white text-slate-700 hover:bg-[#FEF2F2]'
                }`}
              >
                لا، لم يركّب بعد
              </button>
            </div>
          </div>
        </div>
      )}

      {showSeparateWarning && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FEF9E7] p-3 text-sm font-bold text-[#B47800]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
          <span className="text-[#B91C1C]">{SEPARATE_CARD_ALERT}</span>
        </div>
      )}
    </div>
  );
}
