import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  Phone,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { CURRENCIES } from '../constants';
import { getDebtRows } from '../store';
import { AppState, Currency } from '../types';
import { formatAmount } from '../utils/format';
import { SectorLogo } from './SectorLogo';

interface DebtsScreenProps {
  state: AppState;
  onBack: () => void;
  onOpenCustomerProfile: (customerId: string, invoiceId?: string) => void;
}

type DebtFilter = 'all' | 'overdue' | 'collecting' | 'partial';

export function DebtsScreen({
  state,
  onBack,
  onOpenCustomerProfile,
}: DebtsScreenProps) {
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>('YER');
  const [filter, setFilter] = useState<DebtFilter>('all');

  const allRows = useMemo(() => getDebtRows(state), [state]);

  const totalsByCurrency = useMemo(() => {
    const map: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
    allRows.forEach((r) => {
      map[r.currency] += r.amount;
    });
    return map;
  }, [allRows]);

  const visibleRows = useMemo(() => {
    return allRows.filter((r) => {
      if (r.currency !== selectedCurrency) return false;
      if (filter === 'overdue') return r.isOverdue;
      if (filter === 'partial') return r.paidAmount > 0 && r.amount > 0;
      if (filter === 'collecting') return !r.isOverdue;
      return true;
    });
  }, [allRows, filter, selectedCurrency]);

  return (
    <div className="sultan-canvas min-h-screen w-full max-w-full overflow-x-hidden px-3 py-3.5 sm:px-6 sm:py-5">
      <div className="mx-auto w-full max-w-3xl space-y-3.5 pb-12">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm sm:h-11 sm:w-11"
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <h1 className="text-lg font-extrabold text-[#071633] sm:text-2xl">
            الديون
          </h1>

          <SectorLogo size={38} />
        </header>

        {/* Dark-Navy Total Due Hero with Currency Switcher */}
        <section className="rounded-3xl bg-gradient-to-l from-[#071633] via-[#0B234D] to-[#0D47A1] p-4 text-white shadow-[0_14px_30px_rgba(7,22,51,0.3)] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
              <Wallet className="h-4 w-4" />
              <span>إجمالي المستحق (مطابق لصافي الحساب)</span>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
              {CURRENCIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setSelectedCurrency(c.code)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                    selectedCurrency === c.code
                      ? 'bg-[#EAB308] text-[#071633]'
                      : 'text-sky-100 hover:bg-white/10'
                  }`}
                >
                  {c.code === 'YER' ? 'يمني' : c.code === 'SAR' ? 'سعودي' : 'دولار'}
                </button>
              ))}
            </div>
          </div>

          <div
            dir="ltr"
            className="mt-2.5 text-right font-mono text-2xl font-extrabold text-white tabular-nums sm:text-4xl"
          >
            {formatAmount(totalsByCurrency[selectedCurrency], selectedCurrency)}
          </div>
          <p className="mt-1 text-xs text-sky-200">
            عدد الذمم المفتوحة بهذه العملة:{' '}
            {allRows.filter((r) => r.currency === selectedCurrency).length}
          </p>
        </section>

        {/* Filters */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'overdue', label: 'متأخر' },
              { id: 'collecting', label: 'قيد التحصيل' },
              { id: 'partial', label: 'مسدد جزئياً' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`m3-expressive-btn min-h-[34px] rounded-2xl px-3 text-xs font-extrabold ${
                filter === f.id
                  ? 'bg-[#071E4A] text-white shadow'
                  : 'border border-[#DBEAFE] bg-white text-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Compact Horizontal Debt Cards — Zero Overlap, Natural Wrapping */}
        <div className="space-y-2.5">
          {visibleRows.length === 0 ? (
            <div className="quiet-card rounded-2xl p-6 text-center text-sm font-bold text-slate-500">
              لا توجد ديون مفتوحة بهذا الفلتر حالياً.
            </div>
          ) : (
            visibleRows.map((row) => (
              <button
                key={`${row.customer.id}-${row.invoice?.id ?? row.currency}`}
                type="button"
                onClick={() => onOpenCustomerProfile(row.customer.id, row.invoice?.id)}
                className={`m3-bento-card flex w-full flex-col gap-2 rounded-2xl border p-3 text-right shadow-sm transition ${
                  row.isOverdue
                    ? 'debt-due-card border-red-300 bg-[#FFF5F5]'
                    : 'border-[#DBEAFE] bg-white hover:border-[#93C5FD]'
                }`}
              >
                {/* Row 1: Name + Status + Remaining Amount */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="break-words text-sm font-extrabold leading-snug text-[#071633]">
                        {row.customer.name}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold ${
                          row.isOverdue
                            ? 'bg-[#EF4444] text-white'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {row.isOverdue && <AlertTriangle className="h-2.5 w-2.5" />}
                        {row.isOverdue ? 'متأخر' : 'قيد التحصيل'}
                      </span>
                      {row.invoice?.status === 'incomplete_items' && (
                        <span className="rounded-lg bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] font-extrabold text-[#92400E]">
                          ناقص الأصناف
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600">
                      {row.customer.phone && (
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0D47A1]">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span dir="ltr">{row.customer.phone}</span>
                        </span>
                      )}
                      <span>
                        {row.invoice ? `فاتورة #${row.invoice.invoiceNumber} · ` : ''}
                        {row.lastDate}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-left">
                    <div
                      dir="ltr"
                      className="font-mono text-sm font-extrabold text-[#B91C1C] tabular-nums sm:text-base"
                    >
                      {formatAmount(row.amount, row.currency)}
                    </div>
                    <div className="text-[10px] font-bold text-[#B91C1C]">
                      مدين عليه
                    </div>
                  </div>
                </div>

                {/* Row 2: Guarantee + Open File */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px]">
                  <div className="flex min-w-0 items-center gap-1 font-bold text-[#0D47A1]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                    <span className="break-words">
                      {row.invoice?.guarantee?.type || 'بلا ضمان موثق'}
                      {row.invoice?.guarantee?.guarantors?.length
                        ? ` · ${row.invoice.guarantee.guarantors.length} ضامن`
                        : ''}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-extrabold text-[#0D47A1]">
                    ملف الزبون
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
