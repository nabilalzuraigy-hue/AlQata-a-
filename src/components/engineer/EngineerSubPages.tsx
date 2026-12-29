import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  ChevronLeft,
  Cloud,
  CloudOff,
  Cpu,
  Download,
  FileCode2,
  FileSpreadsheet,
  FolderArchive,
  Gauge,
  Home,
  Settings,
  Upload,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { IiotBrokerState } from '../../services/iiotClient';
import { AppRoute, AppState, DeviceRecord } from '../../types';
import { formatDateTime } from '../../utils/format';
import { SectorLogo } from '../SectorLogo';

interface EngineerListPageProps {
  mode: 'pumps' | 'homes' | 'projects' | 'faults' | 'settings';
  state: AppState;
  cloudConnected?: boolean;
  cloudEmail?: string;
  cloudStatus?: string;
  cloudBusy?: boolean;
  iiotBroker?: IiotBrokerState;
  onConnectCloud?: () => void;
  onDisconnectCloud?: () => void;
  onUploadCloudSeed?: () => void;
  onBack: () => void;
  onOpenDevice: (deviceId: string) => void;
  onOpenProject: (projectId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

function getRunBadge(device: DeviceRecord) {
  if (device.runState === 'running') {
    return { label: 'شغال', cls: 'bg-emerald-500/25 text-[#4ADE80]' };
  }
  if (device.runState === 'fault') {
    return { label: 'عطل', cls: 'bg-red-500/30 text-[#FCA5A5]' };
  }
  return { label: 'واقف', cls: 'bg-amber-400/20 text-[#FACC15]' };
}

/**
 * Dedicated scrollable detail list pages for Engineer sub-sections:
 * pumps list, homes/hybrid list, projects list (w/ filters & FULL names!),
 * fault logs, and Engineer settings (brands, comm cards, Excel parameter upload).
 */
export function EngineerSubPages({
  mode,
  state,
  cloudConnected = false,
  cloudEmail,
  cloudStatus,
  cloudBusy = false,
  iiotBroker,
  onConnectCloud,
  onDisconnectCloud,
  onUploadCloudSeed,
  onBack,
  onOpenDevice,
  onOpenProject,
  onNavigate,
}: EngineerListPageProps) {
  const [projectFilter, setProjectFilter] = useState<'all' | 'pumps' | 'homes'>('all');

  const getTitle = () => {
    if (mode === 'pumps') return 'مضخات وغطاسات';
    if (mode === 'homes') return 'بيوت وهايبرد';
    if (mode === 'projects') return 'قائمة المشاريع';
    if (mode === 'faults') return 'الأعطال والسجل';
    return 'إعدادات المهندس';
  };

  const pumps = state.devices.filter((d) => d.typeId === 'pump_vfd');
  const homes = state.devices.filter((d) => d.typeId !== 'pump_vfd');
  const projects = state.engineerProjects.filter((p) => {
    if (projectFilter === 'pumps') {
      return state.devices.some((d) => d.projectId === p.id && d.typeId === 'pump_vfd');
    }
    if (projectFilter === 'homes') {
      return state.devices.some((d) => d.projectId === p.id && d.typeId !== 'pump_vfd');
    }
    return true;
  });

  const getBrandLabel = (brandId: string) => {
    const b = state.brandProfiles.find((x) => x.id === brandId);
    return b ? `${b.brand} — ${b.model}` : 'ماركة غير محددة';
  };

  return (
    <div className="engineer-night-canvas min-h-screen px-4 py-4 text-white sm:px-6 sm:py-5">
      <div className="mx-auto max-w-3xl space-y-4 pb-12">
        {/* Top Bar with Back button */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn liquid-glass inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl px-4 text-sm font-bold text-white"
          >
            <ArrowRight className="h-4 w-4 text-[#FACC15]" />
            <span>رجوع</span>
          </button>

          <h1 className="min-w-0 text-center text-lg font-extrabold text-white sm:text-xl">
            {getTitle()}
          </h1>

          <SectorLogo size={38} />
        </header>

        {/* PUMPS LIST */}
        {mode === 'pumps' && (
          <div className="space-y-3">
            {pumps.length === 0 ? (
              <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-sky-200">
                لا توجد مضخات مسجلة حالياً.
              </div>
            ) : (
              pumps.map((d) => {
                const badge = getRunBadge(d);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onOpenDevice(d.id)}
                    className={`m3-bento-card flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-right ${
                      d.runState === 'fault' ? 'liquid-glass-fault' : 'liquid-glass'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-[#38BDF8]">
                        <Gauge className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold leading-snug text-white sm:text-base">
                          {d.siteName}
                        </div>
                        <div className="mt-0.5 text-xs text-sky-200">
                          {getBrandLabel(d.brandProfileId)} · {d.capacityLabel}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <ChevronLeft className="h-4 w-4 text-sky-200" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* HOMES & HYBRID LIST */}
        {mode === 'homes' && (
          <div className="space-y-3">
            {homes.length === 0 ? (
              <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-sky-200">
                لا توجد منظومات بيوت أو هايبرد مسجلة حالياً.
              </div>
            ) : (
              homes.map((d) => {
                const badge = getRunBadge(d);
                const soc =
                  d.lithiumReadings.socPercent ?? d.hybridReadings.batterySocPercent;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onOpenDevice(d.id)}
                    className={`m3-bento-card flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-right ${
                      d.runState === 'fault' ? 'liquid-glass-fault' : 'liquid-glass'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-[#FACC15]">
                        <Home className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold leading-snug text-white sm:text-base">
                          {d.siteName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-sky-200">
                          <span>{d.capacityLabel}</span>
                          {soc !== null && (
                            <span
                              className={`inline-flex items-center gap-1 font-mono font-bold ${
                                soc <= 25 ? 'text-[#FF6B6B]' : 'text-[#4ADE80]'
                              }`}
                            >
                              <BatteryCharging className="h-3.5 w-3.5" />
                              {soc}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <ChevronLeft className="h-4 w-4 text-sky-200" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* PROJECTS LIST WITH FILTERS & FULL WRAPPING NAMES (NO ELLIPSIS!) */}
        {mode === 'projects' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'pumps', label: 'المضخات' },
                  { id: 'homes', label: 'البيوت' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setProjectFilter(f.id)}
                  className={`m3-expressive-btn min-h-[38px] rounded-2xl px-4 text-xs font-extrabold ${
                    projectFilter === f.id
                      ? 'bg-[#EAB308] text-[#071633]'
                      : 'liquid-glass text-sky-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {projects.length === 0 ? (
                <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-sky-200">
                  لا توجد مشاريع في هذا التصنيف.
                </div>
              ) : (
                projects.map((p) => {
                  const pDevs = state.devices.filter((d) => d.projectId === p.id);
                  const hasFault = pDevs.some((d) => d.runState === 'fault');
                  const anyOnline = pDevs.some((d) => d.connected);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      className={`m3-bento-card flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-right ${
                        hasFault ? 'liquid-glass-fault' : 'liquid-glass'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-[#FACC15]">
                          <FolderArchive className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold leading-snug text-white whitespace-normal break-words sm:text-base">
                            {p.name}
                          </div>
                          <div className="mt-0.5 text-xs leading-snug text-sky-200">
                            {p.location} · {pDevs.length} أجهزة
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                            hasFault
                              ? 'bg-red-500/30 text-red-100'
                              : anyOnline
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-amber-500/25 text-amber-200'
                          }`}
                        >
                          {hasFault ? 'عطل' : anyOnline ? 'متصل' : 'متوقف'}
                        </span>
                        <ChevronLeft className="h-4 w-4 text-sky-200" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* FAULTS & EVENT LOG */}
        {mode === 'faults' && (
          <div className="space-y-3">
            {state.devices.filter((d) => d.runState === 'fault').length > 0 && (
              <div className="space-y-2">
                <h2 className="text-sm font-extrabold text-[#FCA5A5]">
                  الأعطال النشطة حالياً
                </h2>
                {state.devices
                  .filter((d) => d.runState === 'fault')
                  .map((fd) => (
                    <button
                      key={fd.id}
                      type="button"
                      onClick={() => onOpenDevice(fd.id)}
                      className="liquid-glass-fault m3-bento-card flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-right"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FCA5A5]" />
                        <div>
                          <div className="text-sm font-extrabold text-white">
                            {fd.siteName}
                          </div>
                          <div className="mt-0.5 text-xs text-red-100">
                            كود العطل: {fd.pumpReadings.faultCode || 'عطل نشط'} · آخر قراءة: {fd.lastReadingAt ?? '—'}
                          </div>
                        </div>
                      </div>
                      <ChevronLeft className="h-4 w-4 shrink-0 text-red-200" />
                    </button>
                  ))}
              </div>
            )}

            <h2 className="pt-1 text-sm font-extrabold text-sky-100">
              سجل الأعطال والأحداث ({state.faultLogs.length})
            </h2>
            {state.faultLogs.length === 0 ? (
              <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-sky-200">
                لا توجد أحداث مسجلة في السجل حتى الآن.
              </div>
            ) : (
              state.faultLogs.map((log) => (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => onOpenDevice(log.deviceId)}
                  className="liquid-glass m3-bento-card w-full rounded-2xl p-4 text-right"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FACC15]">
                      <Wrench className="h-3.5 w-3.5" />
                      {log.typeLabel} · {log.faultCode}
                    </span>
                    <span className="font-mono text-[11px] text-sky-200">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-white">{log.brandModel}</div>
                  <p className="mt-1 text-xs leading-relaxed text-sky-100/90">
                    {log.readingsSnapshot}
                  </p>
                </button>
              ))
            )}
          </div>
        )}

        {/* ENGINEER SETTINGS (Brands + Comm Card + Parameter Excel Sheet + Empty Brands Notice) */}
        {mode === 'settings' && (
          <div className="space-y-3">
            <div className="liquid-glass rounded-3xl p-4">
              <div className="flex items-center gap-2.5 text-sm font-extrabold text-[#FACC15]">
                <Settings className="h-5 w-5" />
                <span>إعدادات المهندس والبوابات</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-sky-100">
                إعدادات الماركات الفارغة (Bedford, Veichi SI23, Frecon, INVT, SAJ, Jntech, WEG, Generic) وكروت الاتصال المنفصلة لا تعمل إلا بعد رفع كشف الإكسل المعتمد.
              </p>
            </div>

            {onConnectCloud && (
              <div className="liquid-glass rounded-3xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                    {cloudConnected ? (
                      <Cloud className="h-5 w-5 text-[#4ADE80]" />
                    ) : (
                      <CloudOff className="h-5 w-5 text-sky-300" />
                    )}
                    <span>مزامنة المشاريع السحابية</span>
                  </div>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                      cloudConnected
                        ? 'bg-emerald-500/25 text-[#4ADE80]'
                        : 'bg-white/10 text-sky-200'
                    }`}
                  >
                    {cloudConnected ? 'متصل' : 'محلي'}
                  </span>
                </div>
                {cloudEmail && (
                  <p className="text-[11px] text-sky-200" dir="ltr">
                    {cloudEmail}
                  </p>
                )}
                {cloudStatus && (
                  <p className="text-xs font-bold text-[#FACC15]">{cloudStatus}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {cloudConnected ? (
                    <>
                      {onUploadCloudSeed && (
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={onUploadCloudSeed}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#EAB308] px-3.5 text-xs font-extrabold text-[#071633] disabled:opacity-50"
                        >
                          <Upload className="h-4 w-4" />
                          <span>رفع المشاريع الحالية</span>
                        </button>
                      )}
                      {onDisconnectCloud && (
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={onDisconnectCloud}
                          className="min-h-[38px] rounded-2xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          فصل المزامنة
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={onConnectCloud}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-[#EAB308] px-4 text-xs font-extrabold text-[#071633] disabled:opacity-50"
                    >
                      <Cloud className="h-4 w-4" />
                      <span>{cloudBusy ? 'جارٍ الربط...' : 'تفعيل المزامنة السحابية'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('engineer_brands')}
              className="liquid-glass m3-bento-card flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-right"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-[#FACC15]">
                  <Cpu className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base font-extrabold text-white">
                    الماركات وكرت الاتصال
                  </div>
                  <div className="mt-0.5 text-xs text-sky-200">
                    إدارة أنواع الانفرترات، الماركات، وحالة كرت RS485 المنفصل
                  </div>
                </div>
              </div>
              <ChevronLeft className="h-5 w-5 shrink-0 text-[#FACC15]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('engineer_excel')}
              className="liquid-glass m3-bento-card flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-right"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-[#38BDF8]">
                  <FileSpreadsheet className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base font-extrabold text-white">
                    رفع كشف إكسل الباراميترز
                  </div>
                  <div className="mt-0.5 text-xs text-sky-200">
                    تحميل القالب، رفع كشف السجلات المعتمد، وإدارة الإصدارات
                  </div>
                </div>
              </div>
              <ChevronLeft className="h-5 w-5 shrink-0 text-[#38BDF8]" />
            </button>

            {/* IIoT MQTT Broker Status + ESP32 Firmware & Protocol Downloads */}
            <div className="liquid-glass rounded-3xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                  {iiotBroker?.brokerConnected ? (
                    <Wifi className="h-5 w-5 text-[#4ADE80]" />
                  ) : (
                    <WifiOff className="h-5 w-5 text-[#FACC15]" />
                  )}
                  <span>بوابات MQTT / ESP32 (RS485 Modbus RTU)</span>
                </div>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                    iiotBroker?.brokerConnected
                      ? 'bg-emerald-500/25 text-[#4ADE80]'
                      : 'bg-amber-400/20 text-[#FACC15]'
                  }`}
                >
                  {iiotBroker?.brokerConnected
                    ? 'وسيط MQTT متصل'
                    : iiotBroker?.brokerConfigured
                      ? 'وسيط MQTT غير متصل'
                      : 'MQTT_BROKER_URL غير مهيأ'}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-sky-200">
                تحميل كود البوابة المحدّث لـ ESP32 (مع حفظ NVS، فاصل مسح 500ms بين الانفرترات، Last Will، وتأكيد ACK) ووثيقة صيغ JSON القياسية وهيكلية قاعدة البيانات.
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/iiot/firmware/esp32"
                  download="esp32_mqtt_modbus_gateway.ino"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-[#EAB308] px-4 text-xs font-extrabold text-[#071633] hover:bg-[#FACC15]"
                >
                  <FileCode2 className="h-4 w-4" />
                  <span>تنزيل كود ESP32 (.ino)</span>
                </a>
                <a
                  href="/api/iiot/docs/schema"
                  download="IIOT_ARCHITECTURE_AND_SCHEMA.md"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Download className="h-4 w-4" />
                  <span>مخطط JSON وقاعدة البيانات (.md)</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
