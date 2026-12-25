import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  CloudOff,
  KeyRound,
  Search,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AppState } from '../types';
import { SectorLogo } from './SectorLogo';

interface SultanMonitoringPageProps {
  state: AppState;
  cloudConnected?: boolean;
  cloudEmail?: string;
  cloudStatus?: string;
  cloudBusy?: boolean;
  onConnectCloud?: () => void;
  onDisconnectCloud?: () => void;
  onUploadCloudSeed?: () => void;
  onBack: () => void;
  onOpenCodeModal: () => void;
}

/**
 * Reference Image 3: Sultan's Remote Monitoring page (daytime white wrapper + Liquid Glass hero
 * + crisp site rows showing status ONLY — NO parameters/commands + bottom big golden code generator button!).
 */
export function SultanMonitoringPage({
  state,
  cloudConnected = false,
  cloudEmail,
  cloudStatus,
  cloudBusy = false,
  onConnectCloud,
  onDisconnectCloud,
  onUploadCloudSeed,
  onBack,
  onOpenCodeModal,
}: SultanMonitoringPageProps) {
  const [search, setSearch] = useState('');

  const runningCount = state.devices.filter((d) => d.runState === 'running').length;
  const faultCount = state.devices.filter((d) => d.runState === 'fault').length;

  const q = search.trim().toLowerCase();
  const filteredProjects = state.engineerProjects.filter((p) => {
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.location.toLowerCase().includes(q);
  });

  return (
    <div className="sultan-canvas min-h-screen pb-24">
      <div className="mx-auto max-w-2xl space-y-4 px-3 py-3 sm:px-5 sm:py-4">
        {/* Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="m3-expressive-btn inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm"
              aria-label="رجوع"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-xl font-extrabold text-[#071633] sm:text-2xl">
                المراقبة عن بعد
              </h1>
              <p className="text-[11px] font-semibold text-slate-600">
                تفاصيل حالة جميع مواقع التركيب لحظة بلحظة
              </p>
            </div>
          </div>
          <SectorLogo size={42} />
        </header>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0D47A1]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن موقع، مدينة، حالة..."
            className="h-12 w-full rounded-2xl border border-[#DBEAFE] bg-white pr-10 pl-4 text-sm font-semibold outline-none focus:border-[#0D47A1]"
          />
        </div>

        {/* Hero Dark Navy Liquid Glass Card */}
        <section className="liquid-glass-strong rounded-[24px] p-4 text-white sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold">حالة المواقع</h2>
              <p className="text-xs text-sky-200">
                ملخص لسلطان فقط — بدون باراميترز أو أوامر تشغيل
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#4ADE80]">
              <Activity className="h-3.5 w-3.5" /> مباشر
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="liquid-glass-running rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-100">
                <span>مواقع شغالة</span>
                <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
              </div>
              <div className="mt-2 font-mono text-4xl font-extrabold tabular-nums">
                {runningCount}
              </div>
            </div>
            <div className="liquid-glass-fault rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-red-100">
                <span>مواقع فيها عطل</span>
                <AlertTriangle className="h-4 w-4 text-[#FCA5A5]" />
              </div>
              <div className="mt-2 font-mono text-4xl font-extrabold tabular-nums">
                {faultCount}
              </div>
            </div>
          </div>
        </section>

        {/* Cloud Sync Control strictly for Projects & Monitoring (Commercial data stays local!) */}
        {onConnectCloud && (
          <section className="rounded-2xl border border-[#DBEAFE] bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-[#071633]">
                {cloudConnected ? (
                  <Cloud className="h-4 w-4 shrink-0 text-[#16A34A]" />
                ) : (
                  <CloudOff className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <div className="min-w-0">
                  <div className="truncate">
                    {cloudConnected
                      ? `مزامنة المشاريع مفعلة${cloudEmail ? ` (${cloudEmail})` : ''}`
                      : 'مزامنة المشاريع السحابية (اختياري)'}
                  </div>
                  {cloudStatus && (
                    <div className="text-[10px] font-semibold text-[#0D47A1]">
                      {cloudStatus}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {cloudConnected ? (
                  <>
                    {onUploadCloudSeed && (
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={onUploadCloudSeed}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-[#E8F1FB] px-2.5 text-[11px] font-extrabold text-[#0D47A1] disabled:opacity-50"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>رفع المشاريع الحالية</span>
                      </button>
                    )}
                    {onDisconnectCloud && (
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={onDisconnectCloud}
                        className="min-h-[32px] rounded-xl border border-slate-200 px-2.5 text-[11px] font-bold text-slate-600 disabled:opacity-50"
                      >
                        فصل
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={onConnectCloud}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#0D47A1] px-3 text-[11px] font-extrabold text-white disabled:opacity-50"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>{cloudBusy ? 'جارٍ الربط...' : 'تفعيل المزامنة'}</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Projects & Sites List (Pure White Cards matching Image 3) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#071633]">
              قائمة المشاريع والمواقع
            </h3>
            <span className="text-xs font-bold text-[#0D47A1]">
              {filteredProjects.length} مواقع
            </span>
          </div>
          {filteredProjects.map((proj) => {
            const devs = state.devices.filter((d) => d.projectId === proj.id);
            const hasFault = devs.some((d) => d.runState === 'fault');
            const isOnline = devs.some((d) => d.connected);
            const latestReading = devs[0]?.lastReadingAt ?? '—';

            return (
              <div
                key={proj.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                  hasFault
                    ? 'debt-due-card'
                    : 'quiet-card'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-[#071633]">
                    {proj.name}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    {proj.location} · {devs.length} أجهزة
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                    {isOnline ? (
                      <>
                        <Wifi className="h-3.5 w-3.5 text-[#15803D]" />
                        <span>آخر إشارة: {latestReading}</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-3.5 w-3.5 text-[#B91C1C]" />
                        <span className="text-[#B91C1C]">
                          انقطع الاتصال · آخر قراءة: {latestReading}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-extrabold text-white ${
                    hasFault
                      ? 'bg-[#DC2626]'
                      : isOnline
                        ? 'bg-[#16A34A]'
                        : 'bg-[#D97706]'
                  }`}
                >
                  {hasFault ? 'عطل' : isOnline ? 'شغال' : 'واقف'}
                </span>
              </div>
            );
          })}
        </section>
      </div>

      {/* Bottom Sticky Big Golden Gradient Bar Button: توليد كود المهندس (Sultan ONLY!) */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-white via-white/95 to-transparent p-3 sm:p-4">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={onOpenCodeModal}
            className="m3-expressive-btn flex min-h-[58px] w-full items-center justify-between gap-3 rounded-full border-2 border-[#FEF08A] bg-gradient-to-l from-[#FACC15] via-[#EAB308] to-[#D99B00] px-5 text-right text-[#071633] shadow-[0_10px_28px_rgba(180,120,0,0.38)]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#071633] text-[#FACC15]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-extrabold">توليد كود المهندس</div>
                <div className="text-[11px] font-semibold">
                  الكود الفعّال: {state.engineerCodes.find((c) => c.active)?.code ?? 'لا يوجد'}
                </div>
              </div>
            </div>
            <span className="rounded-full bg-white/60 px-3 py-1 text-xs font-extrabold">
              فتح ←
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
