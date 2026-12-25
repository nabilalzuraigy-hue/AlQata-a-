import { useState } from 'react';
import { Check, Copy, KeyRound, Plus, ShieldOff, ShieldCheck, Trash2 } from 'lucide-react';
import { EngineerAccessCode } from '../types';
import { formatDateTime, generateEngineerCode, uid } from '../utils/format';

interface EngineerCodesScreenProps {
  codes: EngineerAccessCode[];
  onSaveCode: (code: EngineerAccessCode) => void;
  onDeleteCode: (id: string) => void;
}

export function EngineerCodesScreen({
  codes,
  onSaveCode,
  onDeleteCode,
}: EngineerCodesScreenProps) {
  const [engineerName, setEngineerName] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!engineerName.trim()) {
      setError('أدخل اسم المهندس لتوليد كود دخول خاص به.');
      return;
    }
    const newCode: EngineerAccessCode = {
      id: uid('code'),
      code: generateEngineerCode(),
      engineerName: engineerName.trim(),
      createdAt: new Date().toISOString(),
      active: true,
    };
    onSaveCode(newCode);
    setEngineerName('');
    setError('');
  };

  const handleCopy = async (codeObj: EngineerAccessCode) => {
    try {
      await navigator.clipboard.writeText(codeObj.code);
      setCopiedId(codeObj.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#0D47A1]">
          <KeyRound className="h-6 w-6 text-[#B47800]" />
          <span>توليد كود المهندس (سلطان القطاع وحده)</span>
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          كود المهندس لا ينتهي بوقت ويبقى فعّالاً حتى يوقفه سلطان القطاع. عند توليد كود جديد يُبطَل الكود السابق فوراً.
        </p>
      </div>

      {/* Generate New Code */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-[#BFDBFE] bg-white p-5"
      >
        <h2 className="text-base font-extrabold text-[#0D47A1]">
          توليد كود دخول جديد لمهندس
        </h2>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={engineerName}
            onChange={(e) => setEngineerName(e.target.value)}
            placeholder="اسم المهندس (يُحفظ مع كشوف الباراميترز التي يرفعها)"
            className="min-h-[46px] flex-1 rounded-xl border border-[#BFDBFE] bg-white px-4 text-sm outline-none focus:border-[#0D47A1]"
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0D47A1] px-6 text-sm font-bold text-white hover:bg-[#1565C0] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>توليد كود فوري</span>
          </button>
        </div>
        {error && <p className="mt-2 text-sm font-bold text-[#B91C1C]">{error}</p>}
      </form>

      {/* Codes List */}
      <div className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
        <h2 className="text-base font-extrabold text-[#0D47A1]">
          الأكواد الصادرة ({codes.length})
        </h2>
        {codes.length === 0 ? (
          <div className="mt-4 rounded-xl bg-[#F8FBFF] p-8 text-center text-sm text-slate-600">
            لم يتم توليد أي كود مهندس بعد.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-[#BFDBFE] bg-[#F8FBFF] text-xs font-bold text-[#0D47A1]">
                  <th className="px-3 py-3">الكود</th>
                  <th className="px-3 py-3">اسم المهندس</th>
                  <th className="px-3 py-3">الحالة</th>
                  <th className="px-3 py-3">تاريخ التوليد</th>
                  <th className="px-3 py-3 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => (
                  <tr key={c.id} className="border-b border-[#E8F1FB] last:border-b-0">
                    <td className="px-3 py-3 font-mono text-base font-extrabold text-[#0D47A1] tabular-nums" dir="ltr">
                      {c.code}
                    </td>
                    <td className="px-3 py-3 font-bold text-slate-900">{c.engineerName}</td>
                    <td className="px-3 py-3 text-xs font-extrabold">
                      {c.active ? (
                        <span className="text-[#15803D]">فعّال</span>
                      ) : (
                        <span className="text-[#B91C1C]">موقوف</span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {formatDateTime(c.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(c)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#BFDBFE] px-2.5 text-xs font-bold text-[#0D47A1] hover:bg-[#E8F1FB]"
                        >
                          {copiedId === c.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#15803D]" />
                              <span>تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>نسخ</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveCode({ ...c, active: !c.active })}
                          className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap ${
                            c.active
                              ? 'border-[#FDE68A] bg-[#FEF9E7] text-[#B47800]'
                              : 'border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]'
                          }`}
                        >
                          {c.active ? (
                            <>
                              <ShieldOff className="h-3.5 w-3.5" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>تفعيل</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCode(c.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
