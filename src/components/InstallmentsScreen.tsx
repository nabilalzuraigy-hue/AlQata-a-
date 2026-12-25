import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Plus,
  X,
} from 'lucide-react';
import { CURRENCIES } from '../constants';
import { Currency, Customer, Installment, Invoice } from '../types';
import { formatAmount, todayIsoDate, uid } from '../utils/format';
import { SectorLogo } from './SectorLogo';

interface InstallmentsScreenProps {
  customers: Customer[];
  invoices: Invoice[];
  installments: Installment[];
  onBack: () => void;
  onSaveInstallment: (inst: Installment) => void;
  onMarkPaid: (instId: string) => void;
  onOpenCustomerProfile: (customerId: string) => void;
}

type InstFilter = 'all' | 'paid' | 'remaining' | 'overdue';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ز';
  return parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]} ${parts[1][0]}`;
}

export function InstallmentsScreen({
  customers,
  invoices,
  installments,
  onBack,
  onSaveInstallment,
  onMarkPaid,
  onOpenCustomerProfile,
}: InstallmentsScreenProps) {
  const [filter, setFilter] = useState<InstFilter>('all');
  const [addOpen, setAddOpen] = useState(false);

  const [custId, setCustId] = useState(customers[0]?.id ?? '');
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('YER');
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');

  const openCreditInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) =>
          inv.customerId === custId &&
          inv.docStatus !== 'draft' &&
          inv.paymentType === 'credit' &&
          inv.amount - inv.paidAmount > 0.009,
      ),
    [custId, invoices],
  );

  const today = todayIsoDate();

  const dueTodayList = useMemo(
    () => installments.filter((i) => i.status === 'remaining' && i.dueDate === today),
    [installments, today],
  );
  const overdueCount = useMemo(
    () => installments.filter((i) => i.status === 'remaining' && i.dueDate < today).length,
    [installments, today],
  );

  const dueTodayTotals = useMemo(() => {
    const map: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
    dueTodayList.forEach((i) => {
      map[i.currency] += i.amount;
    });
    return map;
  }, [dueTodayList]);

  const filtered = useMemo(() => {
    return installments
      .filter((i) => {
        if (filter === 'paid') return i.status === 'paid';
        if (filter === 'remaining') return i.status === 'remaining' && i.dueDate >= today;
        if (filter === 'overdue') return i.status === 'remaining' && i.dueDate < today;
        return true;
      })
      .sort((a, b) => {
        const aOver = a.status === 'remaining' && a.dueDate < today ? 0 : 1;
        const bOver = b.status === 'remaining' && b.dueDate < today ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [filter, installments, today]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetInv = openCreditInvoices.find((i) => i.id === invoiceId);
    const val = Number(amount) || 0;
    if (!custId || !targetInv || val <= 0) return;
    onSaveInstallment({
      id: uid('inst'),
      customerId: custId,
      invoiceId: targetInv.id,
      amount: val,
      currency: targetInv.currency,
      dueDate: dueDate || today,
      status: 'remaining',
      notes: notes.trim() || `قسط فاتورة #${targetInv.invoiceNumber}`,
    });
    setInvoiceId('');
    setAmount('');
    setNotes('');
    setAddOpen(false);
  };

  return (
    <div className="sultan-canvas min-h-screen px-4 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-3xl space-y-4 pb-24">
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm"
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <h1 className="text-xl font-extrabold text-[#071633] sm:text-2xl">
            الأقساط
          </h1>

          <SectorLogo size={42} />
        </header>

        {/* Dark-Navy Due Today Hero (Image 7) */}
        <section className="rounded-3xl bg-gradient-to-l from-[#071633] via-[#0B234D] to-[#0D47A1] p-5 text-white shadow-[0_14px_30px_rgba(7,22,51,0.3)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
                <CalendarClock className="h-4 w-4" />
                <span>مستحق اليوم ({dueTodayList.length} قسط)</span>
              </div>
              <div className="mt-2 space-y-1">
                {(['YER', 'SAR', 'USD'] as Currency[]).filter((c) => dueTodayTotals[c] > 0).length ===
                0 ? (
                  <div className="font-mono text-2xl font-extrabold text-white">0</div>
                ) : (
                  (['YER', 'SAR', 'USD'] as Currency[])
                    .filter((c) => dueTodayTotals[c] > 0)
                    .map((c) => (
                      <div key={c} className="font-mono text-2xl font-extrabold text-white tabular-nums">
                        {formatAmount(dueTodayTotals[c], c)}
                      </div>
                    ))
                )}
              </div>
            </div>
            {overdueCount > 0 && (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/25 px-3 py-2 text-center">
                <div className="font-mono text-xl font-extrabold text-[#FCA5A5]">{overdueCount}</div>
                <div className="text-[10px] font-bold text-red-100">متأخر</div>
              </div>
            )}
          </div>
        </section>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'overdue', label: 'متأخر' },
              { id: 'remaining', label: 'باقي' },
              { id: 'paid', label: 'مدفوع' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`m3-expressive-btn min-h-[36px] rounded-2xl px-4 text-xs font-extrabold ${
                filter === f.id
                  ? 'bg-[#071E4A] text-white shadow'
                  : 'border border-[#DBEAFE] bg-white text-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Installment Rows */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="quiet-card rounded-3xl p-8 text-center text-sm font-bold text-slate-500">
              لا توجد أقساط في هذا التصنيف.
            </div>
          ) : (
            filtered.map((inst) => {
              const cust = customers.find((c) => c.id === inst.customerId);
              const isOverdue = inst.status === 'remaining' && inst.dueDate < today;
              const isToday = inst.status === 'remaining' && inst.dueDate === today;

              return (
                <div
                  key={inst.id}
                  className={`rounded-3xl border p-4 shadow-sm ${
                    isOverdue
                      ? 'debt-due-card border-red-300 bg-[#FFF5F5]'
                      : isToday
                        ? 'installment-due-card border-amber-300 bg-[#FFFBEB]'
                        : 'border-[#DBEAFE] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenCustomerProfile(inst.customerId)}
                      className="flex min-w-0 items-center gap-3 text-right"
                    >
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${
                          isOverdue
                            ? 'bg-gradient-to-br from-[#EF4444] to-[#B91C1C]'
                            : isToday
                              ? 'bg-gradient-to-br from-[#F59E0B] to-[#D97706]'
                              : inst.status === 'paid'
                                ? 'bg-gradient-to-br from-[#22C55E] to-[#15803D]'
                                : 'bg-gradient-to-br from-[#3B82F6] to-[#0D47A1]'
                        }`}
                      >
                        {getInitials(cust?.name ?? 'ز')}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-extrabold text-[#071633] sm:text-base">
                            {cust?.name ?? 'زبون'}
                          </span>
                          {isOverdue && (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-[#EF4444] px-2 py-0.5 text-[10px] font-extrabold text-white">
                              <AlertTriangle className="h-3 w-3" /> متأخر
                            </span>
                          )}
                          {isToday && (
                            <span className="rounded-xl bg-[#D97706] px-2 py-0.5 text-[10px] font-extrabold text-white">
                              مستحق اليوم
                            </span>
                          )}
                          {inst.status === 'paid' && (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-extrabold text-[#15803D]">
                              <CheckCircle2 className="h-3 w-3" /> مدفوع
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-slate-500">
                          الاستحقاق: {inst.dueDate}
                          {inst.notes ? ` · ${inst.notes}` : ''}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-base font-extrabold text-[#071633] tabular-nums">
                        {formatAmount(inst.amount, inst.currency)}
                      </span>
                      {inst.status === 'remaining' && (
                        <button
                          type="button"
                          onClick={() => onMarkPaid(inst.id)}
                          className="m3-expressive-btn min-h-[38px] rounded-xl bg-[#16A34A] px-3.5 text-xs font-extrabold text-white"
                        >
                          تأكيد الدفع
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add Installment Floating Button */}
      <button
        type="button"
        onClick={() => setAddOpen(true)}
        className="m3-expressive-btn fixed bottom-5 left-5 z-30 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-gradient-to-l from-[#FACC15] to-[#EAB308] px-5 text-sm font-extrabold text-[#071633] shadow-xl"
      >
        <Plus className="h-5 w-5" />
        <span>إضافة قسط</span>
      </button>

      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAdd}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-md space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h3 className="text-lg font-extrabold text-[#071633]">جدولة قسط جديد</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="rounded-xl bg-[#FFFBEB] p-2.5 text-[11px] font-bold text-[#92400E]">
              جدولة القسط تاريخ استحقاق فقط ولا تؤثر في الكشف أو الرصيد حتى يُسدد فعلاً. يجب ربط كل قسط بفاتورة آجلة معتمدة.
            </p>
            <select
              value={custId}
              onChange={(e) => {
                setCustId(e.target.value);
                setInvoiceId('');
                setAmount('');
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm font-bold outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              required
              value={invoiceId}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                const found = openCreditInvoices.find((i) => i.id === e.target.value);
                if (found) {
                  setCurrency(found.currency);
                  setAmount(String(Math.max(0, found.amount - found.paidAmount)));
                }
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none"
            >
              <option value="">— اختر الفاتورة الآجلة (إلزامي) —</option>
              {openCreditInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  فاتورة #{inv.invoiceNumber} — متبقي{' '}
                  {formatAmount(inv.amount - inv.paidAmount, inv.currency)}
                </option>
              ))}
            </select>
            {openCreditInvoices.length === 0 && (
              <p className="text-[11px] font-bold text-[#B91C1C]">
                لا توجد فواتير آجلة معتمدة مفتوحة لهذا الزبون.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                dir="ltr"
                required
                min={1}
                placeholder="مبلغ القسط"
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm font-bold outline-none"
              />
              <select
                value={currency}
                disabled={Boolean(invoiceId)}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none disabled:bg-slate-100"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات (اختياري)"
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={!invoiceId || Number(amount) <= 0}
              className="min-h-[46px] w-full rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white disabled:opacity-50"
            >
              حفظ موعد القسط
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
