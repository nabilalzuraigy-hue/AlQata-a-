import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  FileImage,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CatalogItem,
  Currency,
  Customer,
  Guarantor,
  Invoice,
} from '../types';
import {
  formatAmount,
  normalizePhoneForWhatsapp,
  uid,
} from '../utils/format';
import { InvoiceCompleteModal } from './InvoiceCompleteModal';

interface CustomerProfilePageProps {
  customer: Customer;
  invoices: Invoice[];
  items: CatalogItem[];
  initialFocusInvoiceId?: string;
  onBack: () => void;
  onOpenManualInvoice: (customerId: string) => void;
  onOpenLedgerStatement: (customerId: string) => void;
  onUpdateInvoiceWithItems: (invoice: Invoice) => void;
  onRecordPayment: (invoiceId: string, amount: number) => void;
  onUpdateGuarantee: (invoiceId: string, guarantee: NonNullable<Invoice['guarantee']>) => void;
  onCancelInvoice: (invoiceId: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ز';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]} ${parts[1][0]}`;
}

export function CustomerProfilePage({
  customer,
  invoices,
  items,
  initialFocusInvoiceId,
  onBack,
  onOpenManualInvoice,
  onOpenLedgerStatement,
  onUpdateInvoiceWithItems,
  onRecordPayment,
  onUpdateGuarantee,
  onCancelInvoice,
}: CustomerProfilePageProps) {
  const [completeInv, setCompleteInv] = useState<Invoice | null>(() =>
    initialFocusInvoiceId
      ? invoices.find((i) => i.id === initialFocusInvoiceId) ?? null
      : null,
  );
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
  const [payModalInv, setPayModalInv] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');

  // Edit Guarantee Modal
  const [editGuarInv, setEditGuarInv] = useState<Invoice | null>(null);
  const [gType, setGType] = useState('');
  const [gList, setGList] = useState<Guarantor[]>([]);
  const [gImg, setGImg] = useState<string | undefined>(undefined);
  const [confirmCancelInvId, setConfirmCancelInvId] = useState<string | null>(null);

  const customerInvoices = useMemo(
    () =>
      invoices
        .filter((i) => i.customerId === customer.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [customer.id, invoices],
  );

  // Separate totals by payment type and currency (NEVER mix currencies!)
  const cashTotals = useMemo(() => {
    const map: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
    customerInvoices
      .filter((i) => i.paymentType === 'cash')
      .forEach((i) => {
        map[i.currency] += i.amount;
      });
    return map;
  }, [customerInvoices]);

  const creditRemainingTotals = useMemo(() => {
    const map: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
    customerInvoices
      .filter((i) => i.paymentType === 'credit')
      .forEach((i) => {
        map[i.currency] += Math.max(0, i.amount - i.paidAmount);
      });
    return map;
  }, [customerInvoices]);

  const activeCreditWithGuarantee = customerInvoices.filter(
    (i) => i.paymentType === 'credit' && i.amount - i.paidAmount > 0,
  );

  const primaryGuaranteeInv = activeCreditWithGuarantee[0] ?? null;

  const openEditGuarantee = (inv: Invoice) => {
    setEditGuarInv(inv);
    setGType(inv.guarantee?.type ?? 'ضمانة تجارية موقعة');
    setGList(
      inv.guarantee?.guarantors?.length
        ? [...inv.guarantee.guarantors]
        : [{ id: uid('g'), name: '', phone: '' }],
    );
    setGImg(inv.guarantee?.imageDataUrl);
  };

  const handleSaveGuarantee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGuarInv) return;
    onUpdateGuarantee(editGuarInv.id, {
      type: gType.trim() || 'ضمان تجاري',
      guarantors: gList.filter((g) => g.name.trim()),
      imageDataUrl: gImg,
      active: editGuarInv.amount - editGuarInv.paidAmount > 0,
    });
    setEditGuarInv(null);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalInv) return;
    const val = Number(payAmount);
    if (!val || val <= 0) return;
    const maxRem = Math.max(0, payModalInv.amount - payModalInv.paidAmount);
    onRecordPayment(payModalInv.id, Math.min(val, maxRem));
    setPayModalInv(null);
    setPayAmount('');
  };

  const waPhone = normalizePhoneForWhatsapp(customer.phone);

  const renderCurrencyLines = (map: Record<Currency, number>, emptyLabel: string) => {
    const entries = (['YER', 'SAR', 'USD'] as Currency[]).filter((c) => map[c] > 0);
    if (entries.length === 0) return <span className="font-mono text-lg font-extrabold">{emptyLabel}</span>;
    return (
      <div className="space-y-0.5">
        {entries.map((c) => (
          <div key={c} className="font-mono text-lg font-extrabold tabular-nums">
            {formatAmount(map[c], c)}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="sultan-canvas min-h-screen px-4 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-3xl space-y-4 pb-12">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm"
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <h1 className="text-lg font-extrabold text-[#071633] sm:text-xl">
            ملف الزبون
          </h1>

          <button
            type="button"
            onClick={() => onOpenLedgerStatement(customer.id)}
            className="m3-expressive-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[#BFDBFE] bg-white px-3 text-xs font-extrabold text-[#0D47A1] shadow-sm"
          >
            <FileText className="h-4 w-4" />
            <span>كشف حساب</span>
          </button>
        </header>

        {/* Blue Hero Customer Card (Image 4) */}
        <section className="rounded-3xl bg-gradient-to-l from-[#071E4A] via-[#0D47A1] to-[#1565C0] p-5 text-white shadow-[0_14px_30px_rgba(13,71,161,0.28)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-lg font-extrabold text-[#FACC15]">
                {getInitials(customer.name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl font-extrabold">{customer.name}</h2>
                  <span className="rounded-lg bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-100">
                    {customer.code}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-sky-100">
                  <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                    <Phone className="h-3.5 w-3.5 text-[#FACC15]" />
                    {customer.phone}
                  </span>
                  {customer.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#FACC15]" />
                      {customer.address}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={`tel:${customer.phone}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                aria-label="اتصال"
              >
                <Phone className="h-4 w-4" />
              </a>
              <a
                href={`https://wa.me/${waPhone}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#22C55E] text-white hover:bg-[#16A34A]"
                aria-label="واتساب"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        {/* Big Golden Upload Manual Invoice Button */}
        <button
          type="button"
          onClick={() => onOpenManualInvoice(customer.id)}
          className="m3-expressive-btn flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-l from-[#FACC15] to-[#EAB308] px-5 text-base font-extrabold text-[#071633] shadow-[0_10px_24px_rgba(234,179,8,0.35)]"
        >
          <Upload className="h-5 w-5" />
          <span>رفع فاتورة يدوية / قيد فوري</span>
        </button>

        {/* Cash (Green) vs Credit Remaining (Gold) Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-emerald-200 bg-gradient-to-l from-[#ECFDF5] to-white p-4 shadow-sm">
            <div className="text-xs font-extrabold text-[#047857]">
              إجمالي النقد المسدد
            </div>
            <div className="mt-1.5 text-[#065F46]">
              {renderCurrencyLines(cashTotals, '0')}
            </div>
          </div>
          <div className="rounded-3xl border border-amber-200 bg-gradient-to-l from-[#FFFBEB] to-white p-4 shadow-sm">
            <div className="text-xs font-extrabold text-[#B45309]">
              المتبقي من الآجل (الديون)
            </div>
            <div className="mt-1.5 text-[#92400E]">
              {renderCurrencyLines(creditRemainingTotals, '0')}
            </div>
          </div>
        </div>

        {/* Invoices List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#071633]">
              الفواتير ({customerInvoices.length})
            </h3>
            <span className="text-xs font-semibold text-slate-500">
              اضغط على أي فاتورة لإكمال أو تعديل الأصناف
            </span>
          </div>

          {customerInvoices.length === 0 ? (
            <div className="quiet-card rounded-3xl p-8 text-center text-sm font-bold text-slate-500">
              لا توجد فواتير مسجلة لهذا الزبون بعد.
            </div>
          ) : (
            <div className="space-y-3">
              {customerInvoices.map((inv) => {
                const rem = Math.max(0, inv.amount - inv.paidAmount);
                const itemsTotal = inv.items.reduce(
                  (s, l) => s + l.quantity * l.unitPrice,
                  0,
                );
                const hasMismatch =
                  inv.items.length > 0 && Math.abs(itemsTotal - inv.amount) > 0.01;
                const isIncomplete = inv.status === 'incomplete_items';

                return (
                  <div
                    key={inv.id}
                    className={`rounded-3xl border bg-white p-4 shadow-sm transition ${
                      isIncomplete
                        ? 'border-amber-300 bg-[#FFFDF5]'
                        : hasMismatch
                          ? 'border-amber-300'
                          : 'border-[#DBEAFE]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {inv.imageDataUrl ? (
                          <button
                            type="button"
                            onClick={() => setZoomSrc(inv.imageDataUrl ?? null)}
                            className="group relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#BFDBFE]"
                          >
                            <img
                              src={inv.imageDataUrl}
                              alt={`فاتورة ${inv.invoiceNumber}`}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white opacity-0 transition group-hover:opacity-100">
                              <ZoomIn className="h-4 w-4" />
                            </span>
                          </button>
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F1FB] text-[#0D47A1]">
                            <FileImage className="h-6 w-6" />
                          </div>
                        )}

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-extrabold text-[#071633]">
                              #{inv.invoiceNumber}
                            </span>
                            <span
                              className={`rounded-xl px-2 py-0.5 text-[10px] font-extrabold ${
                                inv.paymentType === 'cash'
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : rem > 0
                                    ? 'bg-[#FEF3C7] text-[#92400E]'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {inv.paymentType === 'cash'
                                ? 'نقد'
                                : rem > 0
                                  ? 'آجل'
                                  : 'آجل مسدد'}
                            </span>
                            {isIncomplete && (
                              <span className="inline-flex items-center gap-1 rounded-xl bg-[#EAB308] px-2 py-0.5 text-[10px] font-extrabold text-[#071633]">
                                <AlertTriangle className="h-3 w-3" />
                                ناقص الأصناف
                              </span>
                            )}
                            {hasMismatch && (
                              <span className="rounded-xl bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-extrabold text-[#B91C1C]">
                                فرق في مجموع الأصناف
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {inv.date} · {inv.items.length} أصناف مسجلة
                          </div>
                          {inv.notes && (
                            <p className="mt-1 text-xs font-semibold text-slate-600">
                              {inv.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="font-mono text-base font-extrabold text-[#071633] tabular-nums">
                          {formatAmount(inv.amount, inv.currency)}
                        </div>
                        {inv.paymentType === 'credit' && (
                          <div className="mt-0.5 font-mono text-xs font-bold text-[#B91C1C] tabular-nums">
                            المتبقي: {formatAmount(rem, inv.currency)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setCompleteInv(inv)}
                        className="m3-expressive-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0D47A1] px-3.5 text-xs font-extrabold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isIncomplete ? 'إكمال الأصناف' : 'تعديل الأصناف'}</span>
                      </button>

                      {inv.paymentType === 'credit' && rem > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPayModalInv(inv);
                              setPayAmount(String(rem));
                            }}
                            className="m3-expressive-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 text-xs font-extrabold text-white"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            <span>تسجيل دفعة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditGuarantee(inv)}
                            className="m3-expressive-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DBEAFE] bg-[#F8FBFF] px-3 text-xs font-bold text-[#0D47A1]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>الضمان</span>
                          </button>
                        </>
                      )}

                      {confirmCancelInvId === inv.id ? (
                        <div className="mr-auto flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onCancelInvoice(inv.id);
                              setConfirmCancelInvId(null);
                            }}
                            className="min-h-[34px] rounded-xl bg-[#DC2626] px-3 text-[11px] font-extrabold text-white"
                          >
                            تأكيد الإلغاء
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelInvId(null)}
                            className="min-h-[34px] rounded-xl border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-600"
                          >
                            تراجع
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelInvId(inv.id)}
                          className="mr-auto inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-red-200 bg-[#FEF2F2] px-2.5 text-[11px] font-bold text-[#B91C1C]"
                          aria-label="إلغاء الفاتورة"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>إلغاء الفاتورة</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom Dark-Navy Guarantee Card (Image 4) */}
        {primaryGuaranteeInv && (
          <section className="rounded-3xl bg-gradient-to-l from-[#071633] via-[#0B234D] to-[#0F3169] p-5 text-white shadow-[0_14px_30px_rgba(7,22,51,0.3)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-[#FACC15]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#FACC15]">
                    ضمان الفاتورة الآجلة #{primaryGuaranteeInv.invoiceNumber}
                  </h3>
                  <p className="text-xs text-sky-200">
                    {primaryGuaranteeInv.guarantee?.type || 'بانتظار توثيق نوع الضمان'} · ساري حتى سداد كامل المبلغ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openEditGuarantee(primaryGuaranteeInv)}
                className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25"
              >
                تعديل الضمان
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {(primaryGuaranteeInv.guarantee?.guarantors ?? []).length === 0 ? (
                <p className="text-xs text-sky-200">
                  لم تتم إضافة ضامنين لهذه الفاتورة بعد.
                </p>
              ) : (
                primaryGuaranteeInv.guarantee?.guarantors.map((g, idx) => (
                  <div
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200/20 bg-white/10 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-bold">
                      الضامن {idx + 1}: {g.name}
                    </span>
                    <a
                      href={`tel:${g.phone}`}
                      dir="ltr"
                      className="font-mono font-bold text-[#FACC15] underline"
                    >
                      {g.phone || '—'}
                    </a>
                  </div>
                ))
              )}
            </div>

            {primaryGuaranteeInv.guarantee?.imageDataUrl && (
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setZoomSrc(primaryGuaranteeInv.guarantee?.imageDataUrl ?? null)
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-sky-100"
                >
                  <ZoomIn className="h-4 w-4 text-[#FACC15]" />
                  <span>عرض صورة الضمانة</span>
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Complete / Edit Invoice Items Modal */}
      <InvoiceCompleteModal
        invoice={completeInv}
        items={items}
        customerName={customer.name}
        onClose={() => setCompleteInv(null)}
        onSaveItems={onUpdateInvoiceWithItems}
      />

      {/* Record Payment Modal */}
      {payModalInv && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setPayModalInv(null)}
        >
          <form
            onSubmit={handleConfirmPayment}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-sm space-y-4 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-lg font-extrabold text-[#071633]">
              تسجيل دفعة لفاتورة #{payModalInv.invoiceNumber}
            </h3>
            <p className="text-xs text-slate-600">
              المبلغ المتبقي:{' '}
              <strong className="font-mono text-[#B91C1C]">
                {formatAmount(payModalInv.amount - payModalInv.paidAmount, payModalInv.currency)}
              </strong>
            </p>
            <input
              type="number"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              dir="ltr"
              min={1}
              max={payModalInv.amount - payModalInv.paidAmount}
              className="min-h-[46px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-lg font-extrabold outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-2xl bg-[#16A34A] text-sm font-extrabold text-white"
              >
                اعتماد الدفعة
              </button>
              <button
                type="button"
                onClick={() => setPayModalInv(null)}
                className="min-h-[44px] rounded-2xl border border-[#DBEAFE] px-4 text-sm font-bold text-slate-600"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Guarantee Modal */}
      {editGuarInv && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setEditGuarInv(null)}
        >
          <form
            onSubmit={handleSaveGuarantee}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in max-h-[90vh] w-full max-w-md space-y-3.5 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#071633]">
                تعديل ضمان #{editGuarInv.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setEditGuarInv(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={gType}
              onChange={(e) => setGType(e.target.value)}
              placeholder="نوع الضمان"
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <div className="space-y-2">
              {gList.map((g, i) => (
                <div key={g.id} className="flex gap-2">
                  <input
                    type="text"
                    value={g.name}
                    onChange={(e) =>
                      setGList((prev) =>
                        prev.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)),
                      )
                    }
                    placeholder={`الضامن ${i + 1}`}
                    className="min-h-[38px] flex-1 rounded-xl border border-[#BFDBFE] px-2.5 text-xs outline-none"
                  />
                  <input
                    type="tel"
                    value={g.phone}
                    onChange={(e) =>
                      setGList((prev) =>
                        prev.map((x) => (x.id === g.id ? { ...x, phone: e.target.value } : x)),
                      )
                    }
                    dir="ltr"
                    placeholder="الجوال"
                    className="min-h-[38px] w-28 rounded-xl border border-[#BFDBFE] px-2 font-mono text-xs outline-none"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => setGList((p) => [...p, { id: uid('g'), name: '', phone: '' }])}
                className="text-xs font-bold text-[#0D47A1]"
              >
                + إضافة ضامن آخر
              </button>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#E8F1FB] px-3 py-2 text-xs font-bold text-[#0D47A1]">
              <Upload className="h-3.5 w-3.5" />
              <span>{gImg ? 'تغيير صورة الضمان' : 'رفع صورة الضمان'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setGImg(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white"
            >
              حفظ الضمان
            </button>
          </form>
        </div>
      )}

      {/* Fullscreen Image Zoom */}
      {zoomSrc && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomSrc(null)}
        >
          <img
            src={zoomSrc}
            alt="معاينة مكبرة"
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
