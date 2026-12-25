import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BatteryLow,
  Bell,
  CalendarClock,
  CheckCheck,
  ChevronLeft,
  Clock,
  Cpu,
  FileSpreadsheet,
  FileWarning,
  PackageX,
  PauseCircle,
  Star,
  WifiOff,
} from 'lucide-react';
import { AppNotification, UserRole } from '../types';

interface NotificationsPageProps {
  audience: UserRole;
  notifications: AppNotification[];
  readIds: string[];
  onBack: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

type FilterKey = 'all' | 'unread' | 'important';

function NotificationIcon({
  iconKey,
  className,
}: {
  iconKey: AppNotification['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'installment_overdue':
    case 'invoice_mismatch':
      return <FileWarning className={className} />;
    case 'installment_due':
      return <CalendarClock className={className} />;
    case 'invoice_incomplete':
      return <FileWarning className={className} />;
    case 'stock_out':
    case 'stock_low':
      return <PackageX className={className} />;
    case 'fault':
      return <AlertTriangle className={className} />;
    case 'offline':
      return <WifiOff className={className} />;
    case 'stopped':
      return <PauseCircle className={className} />;
    case 'battery_low':
      return <BatteryLow className={className} />;
    case 'card_missing':
      return <Cpu className={className} />;
    case 'brand_no_sheet':
      return <FileSpreadsheet className={className} />;
    default:
      return <Bell className={className} />;
  }
}

export function NotificationsPage({
  audience,
  notifications,
  readIds,
  onBack,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsPageProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const isEngineer = audience === 'engineer';
  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readSet.has(n.id)).length,
    [notifications, readSet],
  );

  const filtered = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !readSet.has(n.id));
    }
    if (filter === 'important') {
      return notifications.filter((n) => n.severity === 'high');
    }
    return notifications;
  }, [filter, notifications, readSet]);

  const handleOpen = (n: AppNotification) => {
    onMarkRead(n.id);
    onSelectNotification(n);
  };

  const getCardStyle = (severity: AppNotification['severity'], unread: boolean) => {
    if (isEngineer) {
      if (severity === 'high') {
        return {
          wrap: 'liquid-glass-fault border-red-400/50 bg-gradient-to-l from-red-950/65 via-[#181028]/80 to-[#0B1B3A]/80',
          iconBg: 'bg-gradient-to-br from-[#F87171] to-[#B91C1C] text-white shadow-lg shadow-red-900/40',
          badge: 'bg-red-500/30 text-red-100 border border-red-400/40',
          action: 'bg-red-500/20 text-red-100 border border-red-400/30',
          dot: 'bg-[#F87171]',
        };
      }
      if (severity === 'medium') {
        return {
          wrap: 'liquid-glass border-amber-400/45 bg-gradient-to-l from-amber-950/45 via-[#141E38]/85 to-[#091833]/85',
          iconBg: 'bg-gradient-to-br from-[#FACC15] to-[#D97706] text-[#071633] shadow-lg shadow-amber-900/40',
          badge: 'bg-amber-400/20 text-[#FEF08A] border border-amber-400/35',
          action: 'bg-amber-400/15 text-[#FEF08A] border border-amber-300/30',
          dot: 'bg-[#FACC15]',
        };
      }
      return {
        wrap: `liquid-glass border-sky-400/35 ${unread ? 'bg-[#0D254F]/85' : 'bg-[#091833]/70'}`,
        iconBg: 'bg-gradient-to-br from-[#38BDF8] to-[#0D47A1] text-white shadow-lg shadow-sky-900/40',
        badge: 'bg-sky-400/20 text-sky-100 border border-sky-400/35',
        action: 'bg-sky-400/15 text-sky-100 border border-sky-300/30',
        dot: 'bg-[#38BDF8]',
      };
    }

    // Sultan Daytime White Style (Image 9)
    if (severity === 'high') {
      return {
        wrap: 'border border-red-200 bg-gradient-to-l from-[#FFF1F2] via-[#FFFFFF] to-[#FFF5F5] shadow-[0_6px_18px_rgba(220,38,38,0.08)]',
        iconBg: 'bg-gradient-to-br from-[#EF4444] to-[#DC2626] text-white shadow-md shadow-red-200',
        badge: 'bg-[#EF4444] text-white',
        action: 'bg-[#FEE2E2] text-[#B91C1C]',
        dot: 'bg-[#EF4444]',
      };
    }
    if (severity === 'medium') {
      return {
        wrap: 'border border-amber-200 bg-gradient-to-l from-[#FFFBEB] via-[#FFFFFF] to-[#FEF9E7] shadow-[0_6px_18px_rgba(234,179,8,0.1)]',
        iconBg: 'bg-gradient-to-br from-[#FACC15] to-[#D97706] text-white shadow-md shadow-amber-200',
        badge: 'bg-[#D97706] text-white',
        action: 'bg-[#FEF3C7] text-[#92400E]',
        dot: 'bg-[#D97706]',
      };
    }
    return {
      wrap: `border border-[#BFDBFE] bg-gradient-to-l from-[#EFF6FF] via-[#FFFFFF] to-[#F8FBFF] shadow-[0_6px_18px_rgba(13,71,161,0.06)] ${
        unread ? 'ring-1 ring-[#93C5FD]/60' : ''
      }`,
      iconBg: 'bg-gradient-to-br from-[#3B82F6] to-[#0D47A1] text-white shadow-md shadow-blue-200',
      badge: 'bg-[#0D47A1] text-white',
      action: 'bg-[#E8F1FB] text-[#0D47A1]',
      dot: 'bg-[#2563EB]',
    };
  };

  const getActionLabel = (n: AppNotification) => {
    if (n.targetRoute === 'installments') return 'عرض الأقساط';
    if (n.targetRoute === 'items') return 'عرض المخزون';
    if (n.targetRoute === 'monitoring') return 'فتح الموقع';
    if (n.targetRoute === 'customer_profile') return 'مراجعة الفاتورة';
    if (n.targetRoute === 'engineer_excel') return 'رفع كشف الإكسل';
    return 'فحص الجهاز';
  };

  return (
    <div
      className={`min-h-screen px-4 py-4 sm:px-6 sm:py-5 ${
        isEngineer ? 'engineer-night-canvas text-white' : 'sultan-canvas text-slate-900'
      }`}
    >
      <div className="mx-auto max-w-2xl space-y-4 pb-10">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className={`m3-expressive-btn inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              isEngineer
                ? 'liquid-glass text-white'
                : 'border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm'
            }`}
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1
              className={`text-xl font-extrabold sm:text-2xl ${
                isEngineer ? 'text-white' : 'text-[#071633]'
              }`}
            >
              {isEngineer ? 'تنبيهات المهندس' : 'التنبيهات'}
            </h1>
            <p
              className={`mt-0.5 text-xs font-semibold ${
                isEngineer ? 'text-sky-200' : 'text-slate-600'
              }`}
            >
              {isEngineer
                ? 'أعطال فنية، اتصالات البوابات، وكروت الاتصال فقط'
                : 'مرحباً سلطان، لديك تنبيهات تحتاج متابعتك'}
            </p>
          </div>

          <div
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              isEngineer
                ? 'liquid-glass text-[#FACC15]'
                : 'border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm'
            }`}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -left-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#EF4444] px-1 font-mono text-[10px] font-bold text-white shadow">
                {unreadCount}
              </span>
            )}
          </div>
        </header>

        {/* Controls: Filters + Mark All Read */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className={`flex items-center gap-1 rounded-2xl p-1 ${
              isEngineer
                ? 'liquid-glass'
                : 'border border-[#DBEAFE] bg-white/90 shadow-sm'
            }`}
          >
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'unread', label: 'غير المقروء' },
                { id: 'important', label: 'المهم' },
              ] as const
            ).map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`m3-expressive-btn inline-flex min-h-[34px] items-center gap-1 rounded-xl px-3 text-xs font-extrabold transition ${
                    active
                      ? isEngineer
                        ? 'bg-[#2563EB] text-white shadow'
                        : 'bg-[#071E4A] text-white shadow'
                      : isEngineer
                        ? 'text-sky-200 hover:bg-white/10'
                        : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {f.id === 'unread' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                  )}
                  {f.id === 'important' && (
                    <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
                  )}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={onMarkAllRead}
            className={`m3-expressive-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold disabled:opacity-45 ${
              isEngineer
                ? 'liquid-glass text-sky-100 hover:bg-white/15'
                : 'border border-[#BFDBFE] bg-white text-[#0D47A1] shadow-sm hover:bg-[#E8F1FB]'
            }`}
          >
            <CheckCheck className="h-4 w-4" />
            <span>تعليم الكل كمقروء</span>
          </button>
        </div>

        {/* Notifications List */}
        {filtered.length === 0 ? (
          <div
            className={`rounded-3xl p-10 text-center ${
              isEngineer
                ? 'liquid-glass text-sky-200'
                : 'quiet-card text-slate-600'
            }`}
          >
            <Bell className="mx-auto mb-2 h-10 w-10 opacity-40" />
            <p className="text-sm font-bold">
              لا توجد تنبيهات مطابقة في هذا القسم حالياً.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((n) => {
              const unread = !readSet.has(n.id);
              const style = getCardStyle(n.severity, unread);
              const pct = n.metaProgress
                ? Math.min(100, Math.round((n.metaProgress.current / n.metaProgress.max) * 100))
                : null;

              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpen(n)}
                  className={`m3-bento-card relative flex w-full items-start gap-3 rounded-3xl p-4 text-right transition ${style.wrap}`}
                >
                  {/* Unread Dot */}
                  {unread && (
                    <span
                      className={`absolute left-3.5 top-3.5 h-2.5 w-2.5 rounded-full ${style.dot}`}
                      aria-label="غير مقروء"
                    />
                  )}

                  {/* Icon Badge */}
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${style.iconBg}`}
                  >
                    <NotificationIcon iconKey={n.iconKey} className="h-7 w-7" />
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-4">
                      <h2
                        className={`text-base font-extrabold ${
                          isEngineer ? 'text-white' : 'text-[#071633]'
                        }`}
                      >
                        {n.title}
                      </h2>
                      <span
                        className={`rounded-xl px-2.5 py-0.5 text-[11px] font-extrabold ${style.badge}`}
                      >
                        {n.badge}
                      </span>
                    </div>

                    <p
                      className={`text-xs leading-relaxed sm:text-[13px] ${
                        isEngineer ? 'text-sky-100/90' : 'text-slate-600'
                      }`}
                    >
                      {n.description}
                    </p>

                    {pct !== null && n.metaProgress && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <span
                          className={`text-[11px] font-bold ${
                            n.metaProgress.current === 0
                              ? 'text-[#DC2626]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {n.metaProgress.current === 0 ? 'نفد' : 'منخفض'}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className={`h-full rounded-full ${
                              n.metaProgress.current === 0
                                ? 'bg-[#EF4444]'
                                : 'bg-gradient-to-l from-[#F59E0B] to-[#D97706]'
                            }`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums">
                          {n.metaProgress.current} / {n.metaProgress.max}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${style.action}`}
                      >
                        <span>{getActionLabel(n)}</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          isEngineer ? 'text-sky-300/80' : 'text-slate-500'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        <span>{n.timeLabel}</span>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
