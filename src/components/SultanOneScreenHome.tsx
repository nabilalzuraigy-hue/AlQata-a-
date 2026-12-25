import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  FolderArchive,
  KeyRound,
  LogOut,
  Package,
  Plus,
  Search,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { BRAND_INFO, CURRENCIES } from '../constants';
import { getCurrencyTotals, getHomeSummary } from '../store';
import { AppRoute, AppState, Currency } from '../types';
import { formatAmount } from '../utils/format';
import { SectorLogo } from './SectorLogo';

interface SultanOneScreenHomeProps {
  state: AppState;
  unreadNotificationsCount: number;
  onNavigate: (route: AppRoute) => void;
  onOpenCustomerProfile: (customerId: string) => void;
  onOpenCodeModal: () => void;
  onOpenSultanCodeModal: () => void;
  onOpenManualInvoiceModal: () => void;
  onOpenDeliverables: () => void;
  onLogout: () => void;
}

/**
 * Sultan's ONE-SCREEN daytime Bento Grid home.
 * Strictly fixed percentage vertical heights (18% header+search, 26% monitoring,
 * 16% debts+installments, 16% archive+inventory, 20% account, 4% margins/gaps),
 * ZERO vertical scroll, ZERO bottom navigation bar, ZERO clipped text or numbers!
 */
export function SultanOneScreenHome({
  state,
  unreadNotificationsCount,
  onNavigate,
  onOpenCustomerProfile,
  onOpenCodeModal,
  onOpenSultanCodeModal,
  onOpenManualInvoiceModal,
  onOpenDeliverables,
  onLogout,
}: SultanOneScreenHomeProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const summary = getHomeSummary(state);
  const currencyTotals = getCurrencyTotals(state.ledgerEntries);

  const q = searchQuery.trim().toLowerCase();
  const matchedCustomers = q
    ? state.customers.filter(
        (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q),
      )
    : [];

  const primaryDebtCurrency =
    CURRENCIES.find((c) => summary.debtTotalsByCurrency[c.code] > 0)?.code ?? 'YER';

  const dueTodayTotalLabel = (() => {
    const byCur: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
    summary.dueTodayInstallments.forEach((i) => {
      byCur[i.currency] += i.amount;
    });
    const first = CURRENCIES.find((c) => byCur[c.code] > 0);
    return first ? formatAmount(byCur[first.code], first.code) : '0';
  })();

  const availableItemsPct =
    state.items.length > 0
      ? Math.round(
          (state.items.filter((i) => i.stockQty > 0).length / state.items.length) * 100,
        )
      : 0;

  const todayPvKw = state.devices.reduce(
    (sum, d) => sum + (d.hybridReadings.pvGenerationW ?? 0) / 1000,
    0,
  );

  return (
    <div className="sultan-canvas fixed inset-0 flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden">
      {/* Main container: 4% vertical margins + gaps (0.8dvh top + 0.8dvh bottom + 4 × 0.6dvh gaps = 4dvh) */}
      <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-[0.6dvh] overflow-hidden px-3 py-[0.8dvh] sm:px-5">
        {/* ============================================================= */}
        {/* 1. HEADER + SEARCH (18%)                                       */}
        {/* ============================================================= */}
        <div className="flex h-[18dvh] min-h-[96px] shrink-0 flex-col justify-between gap-1.5">
          {/* Compact Single-Row Header: Logo + Full Brand Title + Bell + Logout */}
          <header className="flex min-h-0 flex-1 items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="shrink-0">
                <SectorLogo size={36} />
              </div>
              <div className="min-w-0 leading-tight">
                <h1 className="whitespace-nowrap text-[clamp(0.95rem,4.3vw,1.35rem)] font-extrabold leading-tight text-[#071633]">
                  {BRAND_INFO.projectName}
                </h1>
                <p className="whitespace-nowrap text-[clamp(0.58rem,2.4vw,0.74rem)] font-bold leading-tight text-[#B47800]">
                  منظومة إدارة أعمال الطاقة الشمسية 2027
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('sultan_notifications')}
                className="m3-expressive-btn relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm sm:h-10 sm:w-10"
                aria-label="تنبيهات سلطان"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -left-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#B91C1C] px-1 font-mono text-[9px] font-extrabold text-white tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="m3-expressive-btn inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm sm:h-10 sm:w-10"
                aria-label="تسجيل الخروج"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Compact Search Bar */}
          <div className="relative h-[38px] shrink-0 sm:h-[42px]">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0D47A1]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن عميل، رقم جوال، فاتورة، صنف..."
              className="h-full w-full rounded-2xl border border-[#DBEAFE] bg-white pr-9 pl-8 text-xs font-semibold text-slate-900 shadow-sm outline-none focus:border-[#0D47A1] sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg bg-slate-100 text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {q && (
              <div className="quiet-card absolute inset-x-0 top-[42px] z-50 max-h-52 overflow-y-auto rounded-2xl p-2 shadow-xl">
                {matchedCustomers.length === 0 ? (
                  <div className="p-2 text-center text-xs text-slate-500">لا توجد نتائج</div>
                ) : (
                  matchedCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        onOpenCustomerProfile(c.id);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right text-xs hover:bg-[#E8F1FB]"
                    >
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <span className="font-mono text-slate-500" dir="ltr">
                        {c.phone}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* ============================================================= */}
        {/* 2. WIDE LIQUID GLASS HERO: المراقبة عن بعد (26%)              */}
        {/* ============================================================= */}
        <button
          type="button"
          onClick={() => onNavigate('monitoring')}
          className="liquid-glass-strong m3-bento-card relative flex h-[26dvh] min-h-[142px] w-full shrink-0 flex-col justify-between overflow-hidden rounded-[22px] p-3 text-right text-white sm:p-4"
        >
          {/* Card Header */}
          <div className="flex shrink-0 items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="whitespace-nowrap text-[clamp(1rem,4.5vw,1.35rem)] font-extrabold leading-tight text-white">
                المراقبة عن بعد
              </h2>
              <p className="whitespace-nowrap text-[clamp(0.6rem,2.4vw,0.75rem)] text-blue-100">
                حالة جميع مواقع التركيب لحظة بلحظة
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#4ADE80]">
              <Activity className="h-3 w-3" />
              <span>مباشر</span>
            </div>
          </div>

          {/* 2 Inner Glass Cards Side-by-Side: Running & Fault */}
          <div className="my-1.5 grid min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-3">
            <div className="liquid-glass-running flex min-h-0 flex-col justify-between rounded-2xl px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="whitespace-nowrap text-[clamp(0.65rem,2.8vw,0.8rem)] font-bold text-emerald-100">
                  مواقع شغالة
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[clamp(1.6rem,5.2dvh,2.6rem)] font-extrabold leading-none text-white tabular-nums">
                  {summary.runningSites.length}
                </span>
                <span className="text-[10px] font-semibold text-emerald-200">
                  من {state.devices.length}
                </span>
              </div>
            </div>

            <div className="liquid-glass-fault flex min-h-0 flex-col justify-between rounded-2xl px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="whitespace-nowrap text-[clamp(0.65rem,2.8vw,0.8rem)] font-bold text-red-100">
                  مواقع فيها عطل
                </span>
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#FCA5A5]" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[clamp(1.6rem,5.2dvh,2.6rem)] font-extrabold leading-none text-[#FF6B6B] tabular-nums">
                  {summary.faultSites.length}
                </span>
                <span className="whitespace-nowrap text-[10px] font-bold text-red-200">
                  {summary.faultSites.length > 0 ? 'تحتاج متابعة' : 'مستقرة'}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Strip: إنتاج اليوم */}
          <div className="flex shrink-0 items-center justify-between border-t border-white/15 pt-1 text-[10px] font-bold text-sky-100 sm:text-xs">
            <span className="inline-flex items-center gap-1">
              <Sun className="h-3.5 w-3.5 text-[#FACC15]" />
              <span>إنتاج اليوم</span>
            </span>
            <span className="font-mono font-extrabold text-[#FACC15] tabular-nums" dir="ltr">
              {todayPvKw > 0 ? `${todayPvKw.toFixed(1)} kW` : '0 kW'}
            </span>
          </div>
        </button>

        {/* ============================================================= */}
        {/* 3. ROW: الديون + الأقساط اليوم (16%)                           */}
        {/* ============================================================= */}
        <div className="grid h-[16dvh] min-h-[84px] w-full shrink-0 grid-cols-2 gap-2 sm:gap-3">
          {/* الديون */}
          <button
            type="button"
            onClick={() => onNavigate('debts')}
            className="debt-due-card m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-2.5 text-right sm:p-3"
          >
            <div className="flex shrink-0 items-start justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <h3 className="text-[clamp(0.85rem,3.6vw,1.05rem)] font-extrabold text-[#071633]">
                  الديون
                </h3>
                <p className="text-[10px] font-semibold text-[#B91C1C]">إجمالي المستحق</p>
              </div>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C] sm:h-8 sm:w-8">
                <Wallet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
            </div>

            <div className="whitespace-nowrap font-mono text-[clamp(0.8rem,3.4vw,1.25rem)] font-extrabold leading-none text-[#071633] tabular-nums">
              {formatAmount(
                summary.debtTotalsByCurrency[primaryDebtCurrency],
                primaryDebtCurrency,
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between text-[10px] font-bold text-slate-600">
              <span>من {summary.debtorCount} عميل</span>
              <span className="rounded-md bg-[#0D47A1] px-1.5 py-0.5 text-[9px] text-white">
                {primaryDebtCurrency === 'YER'
                  ? 'يمني'
                  : primaryDebtCurrency === 'SAR'
                    ? 'سعودي'
                    : 'دولار'}
              </span>
            </div>
          </button>

          {/* الأقساط المستحقة اليوم (Summary only — NO عرض ←) */}
          <button
            type="button"
            onClick={() => onNavigate('installments')}
            className="installment-due-card m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-2.5 text-right sm:p-3"
          >
            <div className="flex shrink-0 items-start justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <h3 className="whitespace-nowrap text-[clamp(0.8rem,3.4vw,1rem)] font-extrabold text-[#071633]">
                  الأقساط اليوم
                </h3>
                <p className="text-[10px] font-semibold text-[#B47800]">
                  {summary.overdueInstallments.length > 0
                    ? `${summary.overdueInstallments.length} متأخر`
                    : 'الكل منتظم'}
                </p>
              </div>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FEF9E7] text-[#B47800] sm:h-8 sm:w-8">
                <CalendarClock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.35rem,4vw,1.9rem)] font-extrabold text-[#071633] tabular-nums">
                {summary.dueTodayInstallments.length}
              </span>
              <span className="text-[11px] font-bold text-slate-600">قسط</span>
            </div>

            <div className="flex shrink-0 items-center justify-start">
              <span className="whitespace-nowrap rounded-md bg-[#EAB308] px-1.5 py-0.5 font-mono text-[clamp(9px,2.4vw,11px)] font-extrabold text-[#071633] tabular-nums">
                {dueTodayTotalLabel}
              </span>
            </div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* 4. ROW: أرشيف الزبائن (+ golden button on edge) + الأصناف والمخزون (16%) */}
        {/* ============================================================= */}
        <div className="grid h-[16dvh] min-h-[84px] w-full shrink-0 grid-cols-2 gap-2 sm:gap-3">
          {/* أرشيف الزبائن (Summary only — NO ناقصة الأصناف text, NO person icons!) */}
          <div className="quiet-card m3-bento-card relative flex min-h-0 flex-col justify-between rounded-[20px] p-2.5 text-right sm:p-3">
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="flex h-full w-full flex-col justify-between text-right"
            >
              <div className="flex shrink-0 items-start justify-between gap-1">
                <div className="min-w-0 leading-tight">
                  <h3 className="whitespace-nowrap text-[clamp(0.8rem,3.4vw,1rem)] font-extrabold text-[#071633]">
                    أرشيف الزبائن
                  </h3>
                  <p className="text-[10px] text-slate-500">ملفات العملاء</p>
                </div>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FB] text-[#0D47A1] sm:h-8 sm:w-8">
                  <FolderArchive className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>

              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="font-mono text-[clamp(1.35rem,4vw,1.9rem)] font-extrabold text-[#071633] tabular-nums">
                  {summary.customerCount}
                </span>
                <span className="text-[11px] font-bold text-slate-600">عميل</span>
              </div>

              <div className="h-[14px] text-[10px] font-semibold text-slate-500">
                سجل كامل
              </div>
            </button>

            {/* Golden Quick-Add (+) button placed at the side corner of أرشيف الزبائن card — NEVER overlaps Account or USD! */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuickAddOpen(true);
              }}
              className="m3-expressive-btn absolute bottom-2 left-2 z-20 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#FEF08A] bg-gradient-to-br from-[#FACC15] to-[#D99B00] text-[#071633] shadow-[0_6px_16px_rgba(180,120,0,0.4)] sm:h-11 sm:w-11"
              aria-label="إضافة سريعة"
            >
              <Plus className="h-5 w-5 stroke-[2.8]" />
            </button>
          </div>

          {/* الأصناف والمخزون (Renamed!) */}
          <button
            type="button"
            onClick={() => onNavigate('items')}
            className="quiet-card m3-bento-card flex min-h-0 flex-col justify-between rounded-[20px] p-2.5 text-right sm:p-3"
          >
            <div className="flex shrink-0 items-start justify-between gap-1">
              <div className="min-w-0 leading-tight">
                <h3 className="whitespace-nowrap text-[clamp(0.75rem,3.2vw,0.98rem)] font-extrabold text-[#071633]">
                  الأصناف والمخزون
                </h3>
                <p className="text-[10px] text-slate-500">المخزون والتسعير</p>
              </div>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FEF9E7] text-[#B47800] sm:h-8 sm:w-8">
                <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-mono text-[clamp(1.35rem,4vw,1.9rem)] font-extrabold text-[#071633] tabular-nums">
                {state.items.length}
              </span>
              <span className="text-[11px] font-bold text-slate-600">صنف</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E8F1FB]">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#EAB308] to-[#0D47A1]"
                  style={{ width: `${availableItemsPct}%` }}
                />
              </div>
              <span className="whitespace-nowrap font-mono text-[9px] font-bold text-slate-600 tabular-nums sm:text-[10px]">
                {availableItemsPct}%
              </span>
            </div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* 5. WIDE PURE WHITE CARD: الحساب دائن ومدين (20%)               */}
        {/* ============================================================= */}
        <button
          type="button"
          onClick={() => onNavigate('ledger')}
          className="quiet-card m3-bento-card flex h-[20dvh] min-h-[104px] w-full shrink-0 flex-col justify-between rounded-[20px] p-2.5 text-right sm:p-3.5"
        >
          {/* Header — clean title only, NO كشف A4 badge */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#0D47A1] text-white sm:h-8 sm:w-8">
              <FileSpreadsheet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <h3 className="text-[clamp(0.85rem,3.6vw,1.05rem)] font-extrabold text-[#071633]">
              الحساب دائن ومدين
            </h3>
          </div>

          {/* 3 Separate Currency Columns — FULL numbers, ZERO truncation, ZERO overlap! */}
          <div className="mt-1 grid min-h-0 flex-1 grid-cols-3 gap-1.5 sm:gap-2.5">
            {CURRENCIES.map((cur) => {
              const t = currencyTotals[cur.code];
              return (
                <div
                  key={cur.code}
                  className="flex min-h-0 flex-col justify-center gap-0.5 rounded-xl border border-[#E8F1FB] bg-[#F8FBFF] px-1.5 py-1 sm:px-2.5 sm:py-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[clamp(0.6rem,2.4vw,0.72rem)] font-extrabold text-[#0D47A1]">
                      {cur.code === 'YER' ? 'يمني' : cur.code === 'SAR' ? 'سعودي' : 'دولار'}
                    </span>
                    <span className="font-mono text-[8px] font-bold text-slate-400 sm:text-[9px]">
                      {cur.code}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 whitespace-nowrap font-mono text-[clamp(0.58rem,2.55vw,0.78rem)] font-extrabold leading-tight text-[#15803D] tabular-nums">
                    <ArrowUpRight className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
                    <span>{t.totalCredit.toLocaleString('en-US')}</span>
                  </div>
                  <div className="flex items-center gap-0.5 whitespace-nowrap font-mono text-[clamp(0.58rem,2.55vw,0.78rem)] font-extrabold leading-tight text-[#B91C1C] tabular-nums">
                    <ArrowDownLeft className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
                    <span>{t.totalDebit.toLocaleString('en-US')}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </button>
      </div>

      {/* Quick-Add Sheet Modal */}
      {quickAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] sm:items-center"
          onClick={() => setQuickAddOpen(false)}
        >
          <div
            className="page-expand-in w-full max-w-md rounded-3xl border border-[#DBEAFE] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-lg font-extrabold text-[#071633]">إجراءات سريعة</h3>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  onOpenManualInvoiceModal();
                }}
                className="m3-expressive-btn flex min-h-[50px] items-center gap-3 rounded-2xl bg-gradient-to-l from-[#FACC15] to-[#D99B00] px-4 text-sm font-extrabold text-[#071633]"
              >
                <FileSpreadsheet className="h-5 w-5" />
                <span>رفع فاتورة يدوية (كاميرا أو استديو)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  onNavigate('customers');
                }}
                className="m3-expressive-btn flex min-h-[48px] items-center gap-3 rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] px-4 text-sm font-bold text-[#0D47A1]"
              >
                <FolderArchive className="h-5 w-5" />
                <span>إضافة زبون / قيد بيع فوري</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  onNavigate('items');
                }}
                className="m3-expressive-btn flex min-h-[48px] items-center gap-3 rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] px-4 text-sm font-bold text-[#0D47A1]"
              >
                <Package className="h-5 w-5" />
                <span>الأصناف والمخزون ورفع إكسل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  onOpenCodeModal();
                }}
                className="m3-expressive-btn flex min-h-[48px] items-center gap-3 rounded-2xl bg-[#0D47A1] px-4 text-sm font-bold text-white"
              >
                <KeyRound className="h-5 w-5 text-[#FACC15]" />
                <span>توليد كود المهندس (سلطان وحده)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  onOpenSultanCodeModal();
                }}
                className="m3-expressive-btn flex min-h-[46px] items-center gap-3 rounded-2xl border border-[#BFDBFE] bg-[#E8F1FB] px-4 text-sm font-bold text-[#0D47A1]"
              >
                <KeyRound className="h-4 w-4 text-[#0D47A1]" />
                <span>تغيير كود سلطان الخاص</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  onOpenDeliverables();
                }}
                className="m3-expressive-btn flex min-h-[44px] items-center gap-3 rounded-2xl border border-[#FDE68A] bg-[#FEF9E7] px-4 text-xs font-extrabold text-[#071633]"
              >
                <FolderArchive className="h-4 w-4 text-[#B47800]" />
                <span>ملفات Flutter و README</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
