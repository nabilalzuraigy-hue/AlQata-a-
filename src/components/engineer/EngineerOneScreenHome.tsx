import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  FolderArchive,
  Gauge,
  Home,
  PauseCircle,
  Plus,
  Search,
  Settings,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { BRAND_INFO } from '../../constants';
import { AppRoute, AppState } from '../../types';
import { SectorLogo } from '../SectorLogo';

interface EngineerOneScreenHomeProps {
  state: AppState;
  unreadNotificationsCount: number;
  onNavigate: (route: AppRoute) => void;
  onOpenDevice: (deviceId: string) => void;
  onLogout: () => void;
}

/**
 * Reference Image 2: Engineer's ONE-SCREEN Dark-Navy Liquid Glass Home.
 * Fixed vertical percentage heights totaling 100dvh:
 *   Header + Search:              18dvh
 *   Row (شغالة + واقفة):           15dvh
 *   Row (أعطال اليوم + آخر تحديث): 15dvh
 *   Row (مضخات وغطاسات + بيوت):   18dvh
 *   Row (مشاريع + أعطال وسجل):     18dvh
 *   Button (ملف مشروع جديد):       8dvh
 *   Margins & gaps:                8dvh  (1.0 top + 1.0 bottom + 5×1.2 gaps)
 * ZERO scroll, ZERO bottom bar, ZERO live readings or project list on home!
 */
export function EngineerOneScreenHome({
  state,
  unreadNotificationsCount,
  onNavigate,
  onOpenDevice,
  onLogout,
}: EngineerOneScreenHomeProps) {
  const [search, setSearch] = useState('');

  const runningCount = state.devices.filter((d) => d.runState === 'running').length;
  const stoppedCount = state.devices.filter(
    (d) => d.runState === 'stopped' || d.runState === 'offline',
  ).length;
  const faultCount = state.devices.filter((d) => d.runState === 'fault').length;

  // Pump VFD summary (count + running + fault)
  const pumpDevices = state.devices.filter((d) => d.typeId === 'pump_vfd');
  const pumpsRunning = pumpDevices.filter((d) => d.runState === 'running').length;
  const pumpsFault = pumpDevices.filter((d) => d.runState === 'fault').length;

  // Homes & Hybrid summary (count + lowest battery SOC%)
  const homeDevices = state.devices.filter((d) => d.typeId !== 'pump_vfd');
  const socValues = homeDevices
    .map((d) => d.lithiumReadings.socPercent ?? d.hybridReadings.batterySocPercent)
    .filter((v): v is number => v !== null);
  const lowestSoc = socValues.length > 0 ? Math.min(...socValues) : null;

  const q = search.trim().toLowerCase();
  const matchingSites = q
    ? state.devices.filter((d) => d.siteName.toLowerCase().includes(q))
    : [];

  const lastUpdateLabel =
    state.devices.find((d) => d.connected && d.lastReadingAt)?.lastReadingAt ??
    'محلياً الآن';

  return (
    <div className="engineer-night-canvas fixed inset-0 flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden">
      <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-[1.2dvh] overflow-hidden px-3 py-[1dvh] sm:px-5">
        {/* ============================================================= */}
        {/* 1. HEADER + SEARCH (18dvh)                                     */}
        {/* ============================================================= */}
        <div className="flex h-[18dvh] min-h-[96px] shrink-0 flex-col justify-between gap-1.5">
          {/* Single-row Header: Logo + Full Brand + Subtitle + Bell + Gear + Back */}
          <header className="flex min-h-0 flex-1 items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="shrink-0">
                <SectorLogo size={36} />
              </div>
              <div className="min-w-0 leading-tight">
                <h1 className="whitespace-nowrap text-[clamp(0.9rem,4vw,1.3rem)] font-extrabold leading-tight text-white">
                  {BRAND_INFO.projectName}
                </h1>
                <p className="whitespace-nowrap text-[clamp(0.62rem,2.6vw,0.78rem)] font-bold leading-tight text-sky-200">
                  مراقبة المهندس
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('engineer_notifications')}
                className="m3-expressive-btn liquid-glass relative inline-flex h-9 w-9 items-center justify-center rounded-full text-white sm:h-10 sm:w-10"
                aria-label="تنبيهات المهندس"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -left-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#EF4444] px-1 font-mono text-[9px] font-extrabold text-white tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('engineer_settings')}
                className="m3-expressive-btn liquid-glass inline-flex h-9 w-9 items-center justify-center rounded-full text-[#FACC15] sm:h-10 sm:w-10"
                aria-label="إعدادات المهندس"
              >
                <Settings className="h-[18px] w-[18px]" />
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="m3-expressive-btn liquid-glass inline-flex h-9 w-9 items-center justify-center rounded-full text-sky-100 sm:h-10 sm:w-10"
                aria-label="رجوع وتسجيل خروج"
              >
                <ArrowRight className="h-[18px] w-[18px]" />
              </button>
            </div>
          </header>

          {/* Compact Search Bar */}
          <div className="relative h-[38px] shrink-0 sm:h-[42px]">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-300" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن موقع أو جهاز..."
              className="liquid-glass h-full w-full rounded-2xl pr-9 pl-8 text-xs font-semibold text-white placeholder:text-sky-200/70 outline-none focus:border-[#38BDF8] sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute left-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-white/10 text-sky-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {q && (
              <div className="liquid-glass absolute inset-x-0 top-[42px] z-50 max-h-48 overflow-y-auto rounded-2xl p-2 shadow-xl">
                {matchingSites.length === 0 ? (
                  <div className="p-2 text-center text-xs text-sky-200">لا توجد مواقع</div>
                ) : (
                  matchingSites.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setSearch('');
                        onOpenDevice(d.id);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-right text-xs text-white hover:bg-white/10"
                    >
                      <span className="font-bold leading-snug">{d.siteName}</span>
                      <span className="shrink-0 text-[#FACC15]">فتح</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* ============================================================= */}
        {/* 2. ROW: مواقع شغالة + مواقع واقفة (15dvh)                      */}
        {/* ============================================================= */}
        <div className="grid h-[15dvh] min-h-[80px] w-full shrink-0 grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('engineer_projects')}
            className="liquid-glass-running m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[clamp(0.7rem,3vw,0.85rem)] font-extrabold text-emerald-100">
                مواقع شغالة
              </span>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-[#4ADE80]">
                <Activity className="h-4 w-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-white tabular-nums">
                {runningCount}
              </span>
              <span className="text-[11px] font-bold text-emerald-200">
                من {state.devices.length}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('engineer_projects')}
            className="liquid-glass m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[clamp(0.7rem,3vw,0.85rem)] font-extrabold text-sky-100">
                مواقع واقفة
              </span>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-[#FACC15]">
                <PauseCircle className="h-4 w-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-[#FACC15] tabular-nums">
                {stoppedCount}
              </span>
              <span className="text-[11px] font-bold text-sky-200">موقع</span>
            </div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* 3. ROW: أعطال اليوم + آخر تحديث (15dvh)                        */}
        {/* ============================================================= */}
        <div className="grid h-[15dvh] min-h-[80px] w-full shrink-0 grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('engineer_faults')}
            className="liquid-glass-fault m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[clamp(0.7rem,3vw,0.85rem)] font-extrabold text-red-100">
                أعطال اليوم
              </span>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-red-500/25 text-[#FCA5A5]">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-[#FF6B6B] tabular-nums">
                {faultCount}
              </span>
              <span className="text-[11px] font-bold text-red-200">
                {faultCount === 0 ? 'مستقرة' : 'نشط'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('engineer_settings')}
            className="liquid-glass m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[clamp(0.7rem,3vw,0.85rem)] font-extrabold text-sky-100">
                آخر تحديث
              </span>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-[#38BDF8]">
                <Wifi className="h-4 w-4" />
              </div>
            </div>
            <div className="leading-tight">
              <div className="text-[clamp(0.9rem,3.4vw,1.1rem)] font-extrabold text-white">
                {lastUpdateLabel}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold text-sky-200">
                اتصال البوابة
              </div>
            </div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* 4. ROW: مضخات وغطاسات + بيوت وهايبرد (18dvh)                   */}
        {/* ============================================================= */}
        <div className="grid h-[18dvh] min-h-[96px] w-full shrink-0 grid-cols-2 gap-2.5 sm:gap-3">
          {/* مضخات وغطاسات: العدد + كم شغال + كم فيه عطل */}
          <button
            type="button"
            onClick={() => onNavigate('engineer_pumps')}
            className="liquid-glass m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-start justify-between gap-1">
              <h2 className="text-[clamp(0.78rem,3.2vw,0.98rem)] font-extrabold leading-tight text-white">
                مضخات وغطاسات
              </h2>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/25 text-[#38BDF8]">
                <Gauge className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-white tabular-nums">
                {pumpDevices.length}
              </span>
              <span className="text-[11px] font-bold text-sky-200">مضخة</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-extrabold sm:text-[11px]">
              <span className="text-[#4ADE80] tabular-nums">{pumpsRunning} شغال</span>
              <span className={pumpsFault > 0 ? 'text-[#FF6B6B] tabular-nums' : 'text-sky-200/70 tabular-nums'}>
                {pumpsFault} عطل
              </span>
            </div>
          </button>

          {/* بيوت وهايبرد: العدد + أقل نسبة شحن بطارية */}
          <button
            type="button"
            onClick={() => onNavigate('engineer_homes')}
            className="liquid-glass m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-start justify-between gap-1">
              <h2 className="text-[clamp(0.78rem,3.2vw,0.98rem)] font-extrabold leading-tight text-white">
                بيوت وهايبرد
              </h2>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-[#FACC15]">
                <Home className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-[#FACC15] tabular-nums">
                {homeDevices.length}
              </span>
              <span className="text-[11px] font-bold text-sky-200">منظومة</span>
            </div>

            <div className="text-[10px] font-extrabold sm:text-[11px]">
              {lowestSoc !== null ? (
                <span className={lowestSoc <= 25 ? 'text-[#FF6B6B]' : 'text-[#4ADE80]'}>
                  أقل شحن: {lowestSoc}%
                </span>
              ) : (
                <span className="text-sky-200">لا توجد قراءة</span>
              )}
            </div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* 5. ROW: مشاريع + أعطال وسجل (18dvh)                            */}
        {/* ============================================================= */}
        <div className="grid h-[18dvh] min-h-[96px] w-full shrink-0 grid-cols-2 gap-2.5 sm:gap-3">
          {/* مشاريع: عدد المشاريع فقط */}
          <button
            type="button"
            onClick={() => onNavigate('engineer_projects')}
            className="liquid-glass m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-start justify-between gap-1">
              <h2 className="text-[clamp(0.85rem,3.4vw,1.02rem)] font-extrabold leading-tight text-white">
                مشاريع
              </h2>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/25 text-white">
                <FolderArchive className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-white tabular-nums">
                {state.engineerProjects.length}
              </span>
              <span className="text-[11px] font-bold text-sky-200">مشروع</span>
            </div>

            <div className="text-[10px] font-bold text-sky-200 sm:text-[11px]">
              أرشيف المشاريع
            </div>
          </button>

          {/* أعطال وسجل: ملخص أعطال اليوم */}
          <button
            type="button"
            onClick={() => onNavigate('engineer_faults')}
            className="liquid-glass-fault m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-3 text-right"
          >
            <div className="flex items-start justify-between gap-1">
              <h2 className="text-[clamp(0.8rem,3.2vw,1rem)] font-extrabold leading-tight text-white">
                أعطال وسجل
              </h2>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500/25 text-[#FCA5A5]">
                <Wrench className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.6rem,4.6dvh,2.4rem)] font-extrabold text-[#FCA5A5] tabular-nums">
                {faultCount}
              </span>
              <span className="text-[11px] font-bold text-red-200">أعطال اليوم</span>
            </div>

            <div className="text-[10px] font-bold text-red-200 sm:text-[11px]">
              السجل: {state.faultLogs.length} حدث
            </div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* 6. BUTTON: ملف مشروع جديد (8dvh)                               */}
        {/* ============================================================= */}
        <button
          type="button"
          onClick={() => onNavigate('engineer_add_project')}
          className="m3-expressive-btn flex h-[8dvh] min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-[18px] bg-gradient-to-l from-[#FACC15] to-[#EAB308] text-sm font-extrabold text-[#071633] shadow-[0_8px_24px_rgba(234,179,8,0.35)] sm:text-base"
        >
          <Plus className="h-5 w-5 stroke-[2.8]" />
          <span>ملف مشروع جديد</span>
        </button>
      </div>
    </div>
  );
}
