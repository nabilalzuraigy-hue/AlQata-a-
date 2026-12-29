import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  Bell,
  CheckCircle2,
  ChevronLeft,
  Cpu,
  FileSpreadsheet,
  FolderArchive,
  Gauge,
  KeyRound,
  Lock,
  PauseCircle,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Square,
  Sun,
  Wifi,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import { IiotBrokerState } from '../../services/iiotClient';
import {
  BRAND_INFO,
  SEPARATE_CARD_ALERT,
  UNIFIED_PUMP_TARGET_FREQUENCIES,
  WEG_FIXED_ALERT,
} from '../../constants';
import { createEmptyDeviceReadings } from '../../store';
import {
  AppState,
  BrandProfile,
  CommCardInfo,
  DeviceRecord,
  EngineerProject,
  InverterType,
  ParameterSheetVersion,
  UserRole,
} from '../../types';
import { formatDateTime, todayIsoDate, uid } from '../../utils/format';
import { CommCardFields } from '../CommCardFields';
import { ConfirmCommandModal } from '../ConfirmCommandModal';
import { SectorLogo } from '../SectorLogo';
import { ExcelUploadPanel } from './ExcelUploadPanel';
import { TypesAndBrandsPanel } from './TypesAndBrandsPanel';

interface EngineerNightDashboardProps {
  role: UserRole;
  state: AppState;
  initialView?: EngView;
  initialSectionTab?: 'all' | 'pumps' | 'homes';
  initialProjectId?: string;
  initialDeviceId?: string;
  unreadNotificationsCount?: number;
  iiotBroker?: IiotBrokerState;
  lastCmdFeedback?: string;
  onPushGatewayConfig?: (gatewayId?: string) => void;
  onOpenNotifications?: () => void;
  onBackToSultanHome?: () => void;
  onBackToEngineerHome?: () => void;
  onOpenCodeModal?: () => void;
  onLogout?: () => void;
  onSaveProject: (project: EngineerProject) => void;
  onSaveDevice: (device: DeviceRecord) => void;
  onAddType: (type: InverterType) => void;
  onSaveBrand: (brand: BrandProfile) => void;
  onSaveSheetVersion: (brandProfileId: string, ver: ParameterSheetVersion) => void;
  onRestoreVersion: (brandProfileId: string, verNum: number) => void;
  onExecuteCommand: (deviceId: string, label: string, value?: string) => void;
}

type EngView =
  | 'dashboard'
  | 'project_detail'
  | 'device_detail'
  | 'add_project'
  | 'types_brands'
  | 'excel_upload';

function BatterySocRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 46;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.22)"
          strokeWidth="10"
        />
        <defs>
          <linearGradient id="socGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#FACC15" />
          </linearGradient>
        </defs>
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke="url(#socGrad)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-extrabold text-white tabular-nums">
          {clamped}%
        </span>
        <span className="text-[10px] font-bold text-emerald-300">نسبة الشحن</span>
      </div>
    </div>
  );
}

function MiniSparkline({ color, points }: { color: string; points: string }) {
  return (
    <svg viewBox="0 0 120 34" className="h-8 w-24 shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function EngineerNightDashboard({
  role,
  state,
  initialView = 'dashboard',
  initialSectionTab = 'all',
  initialProjectId,
  initialDeviceId,
  unreadNotificationsCount,
  iiotBroker,
  lastCmdFeedback,
  onPushGatewayConfig,
  onOpenNotifications,
  onBackToSultanHome,
  onBackToEngineerHome,
  onOpenCodeModal,
  onLogout,
  onSaveProject,
  onSaveDevice,
  onAddType,
  onSaveBrand,
  onSaveSheetVersion,
  onRestoreVersion,
  onExecuteCommand,
}: EngineerNightDashboardProps) {
  const [view, setView] = useState<EngView>(initialView);
  const [search, setSearch] = useState('');
  const [sectionTab, setSectionTab] = useState<'all' | 'pumps' | 'homes'>(
    initialSectionTab,
  );
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjectId ?? state.engineerProjects[0]?.id ?? null,
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(
    initialDeviceId ?? null,
  );
  const [heroPumpId, setHeroPumpId] = useState<string>(
    state.devices.find((d) => d.typeId === 'pump_vfd')?.id ?? '',
  );
  const [heroHomeId, setHeroHomeId] = useState<string>(
    state.devices.find((d) => d.typeId !== 'pump_vfd')?.id ?? '',
  );

  // Confirm Dialog state
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    tone: 'blue' | 'red' | 'green';
    action: () => void;
  }>({ open: false, title: '', description: '', tone: 'blue', action: () => {} });

  // Unified Pump Parameters Controls
  const [targetFreq, setTargetFreq] = useState('45');
  const [targetPressure, setTargetPressure] = useState('4.5');
  const [accelTime, setAccelTime] = useState('10');
  const [decelTime, setDecelTime] = useState('10');
  const [motorAmpsInput, setMotorAmpsInput] = useState('');

  // Project create/edit form
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [projName, setProjName] = useState('');
  const [projLocation, setProjLocation] = useState('');
  const [projPhone, setProjPhone] = useState('');
  const [projDate, setProjDate] = useState(todayIsoDate());
  const [projNotes, setProjNotes] = useState('');
  const [projError, setProjError] = useState('');

  // Add Device inside Project form
  const [devSiteName, setDevSiteName] = useState('');
  const [devTypeId, setDevTypeId] = useState('pump_vfd');
  const [devBrandId, setDevBrandId] = useState(
    state.brandProfiles.find((b) => b.typeId === 'pump_vfd')?.id ?? '',
  );
  const [devCapacity, setDevCapacity] = useState('');
  const [devGateway, setDevGateway] = useState('');
  const [devSlaveId, setDevSlaveId] = useState('1');
  const [devCommCard, setDevCommCard] = useState<CommCardInfo>({
    status: 'none',
    cardName: '',
    installed: false,
  });
  const [devError, setDevError] = useState('');

  const runningCount = state.devices.filter((d) => d.runState === 'running').length;
  const stoppedCount = state.devices.filter(
    (d) => d.runState === 'stopped' || d.runState === 'offline',
  ).length;
  const faultDevices = state.devices.filter((d) => d.runState === 'fault');

  const pumpDevices = state.devices.filter((d) => d.typeId === 'pump_vfd');
  const homeDevices = state.devices.filter((d) => d.typeId !== 'pump_vfd');

  const heroPump =
    pumpDevices.find((d) => d.id === heroPumpId) ?? pumpDevices[0] ?? null;
  const heroHome =
    homeDevices.find((d) => d.id === heroHomeId) ?? homeDevices[0] ?? null;

  const totalSolarKw = (
    homeDevices.reduce((sum, d) => sum + (d.hybridReadings.pvGenerationW ?? 0), 0) / 1000
  ).toFixed(1);

  const q = search.trim().toLowerCase();
  const filteredProjects = state.engineerProjects.filter((p) => {
    const matchText =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      state.devices.some(
        (d) => d.projectId === p.id && d.siteName.toLowerCase().includes(q),
      );
    if (!matchText) return false;
    if (sectionTab === 'pumps') {
      return state.devices.some((d) => d.projectId === p.id && d.typeId === 'pump_vfd');
    }
    if (sectionTab === 'homes') {
      return state.devices.some((d) => d.projectId === p.id && d.typeId !== 'pump_vfd');
    }
    return true;
  });

  const activeProject =
    state.engineerProjects.find((p) => p.id === selectedProjectId) ?? null;
  const activeDevice =
    state.devices.find((d) => d.id === selectedDeviceId) ?? null;

  const askConfirm = (
    title: string,
    description: string,
    tone: 'blue' | 'red' | 'green',
    action: () => void,
  ) => {
    setConfirmModal({ open: true, title, description, tone, action });
  };

  const handleSaveProjectForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim() || !projLocation.trim()) {
      setProjError('اسم العميل أو المشروع والموقع مطلوبان.');
      return;
    }
    const existing = editingProjId
      ? state.engineerProjects.find((p) => p.id === editingProjId)
      : null;
    const saved: EngineerProject = {
      id: editingProjId ?? uid('proj'),
      name: projName.trim(),
      location: projLocation.trim(),
      technicalPhone: projPhone.trim(),
      installDate: projDate || todayIsoDate(),
      installNotes: projNotes.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    onSaveProject(saved);
    setSelectedProjectId(saved.id);
    setEditingProjId(null);
    setProjName('');
    setProjLocation('');
    setProjPhone('');
    setProjNotes('');
    setProjError('');
    setView('project_detail');
  };

  const handleAddDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    if (!devSiteName.trim()) {
      setDevError('أدخل اسم الموقع داخل المشروع.');
      return;
    }
    if (devCommCard.status === 'separate' && !devCommCard.cardName.trim()) {
      setDevError('أدخل اسم كرت الاتصال المنفصل أولاً.');
      return;
    }
    const trimmedGw = devGateway.trim();
    const parsedSlave = devSlaveId.trim() ? Number(devSlaveId.trim()) : undefined;
    if (
      parsedSlave !== undefined &&
      (!Number.isInteger(parsedSlave) || parsedSlave < 1 || parsedSlave > 32)
    ) {
      setDevError('عنوان Modbus Slave ID يجب أن يكون رقماً صحيحاً بين 1 و 32.');
      return;
    }
    if (
      trimmedGw &&
      parsedSlave !== undefined &&
      state.devices.some(
        (d) => d.gatewayId.trim() === trimmedGw && d.slaveId === parsedSlave,
      )
    ) {
      setDevError(`العنوان slave_id=${parsedSlave} مستخدم بالفعل على البوابة (${trimmedGw}).`);
      return;
    }
    const device: DeviceRecord = {
      id: uid('dev'),
      projectId: activeProject.id,
      siteName: devSiteName.trim(),
      typeId: devTypeId,
      brandProfileId: devBrandId,
      capacityLabel: devCapacity.trim(),
      gatewayId: trimmedGw,
      ...(parsedSlave !== undefined ? { slaveId: parsedSlave } : {}),
      connected: false,
      gatewayOnline: false,
      runState: 'offline',
      lastReadingAt: null,
      commCard: { ...devCommCard },
      ...createEmptyDeviceReadings(),
    };
    onSaveDevice(device);
    setDevSiteName('');
    setDevCapacity('');
    setDevGateway('');
    setDevSlaveId('1');
    setDevError('');
  };

  const getDeviceBrand = (brandId: string) =>
    state.brandProfiles.find((b) => b.id === brandId);
  const getTypeObj = (typeId: string) =>
    state.inverterTypes.find((t) => t.id === typeId) ?? state.inverterTypes[0];

  return (
    <div className="engineer-night-canvas min-h-screen px-4 py-5 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-6xl space-y-5 pb-12">
        {/* Top Bar — Nighttime Glass Header (ZERO person icons!) */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {view !== 'dashboard' ? (
              <button
                type="button"
                onClick={() => {
                  if (initialView !== 'dashboard' && onBackToEngineerHome && view === initialView) {
                    onBackToEngineerHome();
                  } else {
                    setView(view === 'device_detail' && activeProject ? 'project_detail' : 'dashboard');
                  }
                }}
                className="m3-expressive-btn liquid-glass inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 text-sm font-bold text-white"
              >
                <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                <span>رجوع</span>
              </button>
            ) : onBackToEngineerHome ? (
              <button
                type="button"
                onClick={onBackToEngineerHome}
                className="m3-expressive-btn liquid-glass inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 text-sm font-bold text-white"
              >
                <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                <span>الرئيسية</span>
              </button>
            ) : onBackToSultanHome ? (
              <button
                type="button"
                onClick={onBackToSultanHome}
                className="m3-expressive-btn liquid-glass inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 text-sm font-bold text-white"
              >
                <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                <span>الرئيسية</span>
              </button>
            ) : null}

            <SectorLogo size={46} />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold text-white sm:text-2xl">
                {BRAND_INFO.projectName}
              </h1>
              <p className="truncate text-xs font-semibold text-sky-200">
                مراقبة المهندس · {role === 'sultan' ? 'عرض إشرافي (سلطان)' : state.activeEngineerName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {role === 'sultan' && onOpenCodeModal && (
              <button
                type="button"
                onClick={onOpenCodeModal}
                className="m3-expressive-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#EAB308] px-3.5 text-xs font-extrabold text-[#071633] hover:bg-[#FACC15] whitespace-nowrap"
              >
                <KeyRound className="h-4 w-4" />
                <span>توليد كود المهندس</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onOpenNotifications) {
                  onOpenNotifications();
                } else {
                  setAlertsOpen((v) => !v);
                }
              }}
              className="m3-expressive-btn liquid-glass relative inline-flex h-11 w-11 items-center justify-center rounded-2xl text-white"
              aria-label="تنبيه الأعطال"
            >
              <Bell className="h-5 w-5" />
              {(unreadNotificationsCount ?? faultDevices.length) > 0 && (
                <span className="absolute -left-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#EF4444] px-1 font-mono text-[10px] font-bold text-white">
                  {unreadNotificationsCount ?? faultDevices.length}
                </span>
              )}
            </button>

            {onLogout && role === 'engineer' && (
              <button
                type="button"
                onClick={onLogout}
                className="m3-expressive-btn liquid-glass min-h-[42px] rounded-2xl px-3.5 text-xs font-bold text-sky-100"
              >
                خروج
              </button>
            )}
          </div>
        </header>

        {/* Faults Alert Drawer */}
        {alertsOpen && (
          <div className="liquid-glass-fault page-expand-in rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-red-100">
                <AlertTriangle className="h-5 w-5 text-[#FCA5A5]" />
                <span>تنبيهات الأعطال النشطة ({faultDevices.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setAlertsOpen(false)}
                className="text-xs font-bold text-red-200 underline"
              >
                إغلاق
              </button>
            </div>
            {faultDevices.length === 0 ? (
              <p className="mt-2 text-xs text-red-100">لا توجد أعطال نشطة حالياً.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {faultDevices.map((fd) => (
                  <button
                    key={fd.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeviceId(fd.id);
                      setAlertsOpen(false);
                      setView('device_detail');
                    }}
                    className="flex w-full items-center justify-between rounded-xl bg-black/25 px-3 py-2.5 text-right text-xs text-white hover:bg-black/40"
                  >
                    <span className="font-bold">
                      {fd.siteName} · {fd.pumpReadings.faultCode || 'عطل'}
                    </span>
                    <span className="text-[#FCA5A5]">فحص الجهاز ←</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* MAIN NIGHTTIME BENTO DASHBOARD                                    */}
        {/* ================================================================= */}
        {view === 'dashboard' && (
          <div className="page-expand-in space-y-5">
            {/* Search Bar */}
            <div className="relative">
              <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sky-300" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث بالموقع أو العميل أو المشروع..."
                className="liquid-glass min-h-[52px] w-full rounded-2xl pr-12 pl-4 text-sm font-semibold text-white placeholder:text-sky-200/70 outline-none focus:border-[#38BDF8]"
              />
            </div>

            {/* 4 Top Bento KPI Glass Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="liquid-glass m3-bento-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-100">مواقع شغالة</span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-[#4ADE80]">
                    <Activity className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-2 font-mono text-4xl font-extrabold text-[#38BDF8] tabular-nums">
                  {runningCount}
                </div>
              </div>

              <div className="liquid-glass m3-bento-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-100">مواقع واقفة</span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-[#FACC15]">
                    <PauseCircle className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-2 font-mono text-4xl font-extrabold text-[#FACC15] tabular-nums">
                  {stoppedCount}
                </div>
              </div>

              <div className="liquid-glass-fault m3-bento-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-100">أعطال اليوم</span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/25 text-[#FCA5A5]">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-2 font-mono text-4xl font-extrabold text-[#F87171] tabular-nums">
                  {faultDevices.length}
                </div>
              </div>

              <div className="liquid-glass m3-bento-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-100">وسيط MQTT</span>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      iiotBroker?.brokerConnected
                        ? 'bg-emerald-500/20 text-[#4ADE80]'
                        : 'bg-amber-500/20 text-[#FACC15]'
                    }`}
                  >
                    {iiotBroker?.brokerConnected ? (
                      <Wifi className="h-5 w-5" />
                    ) : (
                      <WifiOff className="h-5 w-5" />
                    )}
                  </div>
                </div>
                <div className="mt-2 text-base font-extrabold text-white">
                  {iiotBroker?.brokerConnected
                    ? 'متصل مباشر'
                    : iiotBroker?.brokerConfigured
                      ? 'وسيط غير متصل'
                      : 'غير مهيأ'}
                </div>
                <div className="mt-0.5 text-[11px] text-sky-200">
                  {iiotBroker?.brokerConnected
                    ? 'بث WebSocket فوري'
                    : 'انقطاع النت لا يوقف الجهاز'}
                </div>
              </div>
            </div>

            {/* Sultan gets SUMMARY ONLY — Engineer gets full Hero Live Pump/Home Glass Controls */}
            {role === 'sultan' ? (
              <div className="liquid-glass rounded-3xl p-5">
                <h2 className="text-lg font-extrabold text-white">
                  ملخص المواقع (عرض المدير التجاري فقط)
                </h2>
                <p className="mt-1 text-xs text-sky-200">
                  لا تظهر الباراميترز أو أوامر التشغيل لسلطان القطاع في شاشته اليومية.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {state.devices.map((site) => (
                    <div
                      key={site.id}
                      className="flex items-center justify-between rounded-2xl border border-sky-200/20 bg-white/[0.04] px-4 py-3 text-sm"
                    >
                      <span className="font-bold text-white">{site.siteName}</span>
                      <span
                        className={`text-xs font-extrabold ${
                          site.runState === 'running'
                            ? 'text-[#4ADE80]'
                            : site.runState === 'fault'
                              ? 'text-[#F87171]'
                              : 'text-[#FACC15]'
                        }`}
                      >
                        {site.runState === 'running'
                          ? 'شغال'
                          : site.runState === 'fault'
                            ? 'عطل'
                            : 'واقف'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Engineer Quick Tool Strip (NO bottom nav!) */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProjId(null);
                      setProjName('');
                      setProjLocation('');
                      setProjPhone('');
                      setProjNotes('');
                      setView('add_project');
                    }}
                    className="m3-expressive-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#EAB308] px-4 text-xs font-extrabold text-[#071633] hover:bg-[#FACC15]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>ملف مشروع جديد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('types_brands')}
                    className="m3-expressive-btn liquid-glass inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-4 text-xs font-bold text-white"
                  >
                    <Cpu className="h-4 w-4 text-[#FACC15]" />
                    <span>الماركات وكرت الاتصال</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('excel_upload')}
                    className="m3-expressive-btn liquid-glass inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-4 text-xs font-bold text-white"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-[#38BDF8]" />
                    <span>رفع كشف إكسل الباراميترز</span>
                  </button>
                </div>

                {/* HERO WIDE GLASS CARD: Pump / Submersible VFD */}
                {heroPump && (
                  <section className="liquid-glass rounded-[28px] p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-[#38BDF8]">
                          <Gauge className="h-6 w-6" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl font-extrabold text-white">مضخة غطاس</h2>
                            <span
                              className={`text-xs font-extrabold ${
                                heroPump.runState === 'running'
                                  ? 'text-[#4ADE80]'
                                  : heroPump.runState === 'fault'
                                    ? 'text-[#F87171]'
                                    : 'text-[#FACC15]'
                              }`}
                            >
                              ·{' '}
                              {heroPump.runState === 'running'
                                ? 'شغال'
                                : heroPump.runState === 'fault'
                                  ? 'عطل'
                                  : 'واقف'}
                            </span>
                          </div>
                          <p className="text-xs text-sky-200">
                            {heroPump.siteName} · {heroPump.capacityLabel} · بوابة {heroPump.gatewayId}
                          </p>
                        </div>
                      </div>

                      {pumpDevices.length > 1 && (
                        <select
                          value={heroPump.id}
                          onChange={(e) => setHeroPumpId(e.target.value)}
                          className="min-h-[40px] rounded-xl border border-sky-300/30 bg-[#071838] px-3 text-xs font-bold text-white outline-none"
                        >
                          {pumpDevices.map((pd) => (
                            <option key={pd.id} value={pd.id}>
                              {pd.siteName}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Separate Card / WEG Alert */}
                    {heroPump.commCard.status === 'separate' && !heroPump.commCard.installed && (
                      <div className="liquid-glass-fault mt-4 flex items-start gap-2 rounded-2xl p-3 text-xs font-bold text-red-100">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                        <span>
                          {getDeviceBrand(heroPump.brandProfileId)?.isWegProfile
                            ? WEG_FIXED_ALERT
                            : SEPARATE_CARD_ALERT}
                        </span>
                      </div>
                    )}

                    {/* 4 Large Pump Readouts */}
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-2xl border border-sky-200/20 bg-black/25 p-3.5 text-center">
                        <div className="text-xs font-semibold text-sky-200">التردد الحالي</div>
                        <div className="mt-1 font-mono text-3xl font-extrabold text-[#38BDF8] tabular-nums">
                          {heroPump.pumpReadings.currentFrequencyHz ?? '—'}
                          <span className="mr-1 text-sm font-bold text-sky-300">Hz</span>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-sky-200/20 bg-black/25 p-3.5 text-center">
                        <div className="text-xs font-semibold text-sky-200">التيار</div>
                        <div className="mt-1 font-mono text-3xl font-extrabold text-[#FACC15] tabular-nums">
                          {heroPump.pumpReadings.currentAmp ?? '—'}
                          <span className="mr-1 text-sm font-bold text-amber-300">A</span>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-sky-200/20 bg-black/25 p-3.5 text-center">
                        <div className="text-xs font-semibold text-sky-200">الجهد</div>
                        <div className="mt-1 font-mono text-3xl font-extrabold text-white tabular-nums">
                          {heroPump.pumpReadings.voltageV ?? '—'}
                          <span className="mr-1 text-sm font-bold text-sky-200">V</span>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-sky-200/20 bg-black/25 p-3.5 text-center">
                        <div className="text-xs font-semibold text-sky-200">الضغط</div>
                        <div className="mt-1 font-mono text-3xl font-extrabold text-white tabular-nums">
                          {heroPump.pumpReadings.pressureBar ?? '—'}
                          <span className="mr-1 text-sm font-bold text-sky-200">bar</span>
                        </div>
                      </div>
                    </div>

                    {/* 3 Big Expressive Control Buttons — Every command asks "هل أنت متأكد؟" */}
                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm(
                            'تشغيل المضخة',
                            `سيتم إرسال أمر تشغيل إلى (${heroPump.siteName}). ملاحظة: التفعيل الحقيقي يتم بعد رفع كشف الإكسل المعتمد للماركة.`,
                            'green',
                            () => onExecuteCommand(heroPump.id, 'تشغيل'),
                          )
                        }
                        className="m3-expressive-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#22C55E] to-[#15803D] text-sm font-extrabold text-white shadow-lg"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>تشغيل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          askConfirm(
                            'إيقاف المضخة',
                            `سيتم إرسال أمر إيقاف إلى (${heroPump.siteName}).`,
                            'red',
                            () => onExecuteCommand(heroPump.id, 'إيقاف'),
                          )
                        }
                        className="m3-expressive-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#EF4444] to-[#B91C1C] text-sm font-extrabold text-white shadow-lg"
                      >
                        <Square className="h-4 w-4 fill-current" />
                        <span>إيقاف</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          askConfirm(
                            'إعادة تشغيل بعد العطل',
                            `سيتم مسح العطل وإعادة تشغيل (${heroPump.siteName}).`,
                            'blue',
                            () => onExecuteCommand(heroPump.id, 'إعادة تشغيل بعد العطل'),
                          )
                        }
                        className="m3-expressive-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#2563EB] to-[#0D47A1] text-xs font-extrabold text-white shadow-lg sm:text-sm"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>إعادة تشغيل</span>
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200">
                      <span>
                        كود العطل:{' '}
                        <strong
                          className={
                            heroPump.pumpReadings.faultCode ? 'text-[#F87171]' : 'text-[#4ADE80]'
                          }
                        >
                          {heroPump.pumpReadings.faultCode || 'لا يوجد'}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDeviceId(heroPump.id);
                          setView('device_detail');
                        }}
                        className="font-bold text-[#FACC15] underline underline-offset-4"
                      >
                        الباراميترات الموحدة وتفاصيل الجهاز ←
                      </button>
                    </div>
                  </section>
                )}

                {/* MID SPLIT BENTO: Hybrid & Lithium House Card + Today's Energy */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {heroHome && (
                    <section className="liquid-glass rounded-[28px] p-5 lg:col-span-8">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 text-[#FACC15]">
                            <BatteryCharging className="h-6 w-6" />
                          </div>
                          <div>
                            <h2 className="text-lg font-extrabold text-white">
                              بيت هايبرد وليثيوم
                            </h2>
                            <p className="text-xs text-sky-200">
                              {heroHome.siteName} · {heroHome.capacityLabel}
                            </p>
                          </div>
                        </div>
                        {homeDevices.length > 1 && (
                          <select
                            value={heroHome.id}
                            onChange={(e) => setHeroHomeId(e.target.value)}
                            className="min-h-[38px] rounded-xl border border-sky-300/30 bg-[#071838] px-3 text-xs font-bold text-white outline-none"
                          >
                            {homeDevices.map((hd) => (
                              <option key={hd.id} value={hd.id}>
                                {hd.siteName}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
                        <BatterySocRing percent={heroHome.hybridReadings.batterySocPercent ?? 0} />

                        <div className="grid w-full flex-1 grid-cols-1 gap-3">
                          <div className="flex items-center justify-between rounded-2xl border border-amber-300/20 bg-black/25 px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <Sun className="h-5 w-5 text-[#FACC15]" />
                              <div>
                                <div className="text-xs text-sky-200">توليد الألواح</div>
                                <div className="font-mono text-xl font-extrabold text-[#FACC15] tabular-nums">
                                  {((heroHome.hybridReadings.pvGenerationW ?? 0) / 1000).toFixed(1)}{' '}
                                  kW
                                </div>
                              </div>
                            </div>
                            <MiniSparkline
                              color="#FACC15"
                              points="0,28 20,24 38,16 58,20 78,10 100,12 120,6"
                            />
                          </div>

                          <div className="flex items-center justify-between rounded-2xl border border-sky-300/20 bg-black/25 px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <Zap className="h-5 w-5 text-[#38BDF8]" />
                              <div>
                                <div className="text-xs text-sky-200">استهلاك البيت</div>
                                <div className="font-mono text-xl font-extrabold text-[#38BDF8] tabular-nums">
                                  {((heroHome.hybridReadings.houseLoadW ?? 0) / 1000).toFixed(1)}{' '}
                                  kW
                                </div>
                              </div>
                            </div>
                            <MiniSparkline
                              color="#38BDF8"
                              points="0,22 20,18 42,24 66,14 90,18 120,12"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-sky-200/15 pt-3 text-xs text-sky-200">
                        <span className="font-mono tabular-nums">
                          جهد البطارية: <strong className="text-white">{heroHome.hybridReadings.batteryVoltageV ?? '—'} V</strong>
                        </span>
                        <span>
                          كود العطل:{' '}
                          <strong className={heroHome.hybridReadings.faultCode ? 'text-[#F87171]' : 'text-[#4ADE80]'}>
                            {heroHome.hybridReadings.faultCode || 'لا يوجد'}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeviceId(heroHome.id);
                            setView('device_detail');
                          }}
                          className="font-bold text-[#FACC15] underline"
                        >
                          تفاصيل الجهاز ←
                        </button>
                      </div>
                    </section>
                  )}

                  <section className="liquid-glass flex flex-col justify-between rounded-[28px] p-5 lg:col-span-4">
                    <div>
                      <div className="text-sm font-extrabold text-sky-100">
                        توليد المنظومات الآن
                      </div>
                      <div className="mt-2 font-mono text-4xl font-extrabold text-[#38BDF8] tabular-nums">
                        {totalSolarKw}{' '}
                        <span className="text-base font-bold text-sky-200">kW</span>
                      </div>
                      <p className="mt-1 text-xs text-sky-200">
                        بيانات معاينة تجريبية · لا توجد أرقام Modbus مخترعة أو روابط مصانع
                      </p>
                    </div>
                    <div className="mt-5 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-3 text-xs font-bold text-[#FEF08A]">
                      إعدادات الماركات الفارغة (Bedford, Veichi SI23, Frecon, INVT, SAJ, Jntech, WEG, Generic) لا تعمل إلا بعد رفع كشف الإكسل المعتمد.
                    </div>
                  </section>
                </div>
              </>
            )}

            {/* PROJECTS LIST — Independent Engineer Client/Project Archive */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderArchive className="h-5 w-5 text-[#FACC15]" />
                  <h2 className="text-lg font-extrabold text-white">
                    قائمة المشاريع ({filteredProjects.length})
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'pumps', label: 'المضخات' },
                      { id: 'homes', label: 'البيوت' },
                    ] as const
                  ).map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setSectionTab(seg.id)}
                      className={`min-h-[34px] rounded-xl px-3 text-xs font-bold ${
                        sectionTab === seg.id
                          ? 'bg-[#38BDF8] text-[#071633]'
                          : 'liquid-glass text-sky-100'
                      }`}
                    >
                      {seg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredProjects.map((proj) => {
                  const projDevices = state.devices.filter((d) => d.projectId === proj.id);
                  const hasFault = projDevices.some((d) => d.runState === 'fault');
                  const anyOnline = projDevices.some((d) => d.connected);
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => {
                        if (role === 'sultan') return;
                        setSelectedProjectId(proj.id);
                        setView('project_detail');
                      }}
                      className={`m3-bento-card flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-right ${
                        hasFault ? 'liquid-glass-fault' : 'liquid-glass'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-[#FACC15]">
                          <Wrench className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-base font-extrabold text-white">
                            {proj.name}
                          </div>
                          <div className="truncate text-xs text-sky-200">
                            {proj.location} · {projDevices.length} أجهزة
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-xl px-3 py-1 text-xs font-extrabold ${
                            hasFault
                              ? 'bg-red-500/30 text-red-100'
                              : anyOnline
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-amber-500/25 text-amber-200'
                          }`}
                        >
                          {hasFault ? 'عطل' : anyOnline ? 'متصل' : 'متوقف'}
                        </span>
                        {role === 'engineer' && (
                          <ChevronLeft className="h-4 w-4 text-sky-200" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ================================================================= */}
        {/* PROJECT DETAIL FILE (DEVICES + FAULT LOG + ADD DEVICE)            */}
        {/* ================================================================= */}
        {view === 'project_detail' && activeProject && (
          <div className="page-expand-in space-y-5">
            <div className="liquid-glass rounded-3xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-white">{activeProject.name}</h2>
                  <p className="mt-1 text-sm text-sky-200">
                    {activeProject.location} · جوال فني: {activeProject.technicalPhone || '—'} · التركيب: {activeProject.installDate}
                  </p>
                  {activeProject.installNotes && (
                    <p className="mt-2 text-xs text-sky-100">{activeProject.installNotes}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProjId(activeProject.id);
                    setProjName(activeProject.name);
                    setProjLocation(activeProject.location);
                    setProjPhone(activeProject.technicalPhone);
                    setProjDate(activeProject.installDate);
                    setProjNotes(activeProject.installNotes);
                    setView('add_project');
                  }}
                  className="liquid-glass inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[#FACC15]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>تعديل ملف المشروع</span>
                </button>
              </div>

              <h3 className="mt-5 text-base font-extrabold text-[#FACC15]">أجهزة المشروع</h3>
              <div className="mt-3 space-y-2.5">
                {state.devices
                  .filter((d) => d.projectId === activeProject.id)
                  .map((d) => {
                    const b = getDeviceBrand(d.brandProfileId);
                    const t = getTypeObj(d.typeId);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDeviceId(d.id);
                          setView('device_detail');
                        }}
                        className="m3-bento-card flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200/20 bg-black/25 p-4 text-right"
                      >
                        <div>
                          <div className="font-extrabold text-white">{d.siteName}</div>
                          <div className="text-xs text-sky-200">
                            {t.shortLabel} · {b ? `${b.brand} (${b.model})` : 'ماركة غير محددة'} · بوابة: {d.gatewayId || '—'} · Slave: {d.slaveId ?? '—'}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-extrabold ${
                            d.runState === 'running'
                              ? 'text-[#4ADE80]'
                              : d.runState === 'fault'
                                ? 'text-[#F87171]'
                                : 'text-[#FACC15]'
                          }`}
                        >
                          {d.runState === 'running'
                            ? 'شغال ←'
                            : d.runState === 'fault'
                              ? 'عطل ←'
                              : 'واقف ←'}
                        </span>
                      </button>
                    );
                  })}
              </div>

              {/* Fault Log Inside Project */}
              <h3 className="mt-6 text-base font-extrabold text-[#FCA5A5]">
                سجل الأعطال والقراءات وقت العطل
              </h3>
              {state.faultLogs.filter((f) => f.projectId === activeProject.id).length === 0 ? (
                <p className="mt-2 text-xs text-sky-200">لا توجد أعطال مسجلة لهذا المشروع.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {state.faultLogs
                    .filter((f) => f.projectId === activeProject.id)
                    .map((f) => (
                      <div
                        key={f.id}
                        className="liquid-glass-fault rounded-xl p-3 text-xs text-red-100"
                      >
                        <div className="font-bold">
                          {f.brandModel} · كود: {f.faultCode} · {formatDateTime(f.timestamp)}
                        </div>
                        <div className="mt-0.5 text-red-200">{f.readingsSnapshot}</div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Add Device Form INSIDE Project (uses clean white sub-card for CommCardFields clarity) */}
            <form
              onSubmit={handleAddDevice}
              className="quiet-card space-y-4 rounded-3xl p-5 text-slate-900"
            >
              <h3 className="text-lg font-extrabold text-[#0D47A1]">
                إضافة جهاز جديد داخل مشروع: {activeProject.name}
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={devSiteName}
                  onChange={(e) => setDevSiteName(e.target.value)}
                  placeholder="اسم الموقع داخل المشروع *"
                  className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
                />
                <select
                  value={devTypeId}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDevTypeId(next);
                    const match = state.brandProfiles.find((b) => b.typeId === next);
                    setDevBrandId(match?.id ?? '');
                    if (match) setDevCommCard({ ...match.commCard });
                  }}
                  className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
                >
                  {state.inverterTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  value={devBrandId}
                  onChange={(e) => {
                    setDevBrandId(e.target.value);
                    const b = state.brandProfiles.find((x) => x.id === e.target.value);
                    if (b) setDevCommCard({ ...b.commCard });
                  }}
                  className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
                >
                  <option value="">اختر الماركة والموديل من القائمة</option>
                  {state.brandProfiles
                    .filter((b) => b.typeId === devTypeId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.brand} — {b.model}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={devCapacity}
                  onChange={(e) => setDevCapacity(e.target.value)}
                  placeholder="قدرة الغطاس أو المنظومة (مثال: 15 kW)"
                  className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
                />
                <input
                  type="text"
                  value={devGateway}
                  onChange={(e) => setDevGateway(e.target.value)}
                  dir="ltr"
                  placeholder="Gateway ID (GW-4G-XXX)"
                  className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={32}
                  step={1}
                  value={devSlaveId}
                  onChange={(e) => setDevSlaveId(e.target.value)}
                  dir="ltr"
                  placeholder="Modbus Slave ID (1 - 32)"
                  className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
                />
              </div>

              <CommCardFields
                value={devCommCard}
                onChange={setDevCommCard}
                isWeg={getDeviceBrand(devBrandId)?.isWegProfile}
              />

              {devError && <p className="text-sm font-bold text-[#B91C1C]">{devError}</p>}
              <button
                type="submit"
                className="m3-expressive-btn inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0D47A1] px-6 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة الجهاز داخل المشروع</span>
              </button>
            </form>
          </div>
        )}

        {/* ================================================================= */}
        {/* SINGLE DEVICE UNIFIED LIQUID GLASS SCREEN                         */}
        {/* ================================================================= */}
        {view === 'device_detail' && activeDevice && (
          <div className="page-expand-in space-y-5">
            <div className="liquid-glass rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-white">{activeDevice.siteName}</h2>
                  <p className="mt-1 text-xs text-sky-200">
                    {getTypeObj(activeDevice.typeId).label} · {activeDevice.capacityLabel} · بوابة{' '}
                    <span className="font-mono" dir="ltr">{activeDevice.gatewayId || '—'}</span> · Slave ID:{' '}
                    <span className="font-mono">{activeDevice.slaveId ?? '—'}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  {activeDevice.gatewayOnline ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-2.5 py-1 text-[#4ADE80]">
                      <Wifi className="h-4 w-4" /> البوابة Online (MQTT LWT)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400/15 px-2.5 py-1 text-[#FACC15]">
                      <WifiOff className="h-4 w-4" /> البوابة Offline (يعمل محلياً)
                    </span>
                  )}
                  {onPushGatewayConfig && activeDevice.gatewayId && (
                    <button
                      type="button"
                      onClick={() => onPushGatewayConfig(activeDevice.gatewayId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-sky-300/30 bg-white/10 px-2.5 py-1 text-sky-100 hover:bg-white/20"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>إرسال التهيئة (config)</span>
                    </button>
                  )}
                </div>
              </div>

              {(activeDevice.lastAck || lastCmdFeedback) && (
                <div
                  className={`mt-3 flex items-start gap-2 rounded-2xl border p-3 text-xs font-bold ${
                    activeDevice.lastAck?.ok
                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                      : 'border-amber-300/35 bg-amber-400/10 text-amber-100'
                  }`}
                >
                  {activeDevice.lastAck?.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                  )}
                  <span>
                    {lastCmdFeedback || activeDevice.lastAck?.message}
                  </span>
                </div>
              )}

              {activeDevice.commCard.status === 'separate' &&
                !activeDevice.commCard.installed && (
                  <div className="liquid-glass-fault mt-4 flex items-start gap-2 rounded-2xl p-3 text-xs font-bold text-red-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {getDeviceBrand(activeDevice.brandProfileId)?.isWegProfile
                        ? WEG_FIXED_ALERT
                        : SEPARATE_CARD_ALERT}
                    </span>
                  </div>
                )}

              {activeDevice.typeId === 'pump_vfd' ? (
                <div className="mt-5 space-y-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="text-xs text-sky-200">التردد الحالي</div>
                      <div className="mt-1 font-mono text-3xl font-extrabold text-[#38BDF8] tabular-nums">
                        {activeDevice.pumpReadings.currentFrequencyHz ?? '—'} Hz
                      </div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="text-xs text-sky-200">التيار</div>
                      <div className="mt-1 font-mono text-3xl font-extrabold text-[#FACC15] tabular-nums">
                        {activeDevice.pumpReadings.currentAmp ?? '—'} A
                      </div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="text-xs text-sky-200">الجهد</div>
                      <div className="mt-1 font-mono text-3xl font-extrabold text-white tabular-nums">
                        {activeDevice.pumpReadings.voltageV ?? '—'} V
                      </div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="text-xs text-sky-200">الضغط</div>
                      <div className="mt-1 font-mono text-3xl font-extrabold text-white tabular-nums">
                        {activeDevice.pumpReadings.pressureBar ?? '—'} bar
                      </div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="text-xs text-sky-200">حالة التشغيل</div>
                      <div className="mt-1 text-2xl font-extrabold text-[#4ADE80]">
                        {activeDevice.runState === 'running'
                          ? 'شغال'
                          : activeDevice.runState === 'fault'
                            ? 'عطل'
                            : 'واقف'}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="text-xs text-sky-200">كود العطل</div>
                      <div
                        className={`mt-1 font-mono text-2xl font-extrabold ${
                          activeDevice.pumpReadings.faultCode
                            ? 'text-[#F87171]'
                            : 'text-[#4ADE80]'
                        }`}
                      >
                        {activeDevice.pumpReadings.faultCode || 'لا يوجد'}
                      </div>
                    </div>
                  </div>

                  {/* Unified Control Buttons */}
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm('تشغيل', `هل تريد تشغيل ${activeDevice.siteName}؟`, 'green', () =>
                          onExecuteCommand(activeDevice.id, 'تشغيل'),
                        )
                      }
                      className="m3-expressive-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#22C55E] to-[#15803D] text-sm font-extrabold text-white"
                    >
                      <Play className="h-4 w-4 fill-current" /> تشغيل
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm('إيقاف', `هل تريد إيقاف ${activeDevice.siteName}؟`, 'red', () =>
                          onExecuteCommand(activeDevice.id, 'إيقاف'),
                        )
                      }
                      className="m3-expressive-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#EF4444] to-[#B91C1C] text-sm font-extrabold text-white"
                    >
                      <Square className="h-4 w-4 fill-current" /> إيقاف
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm(
                          'إعادة تشغيل بعد العطل',
                          `هل تريد إعادة تشغيل ${activeDevice.siteName} بعد العطل؟`,
                          'blue',
                          () => onExecuteCommand(activeDevice.id, 'إعادة تشغيل بعد العطل'),
                        )
                      }
                      className="m3-expressive-btn flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#2563EB] to-[#0D47A1] text-xs font-extrabold text-white sm:text-sm"
                    >
                      <RotateCcw className="h-4 w-4" /> إعادة تشغيل
                    </button>
                  </div>

                  {/* Unified Limited Parameters — DROPDOWNS ONLY, NO FREE-TEXT NUMBERS, NO FACTORY RESET */}
                  <div className="grid grid-cols-1 gap-3 border-t border-sky-200/15 pt-4 sm:grid-cols-2">
                    <div className="rounded-2xl bg-black/25 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-[#FACC15]">
                          التردد المطلوب
                        </label>
                        <span className="font-mono text-sm font-extrabold text-[#38BDF8]" dir="ltr">
                          {targetFreq} Hz
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={50}
                        step={0.5}
                        value={Number(targetFreq) || 45}
                        onChange={(e) => setTargetFreq(e.target.value)}
                        className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-sky-900 accent-[#EAB308]"
                      />
                      <div className="mt-1 flex justify-between font-mono text-[10px] text-sky-300" dir="ltr">
                        <span>20 Hz</span>
                        <span>35 Hz</span>
                        <span>50 Hz</span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        {UNIFIED_PUMP_TARGET_FREQUENCIES.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setTargetFreq(f)}
                            className={`min-h-[38px] rounded-xl font-mono text-xs font-extrabold ${
                              targetFreq === f
                                ? 'bg-[#EAB308] text-[#071633]'
                                : 'bg-white/10 text-white'
                            }`}
                          >
                            {f} Hz
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm(
                            'ضبط التردد المطلوب',
                            `سيتم إرسال أمر ضبط التردد على ${targetFreq} Hz إلى البوابة (${activeDevice.gatewayId || '—'}) والانفرتر #${activeDevice.slaveId ?? '—'}.`,
                            'blue',
                            () => onExecuteCommand(activeDevice.id, 'التردد المطلوب', `${targetFreq} Hz`),
                          )
                        }
                        className="mt-3 min-h-[40px] w-full rounded-xl bg-[#1565C0] text-xs font-bold text-white"
                      >
                        تطبيق التردد ({targetFreq} Hz)
                      </button>
                    </div>

                    <div className="space-y-3 rounded-2xl bg-black/25 p-4">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[11px] font-bold text-sky-200">الضغط المطلوب</label>
                          <select
                            value={targetPressure}
                            onChange={(e) => setTargetPressure(e.target.value)}
                            className="mt-1 min-h-[38px] w-full rounded-lg bg-[#071838] px-2 font-mono text-xs text-white"
                          >
                            {['3.0', '3.5', '4.0', '4.5', '5.0'].map((v) => (
                              <option key={v} value={v}>
                                {v} bar
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-sky-200">التسارع</label>
                          <select
                            value={accelTime}
                            onChange={(e) => setAccelTime(e.target.value)}
                            className="mt-1 min-h-[38px] w-full rounded-lg bg-[#071838] px-2 font-mono text-xs text-white"
                          >
                            {['5', '10', '15', '20'].map((v) => (
                              <option key={v} value={v}>
                                {v}s
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-sky-200">التباطؤ</label>
                          <select
                            value={decelTime}
                            onChange={(e) => setDecelTime(e.target.value)}
                            className="mt-1 min-h-[38px] w-full rounded-lg bg-[#071838] px-2 font-mono text-xs text-white"
                          >
                            {['5', '10', '15', '20'].map((v) => (
                              <option key={v} value={v}>
                                {v}s
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Locked Motor Protection Current */}
                      <div className="border-t border-sky-200/15 pt-2.5 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-[#FCA5A5]">
                          <Lock className="h-3.5 w-3.5" />
                          <span>تيار المحرك (يضبط مرة واحدة عند التركيب فقط)</span>
                        </div>
                        {activeDevice.pumpReadings.motorProtectionCurrentA !== null ? (
                          <div className="mt-1 font-mono font-extrabold text-white">
                            مقفول: {activeDevice.pumpReadings.motorProtectionCurrentA} A
                          </div>
                        ) : (
                          <div className="mt-2 flex gap-2">
                            <input
                              type="number"
                              value={motorAmpsInput}
                              onChange={(e) => setMotorAmpsInput(e.target.value)}
                              dir="ltr"
                              placeholder="A"
                              className="min-h-[36px] w-24 rounded-lg bg-[#071838] px-2 font-mono text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const v = Number(motorAmpsInput);
                                if (!v || v <= 0) return;
                                askConfirm(
                                  'قفل تيار المحرك',
                                  `سيتم ضبط وقفل تيار المحرك (${v} A) مرة واحدة فقط.`,
                                  'red',
                                  () =>
                                    onSaveDevice({
                                      ...activeDevice,
                                      pumpReadings: {
                                        ...activeDevice.pumpReadings,
                                        motorProtectionCurrentA: v,
                                      },
                                    }),
                                );
                              }}
                              className="rounded-lg bg-[#EAB308] px-3 text-xs font-extrabold text-[#071633]"
                            >
                              حفظ وقفل
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Live Readings from Uploaded Excel Profile (WebSocket MQTT) */}
                  {activeDevice.liveParams && Object.keys(activeDevice.liveParams).length > 0 && (
                    <div className="border-t border-sky-200/15 pt-4">
                      <h3 className="mb-3 text-sm font-extrabold text-[#FACC15]">
                        القراءات الحية الديناميكية (وفق ملف الإكسل المرفوع)
                      </h3>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {Object.entries(activeDevice.liveParams).map(([name, info]) => (
                          <div
                            key={name}
                            className="rounded-2xl border border-sky-200/15 bg-black/25 p-3"
                          >
                            <div className="text-[11px] font-bold text-sky-200">{name}</div>
                            <div className="mt-1 font-mono text-xl font-extrabold text-[#38BDF8] tabular-nums" dir="ltr">
                              {info.value} {info.unit}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-sky-300/75" dir="ltr">
                              {info.registerHex ? `${info.registerHex} · ` : ''}raw: {info.raw}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-black/25 p-4">
                    <div className="text-xs text-sky-200">نسبة شحن البطارية</div>
                    <div className="mt-1 font-mono text-3xl font-extrabold text-[#4ADE80]">
                      {activeDevice.lithiumReadings.socPercent ??
                        activeDevice.hybridReadings.batterySocPercent ??
                        '—'}
                      %
                    </div>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-4">
                    <div className="text-xs text-sky-200">جهد البطارية</div>
                    <div className="mt-1 font-mono text-3xl font-extrabold text-white">
                      {activeDevice.lithiumReadings.voltageV ??
                        activeDevice.hybridReadings.batteryVoltageV ??
                        '—'}{' '}
                      V
                    </div>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-4">
                    <div className="text-xs text-sky-200">توليد الألواح</div>
                    <div className="mt-1 font-mono text-3xl font-extrabold text-[#FACC15]">
                      {((activeDevice.hybridReadings.pvGenerationW ?? 0) / 1000).toFixed(1)} kW
                    </div>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-4">
                    <div className="text-xs text-sky-200">استهلاك البيت</div>
                    <div className="mt-1 font-mono text-3xl font-extrabold text-[#38BDF8]">
                      {((activeDevice.hybridReadings.houseLoadW ?? 0) / 1000).toFixed(1)} kW
                    </div>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-4">
                    <div className="text-xs text-sky-200">حالة التشغيل</div>
                    <div className="mt-1 text-2xl font-extrabold text-white">
                      {activeDevice.runState === 'running' ? 'شغال' : activeDevice.runState === 'fault' ? 'عطل' : 'واقف'}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-4">
                    <div className="text-xs text-sky-200">كود العطل</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold text-[#4ADE80]">
                      {activeDevice.hybridReadings.faultCode || 'لا يوجد'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ADD / EDIT PROJECT FORM */}
        {view === 'add_project' && (
          <form
            onSubmit={handleSaveProjectForm}
            className="quiet-card page-expand-in space-y-4 rounded-3xl p-6 text-slate-900"
          >
            <h2 className="text-xl font-extrabold text-[#0D47A1]">
              {editingProjId ? 'تعديل ملف المشروع' : 'إنشاء ملف عميل أو مشروع فني مستقل'}
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <input
                type="text"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="اسم العميل أو المشروع *"
                className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
              />
              <input
                type="text"
                value={projLocation}
                onChange={(e) => setProjLocation(e.target.value)}
                placeholder="الموقع *"
                className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
              />
              <input
                type="tel"
                value={projPhone}
                onChange={(e) => setProjPhone(e.target.value)}
                dir="ltr"
                placeholder="رقم جوال للتواصل الفني فقط"
                className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
              />
              <input
                type="date"
                value={projDate}
                onChange={(e) => setProjDate(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
              />
            </div>
            <input
              type="text"
              value={projNotes}
              onChange={(e) => setProjNotes(e.target.value)}
              placeholder="ملاحظات التركيب"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            {projError && <p className="text-sm font-bold text-[#B91C1C]">{projError}</p>}
            <button
              type="submit"
              className="min-h-[46px] rounded-2xl bg-[#0D47A1] px-6 text-sm font-bold text-white"
            >
              حفظ ملف المشروع
            </button>
          </form>
        )}

        {/* BRANDS, TYPES & COMM CARD */}
        {view === 'types_brands' && (
          <div className="page-expand-in rounded-3xl bg-white p-4 text-slate-900 sm:p-6">
            <TypesAndBrandsPanel
              inverterTypes={state.inverterTypes}
              brandProfiles={state.brandProfiles}
              onAddType={onAddType}
              onSaveBrand={onSaveBrand}
            />
          </div>
        )}

        {/* EXCEL PARAMETER SHEET UPLOAD */}
        {view === 'excel_upload' && (
          <div className="page-expand-in rounded-3xl bg-white p-4 text-slate-900 sm:p-6">
            <ExcelUploadPanel
              inverterTypes={state.inverterTypes}
              brandProfiles={state.brandProfiles}
              engineerName={state.activeEngineerName}
              onSaveSheetVersion={onSaveSheetVersion}
              onRestoreVersion={onRestoreVersion}
            />
          </div>
        )}
      </div>

      <ConfirmCommandModal
        open={confirmModal.open}
        title={confirmModal.title}
        description={confirmModal.description}
        tone={confirmModal.tone}
        onCancel={() => setConfirmModal((s) => ({ ...s, open: false }))}
        onConfirm={() => {
          confirmModal.action();
          setConfirmModal((s) => ({ ...s, open: false }));
        }}
      />
    </div>
  );
}
