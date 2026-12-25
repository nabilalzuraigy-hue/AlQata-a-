import { useState } from 'react';
import { Building2, Eye, EyeOff, KeyRound, Wrench } from 'lucide-react';
import { EngineerAccessCode } from '../types';
import { SectorLogo } from './SectorLogo';

interface LoginScreenProps {
  sultanAccessCode: string;
  engineerCodes: EngineerAccessCode[];
  onSetFirstSultanCode: (newCode: string) => void;
  onLoginSultan: () => void;
  onLoginEngineer: (codeObj: EngineerAccessCode) => void;
}

/**
 * Clean ONE-SCREEN non-scrolling login strictly separated by private codes.
 * Zero extra explanations, zero overlapping role buttons, zero code hints.
 */
export function LoginScreen({
  sultanAccessCode,
  engineerCodes,
  onSetFirstSultanCode,
  onLoginSultan,
  onLoginEngineer,
}: LoginScreenProps) {
  const [selectedRole, setSelectedRole] = useState<'sultan' | 'engineer'>('sultan');
  const [codeInput, setCodeInput] = useState('');
  const [confirmCodeInput, setConfirmCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');

  const isFirstSultanRun = !sultanAccessCode.trim();
  const isEngineer = selectedRole === 'engineer';

  const switchRole = (role: 'sultan' | 'engineer') => {
    setSelectedRole(role);
    setCodeInput('');
    setConfirmCodeInput('');
    setShowCode(false);
    setError('');
  };

  const handleSultanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim();

    if (isFirstSultanRun) {
      if (cleaned.length < 4) {
        setError('الكود قصير، أدخل 4 أحرف أو أرقام على الأقل.');
        return;
      }
      if (cleaned !== confirmCodeInput.trim()) {
        setError('الكود غير متطابق.');
        return;
      }
      const clashesEngineer = engineerCodes.some(
        (c) => c.code.toUpperCase() === cleaned.toUpperCase(),
      );
      if (clashesEngineer) {
        setError('هذا الكود مستخدم للمهندس، اختر كوداً آخر خاصاً بك.');
        return;
      }
      setError('');
      onSetFirstSultanCode(cleaned);
      onLoginSultan();
      return;
    }

    if (!cleaned || cleaned !== sultanAccessCode.trim()) {
      setError('الكود غير صحيح');
      return;
    }
    setError('');
    onLoginSultan();
  };

  const handleEngineerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setError('الكود غير صحيح');
      return;
    }
    // Reject Sultan's code explicitly in Engineer slot
    if (sultanAccessCode.trim() && cleaned === sultanAccessCode.trim().toUpperCase()) {
      setError('الكود غير صحيح');
      return;
    }
    const found = engineerCodes.find(
      (c) => c.code.toUpperCase() === cleaned && c.active,
    );
    if (!found) {
      setError('الكود غير صحيح');
      return;
    }
    setError('');
    onLoginEngineer(found);
  };

  return (
    <div
      className={`fixed inset-0 flex h-[100dvh] max-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-3 transition-colors duration-300 ${
        isEngineer ? 'engineer-night-canvas' : 'sultan-canvas'
      }`}
    >
      <div className="flex w-full max-w-md flex-col gap-3.5 sm:gap-4">
        {/* 1. Brand Header — Title + ONE supervision line only */}
        <div
          className={`rounded-[26px] px-5 py-5 text-center sm:px-7 sm:py-6 ${
            isEngineer
              ? 'liquid-glass-strong text-white'
              : 'quiet-card border-2 border-[#EAB308]/70 bg-white text-[#071633]'
          }`}
        >
          <div className="flex justify-center">
            <SectorLogo size={68} />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">
            القطاع للطاقة الشمسية
          </h1>
          <p
            className={`mt-1.5 text-xs font-bold sm:text-sm ${
              isEngineer ? 'text-[#FACC15]' : 'text-[#B47800]'
            }`}
          >
            إشراف الشيخ عادل القطاع - المدير العام
          </p>
        </div>

        {/* 2. Role Selector Cards — Name + Title ONLY */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => switchRole('sultan')}
            className={`m3-bento-card flex min-h-[96px] flex-col justify-between rounded-[22px] p-4 text-right ${
              !isEngineer
                ? 'border-2 border-[#0D47A1] bg-white text-[#071633] shadow-lg'
                : 'liquid-glass text-white opacity-80 hover:opacity-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  !isEngineer
                    ? 'bg-[#0D47A1] text-[#FACC15]'
                    : 'bg-white/15 text-[#FACC15]'
                }`}
              >
                <Building2 className="h-5 w-5" />
              </div>
            </div>
            <div>
              <div className="text-base font-extrabold leading-tight">سلطان القطاع</div>
              <div
                className={`mt-0.5 text-xs font-bold ${
                  !isEngineer ? 'text-slate-500' : 'text-sky-200'
                }`}
              >
                المدير التجاري
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => switchRole('engineer')}
            className={`m3-bento-card flex min-h-[96px] flex-col justify-between rounded-[22px] p-4 text-right ${
              isEngineer
                ? 'liquid-glass-strong border-2 border-[#FACC15] text-white shadow-lg'
                : 'quiet-card text-[#071633] hover:border-[#0D47A1]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isEngineer
                    ? 'bg-[#EAB308] text-[#071633]'
                    : 'bg-[#071633] text-[#FACC15]'
                }`}
              >
                <Wrench className="h-5 w-5" />
              </div>
            </div>
            <div>
              <div className="text-base font-extrabold leading-tight">المهندس الفني</div>
              <div
                className={`mt-0.5 text-xs font-bold ${
                  isEngineer ? 'text-sky-200' : 'text-slate-500'
                }`}
              >
                مهندس المراقبة
              </div>
            </div>
          </button>
        </div>

        {/* 3. Single Role-Specific Code Form — NEVER both buttons together! */}
        <div
          className={`rounded-[24px] p-4 sm:p-5 ${
            isEngineer ? 'liquid-glass text-white' : 'quiet-card text-[#071633]'
          }`}
        >
          {!isEngineer ? (
            <form onSubmit={handleSultanSubmit} className="space-y-3">
              <label
                htmlFor="sultan-code-input"
                className="flex items-center gap-2 text-sm font-extrabold text-[#0D47A1]"
              >
                <KeyRound className="h-4 w-4 text-[#B47800]" />
                <span>
                  {isFirstSultanRun ? 'تعيين كود سلطان الخاص لأول مرة' : 'كود سلطان القطاع'}
                </span>
              </label>

              <div className="relative">
                <input
                  id="sultan-code-input"
                  type={showCode ? 'text' : 'password'}
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    if (error) setError('');
                  }}
                  dir="ltr"
                  autoComplete="off"
                  placeholder={isFirstSultanRun ? 'أدخل كودك الجديد' : '••••••'}
                  className="min-h-[48px] w-full rounded-2xl border border-[#BFDBFE] bg-[#F8FBFF] px-4 pl-11 font-mono text-base font-extrabold text-[#071633] outline-none focus:border-[#0D47A1] focus:ring-2 focus:ring-[#0D47A1]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  aria-label={showCode ? 'إخفاء الكود' : 'إظهار الكود'}
                >
                  {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {isFirstSultanRun && (
                <input
                  type={showCode ? 'text' : 'password'}
                  value={confirmCodeInput}
                  onChange={(e) => {
                    setConfirmCodeInput(e.target.value);
                    if (error) setError('');
                  }}
                  dir="ltr"
                  autoComplete="off"
                  placeholder="تأكيد الكود"
                  className="min-h-[48px] w-full rounded-2xl border border-[#BFDBFE] bg-[#F8FBFF] px-4 font-mono text-base font-extrabold text-[#071633] outline-none focus:border-[#0D47A1] focus:ring-2 focus:ring-[#0D47A1]/20"
                />
              )}

              {error && (
                <p className="text-center text-sm font-extrabold text-[#B91C1C]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="m3-expressive-btn min-h-[50px] w-full rounded-2xl bg-[#0D47A1] px-6 text-base font-extrabold text-white shadow-md hover:bg-[#1565C0]"
              >
                {isFirstSultanRun ? 'حفظ ودخول سلطان القطاع' : 'دخول سلطان القطاع'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleEngineerSubmit} className="space-y-3">
              <label
                htmlFor="engineer-code-input"
                className="flex items-center gap-2 text-sm font-extrabold text-[#FACC15]"
              >
                <KeyRound className="h-4 w-4" />
                <span>كود المهندس الفني</span>
              </label>

              <div className="relative">
                <input
                  id="engineer-code-input"
                  type={showCode ? 'text' : 'password'}
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    if (error) setError('');
                  }}
                  dir="ltr"
                  autoComplete="off"
                  placeholder="QT-XXXXXX"
                  className="min-h-[48px] w-full rounded-2xl border border-sky-300/35 bg-[#051026]/80 px-4 pl-11 font-mono text-base font-extrabold text-white outline-none focus:border-[#FACC15] focus:ring-2 focus:ring-[#FACC15]/25"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-200"
                  aria-label={showCode ? 'إخفاء الكود' : 'إظهار الكود'}
                >
                  {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {error && (
                <p className="text-center text-sm font-extrabold text-[#FCA5A5]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="m3-expressive-btn min-h-[50px] w-full rounded-2xl bg-gradient-to-l from-[#FACC15] to-[#D99B00] px-6 text-base font-extrabold text-[#071633] shadow-lg hover:brightness-105"
              >
                دخول المهندس الفني
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
