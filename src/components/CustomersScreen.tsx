import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  MessageCircle,
  Phone,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Customer, CustomerStatus, Currency, Invoice } from '../types';
import { formatAmount, normalizePhoneForWhatsapp, uid } from '../utils/format';
import { SectorLogo } from './SectorLogo';

interface CustomersScreenProps {
  customers: Customer[];
  invoices: Invoice[];
  onBack: () => void;
  onSaveCustomer: (customer: Customer) => void;
  onOpenCustomerProfile: (customerId: string) => void;
}

const AVATAR_GRADIENTS = [
  'from-[#3B82F6] to-[#0D47A1]',
  'from-[#10B981] to-[#047857]',
  'from-[#8B5CF6] to-[#5B21B6]',
  'from-[#F59E0B] to-[#D97706]',
  'from-[#0EA5E9] to-[#0369A1]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ز';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]} ${parts[1][0]}`;
}

const STATUS_META: Record<CustomerStatus, { label: string; badge: string }> = {
  active: { label: 'نشط', badge: 'bg-[#22C55E] text-white' },
  followup: { label: 'قيد المتابعة', badge: 'bg-[#F59E0B] text-white' },
  done: { label: 'منتهي', badge: 'bg-slate-400 text-white' },
};

export function CustomersScreen({
  customers,
  invoices,
  onBack,
  onSaveCustomer,
  onOpenCustomerProfile,
}: CustomersScreenProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | CustomerStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<CustomerStatus>('active');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });
  }, [customers, filter, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError('الاسم ورقم الجوال مطلوبان.');
      return;
    }
    const created: Customer = {
      id: uid('cust'),
      code: `C-${Math.floor(1100 + Math.random() * 880)}`,
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim(),
      status,
      createdAt: new Date().toISOString(),
      lastVisit: 'اليوم',
    };
    onSaveCustomer(created);
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setStatus('active');
    setError('');
    setModalOpen(false);
  };

  return (
    <div className="sultan-canvas min-h-screen w-full max-w-full overflow-x-hidden px-3 py-3.5 sm:px-6 sm:py-5">
      <div className="mx-auto w-full max-w-3xl space-y-3 pb-28">
        {/* Header */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm sm:h-11 sm:w-11"
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-lg font-extrabold text-[#071633] sm:text-2xl">
              أرشيف الزبائن
            </h1>
            <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">
              إجمالي الزبائن {customers.length} عميل
            </p>
          </div>

          <SectorLogo size={38} />
        </header>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0D47A1]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو الجوال..."
            className="min-h-[44px] w-full rounded-2xl border border-[#DBEAFE] bg-white pr-10 pl-3 text-sm font-semibold text-[#071633] shadow-sm outline-none focus:border-[#0D47A1]"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `الكل ${customers.length}`, dot: '' },
              { id: 'active', label: 'نشط', dot: 'bg-[#22C55E]' },
              { id: 'followup', label: 'قيد المتابعة', dot: 'bg-[#F59E0B]' },
              { id: 'done', label: 'منتهي', dot: 'bg-slate-400' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`m3-expressive-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold ${
                filter === f.id
                  ? 'bg-[#071E4A] text-white shadow'
                  : 'border border-[#DBEAFE] bg-white text-slate-700'
              }`}
            >
              {f.dot && <span className={`h-2 w-2 rounded-full ${f.dot}`} />}
              <span>{f.label}</span>
            </button>
          ))}
        </div>

        {/* Compact Horizontal Customer Cards — Zero Overlap, Natural Wrapping */}
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className="quiet-card rounded-2xl p-6 text-center text-sm font-bold text-slate-500">
              لا توجد نتائج مطابقة للبحث.
            </div>
          ) : (
            filtered.map((cust, idx) => {
              const meta = STATUS_META[cust.status];
              const grad = AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
              const custInvoices = invoices.filter((i) => i.customerId === cust.id);
              const incompleteCount = custInvoices.filter(
                (i) => i.status === 'incomplete_items',
              ).length;

              // Show top open credit debt amount per currency concisely
              const debtByCur: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
              custInvoices.forEach((inv) => {
                if (inv.paymentType === 'credit') {
                  debtByCur[inv.currency] += Math.max(0, inv.amount - inv.paidAmount);
                }
              });
              const activeDebtCurrencies = (['YER', 'SAR', 'USD'] as Currency[]).filter(
                (c) => debtByCur[c] > 0.009,
              );
              const waPhone = normalizePhoneForWhatsapp(cust.phone);

              return (
                <div
                  key={cust.id}
                  onClick={() => onOpenCustomerProfile(cust.id)}
                  className="m3-bento-card flex w-full cursor-pointer flex-col gap-2 rounded-2xl border border-[#DBEAFE] bg-white p-3 shadow-[0_4px_14px_rgba(13,71,161,0.05)] transition hover:border-[#93C5FD]"
                >
                  {/* Row 1: Avatar + Name/Status + Amount */}
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-extrabold text-white shadow-sm ${grad}`}
                    >
                      {getInitials(cust.name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="break-words text-sm font-extrabold leading-snug text-[#071633]">
                          {cust.name}
                        </h2>
                        <span
                          className={`rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        {incompleteCount > 0 && (
                          <span className="rounded-lg bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] font-extrabold text-[#92400E]">
                            ناقص الأصناف
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0D47A1]">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span dir="ltr">{cust.phone}</span>
                        </span>
                        {cust.address && (
                          <span className="break-words text-[11px] text-slate-500">
                            {cust.address}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right Actions */}
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={`tel:${cust.phone}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F1FB] text-[#0D47A1]"
                        aria-label="اتصال"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                      <a
                        href={`https://wa.me/${waPhone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]"
                        aria-label="واتساب"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>

                  {/* Row 2: Compact Balance / Invoice Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2 font-mono font-extrabold">
                      {activeDebtCurrencies.length === 0 ? (
                        <span className="font-sans font-bold text-[#15803D]">
                          مسدد كاملاً · {custInvoices.length} فواتير
                        </span>
                      ) : (
                        activeDebtCurrencies.map((c) => (
                          <span
                            key={c}
                            className="rounded-lg bg-[#FEF2F2] px-2 py-0.5 text-[#B91C1C] tabular-nums"
                          >
                            عليه: {formatAmount(debtByCur[c], c)}
                          </span>
                        ))
                      )}
                    </div>
                    <span className="inline-flex items-center gap-0.5 font-extrabold text-[#0D47A1]">
                      فتح الملف
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Sticky Safe Area Bar for + Add Customer (NEVER overlaps any card!) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DBEAFE] bg-white/95 px-3 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl justify-end">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="m3-expressive-btn inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#FACC15] to-[#EAB308] px-5 text-sm font-extrabold text-[#071633] shadow-md sm:w-auto"
          >
            <Plus className="h-5 w-5" />
            <span>إضافة زبون</span>
          </button>
        </div>
      </div>

      {/* Add Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-md space-y-3.5 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h2 className="text-lg font-extrabold text-[#071633]">
                إضافة زبون جديد
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="الاسم الكامل *"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              dir="ltr"
              placeholder="رقم الجوال *"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
            />
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="المدينة / العنوان"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CustomerStatus)}
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm font-bold outline-none"
            >
              <option value="active">نشط</option>
              <option value="followup">قيد المتابعة</option>
              <option value="done">منتهي</option>
            </select>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات (اختياري)"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            {error && <p className="text-xs font-bold text-[#DC2626]">{error}</p>}
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white"
            >
              حفظ الزبون
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
