import { useEffect, useState } from 'react';
import {
  FileImage,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCIES } from '../constants';
import {
  CatalogItem,
  Currency,
  Customer,
  Guarantor,
  Invoice,
  InvoiceItemLine,
} from '../types';
import {
  formatAmount,
  generateNextInvoiceNumber,
  todayIsoDate,
  uid,
} from '../utils/format';

interface ManualInvoiceModalProps {
  open: boolean;
  customers: Customer[];
  items: CatalogItem[];
  existingInvoiceNumbers?: string[];
  initialCustomerId?: string;
  initialPaymentType?: 'cash' | 'credit';
  onClose: () => void;
  onSaveCustomerInline: (customer: Customer) => void;
  onSaveInvoice: (
    invoice: Invoice,
    createInstallmentDueDate?: string,
    asDraft?: boolean,
  ) => void;
}

export function ManualInvoiceModal({
  open,
  customers,
  items,
  existingInvoiceNumbers = [],
  initialCustomerId,
  initialPaymentType = 'credit',
  onClose,
  onSaveCustomerInline,
  onSaveInvoice,
}: ManualInvoiceModalProps) {
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>('existing');
  const [customerId, setCustomerId] = useState(
    initialCustomerId ?? customers[0]?.id ?? '',
  );
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');

  const [invoiceNumber, setInvoiceNumber] = useState(() =>
    generateNextInvoiceNumber(existingInvoiceNumbers),
  );
  const [date, setDate] = useState(todayIsoDate());
  const [currency, setCurrency] = useState<Currency>('YER');
  const [amount, setAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [paymentType, setPaymentType] = useState<'cash' | 'credit'>(
    initialPaymentType,
  );
  const [notes, setNotes] = useState('');
  const [invoiceImage, setInvoiceImage] = useState<string | undefined>(undefined);
  const [dueDate, setDueDate] = useState('');

  // Optional instant item lines (if empty, saves as incomplete_items & defers stock deduction!)
  const [lines, setLines] = useState<InvoiceItemLine[]>([]);
  const [pickItemId, setPickItemId] = useState(items[0]?.id ?? '');
  const [pickQty, setPickQty] = useState('1');

  // Guarantee (credit invoices only)
  const [guaranteeType, setGuaranteeType] = useState('ضمانة تجارية موقعة');
  const [guarantors, setGuarantors] = useState<Guarantor[]>([
    { id: uid('g'), name: '', phone: '' },
  ]);
  const [guaranteeImage, setGuaranteeImage] = useState<string | undefined>(
    undefined,
  );

  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setCustomerMode('existing');
    setCustomerId(initialCustomerId ?? customers[0]?.id ?? '');
    setNewName('');
    setNewPhone('');
    setNewAddress('');
    setInvoiceNumber(generateNextInvoiceNumber(existingInvoiceNumbers));
    setDate(todayIsoDate());
    setAmount('');
    setPaidAmount('0');
    setPaymentType(initialPaymentType);
    setNotes('');
    setInvoiceImage(undefined);
    setDueDate('');
    setLines([]);
    setPickItemId(items[0]?.id ?? '');
    setPickQty('1');
    setGuaranteeType('ضمانة تجارية موقعة');
    setGuarantors([{ id: uid('g'), name: '', phone: '' }]);
    setGuaranteeImage(undefined);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCustomerId, initialPaymentType]);

  if (!open) return null;

  const readImageFile = (
    file: File | undefined,
    cb: (dataUrl: string) => void,
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addLineFromCatalog = () => {
    const cat = items.find((i) => i.id === pickItemId);
    const qty = Math.max(1, Number(pickQty) || 1);
    if (!cat) return;
    setLines((prev) => [
      ...prev,
      {
        id: uid('il'),
        catalogItemId: cat.id,
        name: cat.name,
        unit: cat.unit,
        quantity: qty,
        unitPrice: cat.price,
        currency: cat.currency,
      },
    ]);
  };

  const linesTotal = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const numericAmount = Number(amount) || 0;
  const numericPaid =
    paymentType === 'cash'
      ? numericAmount
      : Math.max(0, Math.min(numericAmount, Number(paidAmount) || 0));

  const submitWithMode = (asDraft: boolean) => {
    setError('');

    let targetCustId = customerId;
    if (customerMode === 'new') {
      if (!newName.trim() || !newPhone.trim()) {
        setError('أدخل اسم الزبون الجديد ورقم جواله.');
        return;
      }
      const created: Customer = {
        id: uid('cust'),
        code: `C-${Math.floor(1100 + Math.random() * 880)}`,
        name: newName.trim(),
        phone: newPhone.trim(),
        address: newAddress.trim(),
        notes: 'مضاف عبر رفع فاتورة',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastVisit: 'اليوم',
      };
      onSaveCustomerInline(created);
      targetCustId = created.id;
    } else if (!targetCustId) {
      setError('اختر زبوناً أو أضف زبوناً جديداً.');
      return;
    }

    if (numericAmount <= 0) {
      setError('أدخل مبلغ الفاتورة الصحيح.');
      return;
    }

    const cleanGuarantors = guarantors.filter((g) => g.name.trim());
    const hasItems = lines.length > 0;
    const invoice: Invoice = {
      id: uid('inv'),
      invoiceNumber:
        invoiceNumber.trim() || generateNextInvoiceNumber(existingInvoiceNumbers),
      customerId: targetCustId,
      date: date || todayIsoDate(),
      amount: numericAmount,
      paidAmount: asDraft ? 0 : numericPaid,
      currency,
      paymentType,
      source: hasItems ? 'instant' : 'manual_upload',
      imageDataUrl: invoiceImage,
      status: hasItems ? 'complete' : 'incomplete_items',
      docStatus: asDraft ? 'draft' : 'approved',
      items: lines,
      stockDeductedMap: {}, // App.tsx computes delta deduction cleanly once!
      guarantee:
        paymentType === 'credit'
          ? {
              type: guaranteeType.trim() || 'ضمانة تجارية',
              guarantors: cleanGuarantors,
              imageDataUrl: guaranteeImage,
              active: !asDraft && numericAmount - numericPaid > 0,
            }
          : undefined,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    onSaveInvoice(
      invoice,
      !asDraft && paymentType === 'credit' && dueDate ? dueDate : undefined,
      asDraft,
    );
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitWithMode(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[3px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="page-expand-in max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 text-slate-900 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#DBEAFE] pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#071633]">
              رفع فاتورة يدوية / قيد فوري
            </h2>
            <p className="text-xs text-slate-600">
              يمكن حفظ صورة الفاتورة فوراً وإكمال أصنافها لاحقاً دون تعطيل العمل أو خصم المخزون مسبقاً
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Selection */}
          <div className="rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0D47A1]">الزبون</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setCustomerMode('existing')}
                  className={`rounded-xl px-3 py-1 text-[11px] font-bold ${
                    customerMode === 'existing'
                      ? 'bg-[#0D47A1] text-white'
                      : 'bg-white text-slate-700 border border-[#DBEAFE]'
                  }`}
                >
                  زبون موجود
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode('new')}
                  className={`rounded-xl px-3 py-1 text-[11px] font-bold ${
                    customerMode === 'new'
                      ? 'bg-[#EAB308] text-[#071633]'
                      : 'bg-white text-slate-700 border border-[#DBEAFE]'
                  }`}
                >
                  + زبون جديد
                </button>
              </div>
            </div>

            {customerMode === 'existing' ? (
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm font-semibold outline-none"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="اسم الزبون الجديد *"
                  className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
                />
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  dir="ltr"
                  placeholder="رقم الجوال *"
                  className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 font-mono text-sm outline-none"
                />
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="العنوان"
                  className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none sm:col-span-2"
                />
              </div>
            )}
          </div>

          {/* Core Invoice Info */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-bold text-slate-600">رقم الفاتورة</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                dir="ltr"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600">التاريخ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-[11px] font-bold text-slate-600">العملة</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm font-bold outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment Type Toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentType('cash')}
              className={`min-h-[44px] rounded-2xl border text-sm font-extrabold ${
                paymentType === 'cash'
                  ? 'border-[#16A34A] bg-[#DCFCE7] text-[#14532D]'
                  : 'border-[#DBEAFE] bg-white text-slate-600'
              }`}
            >
              نقداً (مسددة بالكامل)
            </button>
            <button
              type="button"
              onClick={() => setPaymentType('credit')}
              className={`min-h-[44px] rounded-2xl border text-sm font-extrabold ${
                paymentType === 'credit'
                  ? 'border-[#EAB308] bg-[#FEF9C3] text-[#713F12]'
                  : 'border-[#DBEAFE] bg-white text-slate-600'
              }`}
            >
              آجل (دين + ضمان)
            </button>
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-bold text-slate-600">مبلغ الفاتورة *</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                dir="ltr"
                placeholder="0"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-base font-extrabold outline-none"
              />
            </div>
            {paymentType === 'credit' && (
              <>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">الدفعة المدفوعة الآن</label>
                  <input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    dir="ltr"
                    placeholder="0"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-base font-bold text-[#15803D] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">
                    موعد القسط (تذكير فقط)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
                  />
                </div>
              </>
            )}
          </div>
          {paymentType === 'credit' && (
            <p className="rounded-xl bg-[#EFF6FF] px-3 py-2 text-[11px] font-bold text-[#0D47A1]">
              عند الاعتماد: تُقيد كامل قيمة الفاتورة كحركة مدينة، وتُسجل أي دفعة مقدمة بسند قبض مستقل كحركة دائنة. جدولة القسط تاريخ استحقاق فقط ولا تؤثر في الكشف أو الرصيد حتى يُسدد فعلاً.
            </p>
          )}

          {/* Upload Manual Invoice Photo */}
          <div className="rounded-2xl border-2 border-dashed border-[#93C5FD] bg-[#F0F7FF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0D47A1]">
                <FileImage className="h-5 w-5" />
                <span>صورة الفاتورة اليدوية (كاميرا أو معرض)</span>
              </div>
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0D47A1] px-3 text-xs font-bold text-white">
                <Upload className="h-3.5 w-3.5" />
                <span>{invoiceImage ? 'تغيير الصورة' : 'رفع صورة'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    readImageFile(e.target.files?.[0], (url) => setInvoiceImage(url))
                  }
                />
              </label>
            </div>
            {invoiceImage && (
              <div className="mt-2.5 flex items-center gap-3">
                <img
                  src={invoiceImage}
                  alt="معاينة الفاتورة"
                  className="h-16 w-20 rounded-xl border border-[#BFDBFE] object-cover"
                />
                <button
                  type="button"
                  onClick={() => setInvoiceImage(undefined)}
                  className="text-xs font-bold text-[#DC2626] underline"
                >
                  حذف الصورة
                </button>
              </div>
            )}
          </div>

          {/* Optional Items Now (if empty -> deferred incomplete_items!) */}
          <div className="rounded-2xl border border-[#DBEAFE] bg-white p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#071633]">
                أصناف الفاتورة (اختياري الآن — يمكن إكمالها لاحقاً)
              </span>
              {lines.length > 0 && (
                <span className="font-mono text-xs font-extrabold text-[#0D47A1]">
                  {formatAmount(linesTotal, currency)}
                </span>
              )}
            </div>

            {items.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <select
                  value={pickItemId}
                  onChange={(e) => setPickItemId(e.target.value)}
                  className="min-h-[38px] flex-1 rounded-xl border border-[#BFDBFE] bg-white px-2.5 text-xs font-semibold outline-none"
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} (متوفر: {it.stockQty})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={pickQty}
                  onChange={(e) => setPickQty(e.target.value)}
                  dir="ltr"
                  className="min-h-[38px] w-16 rounded-xl border border-[#BFDBFE] px-2 text-center font-mono text-xs font-bold outline-none"
                />
                <button
                  type="button"
                  onClick={addLineFromCatalog}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#E8F1FB] px-3 text-xs font-extrabold text-[#0D47A1]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  إضافة
                </button>
              </div>
            )}

            {lines.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {lines.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl bg-[#F8FBFF] px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-slate-800">
                      {l.name} × {l.quantity}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#0D47A1]">
                        {formatAmount(l.quantity * l.unitPrice, l.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLines((p) => p.filter((x) => x.id !== l.id))}
                        className="text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {numericAmount > 0 && Math.abs(linesTotal - numericAmount) > 0.01 && (
                  <p className="rounded-xl bg-[#FEF9C3] px-3 py-1.5 text-[11px] font-bold text-[#854D0E]">
                    تنبيه: مجموع الأصناف ({formatAmount(linesTotal, currency)}) يختلف عن مبلغ الفاتورة ({formatAmount(numericAmount, currency)}) — سيُحفظ مع تنبيه للمراجعة.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Guarantee Section (Credit Only) */}
          {paymentType === 'credit' && (
            <div className="space-y-3 rounded-2xl bg-gradient-to-l from-[#071633] to-[#0D2E63] p-4 text-white">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#FACC15]">
                <ShieldCheck className="h-5 w-5" />
                <span>ضمان الفاتورة الآجلة والضامنين</span>
              </div>
              <input
                type="text"
                value={guaranteeType}
                onChange={(e) => setGuaranteeType(e.target.value)}
                placeholder="نوع الضمان (مثال: سند قبض موثق + ضمانة)"
                className="min-h-[40px] w-full rounded-xl border border-sky-300/30 bg-white/10 px-3 text-xs font-semibold text-white placeholder:text-sky-200/70 outline-none"
              />

              <div className="space-y-2">
                {guarantors.map((g, idx) => (
                  <div key={g.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={g.name}
                      onChange={(e) =>
                        setGuarantors((prev) =>
                          prev.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)),
                        )
                      }
                      placeholder={`اسم الضامن ${idx + 1}`}
                      className="min-h-[38px] flex-1 rounded-xl border border-sky-300/30 bg-white/10 px-3 text-xs text-white placeholder:text-sky-200/60 outline-none"
                    />
                    <input
                      type="tel"
                      value={g.phone}
                      onChange={(e) =>
                        setGuarantors((prev) =>
                          prev.map((x) => (x.id === g.id ? { ...x, phone: e.target.value } : x)),
                        )
                      }
                      dir="ltr"
                      placeholder="جوال الضامن"
                      className="min-h-[38px] w-32 rounded-xl border border-sky-300/30 bg-white/10 px-2.5 font-mono text-xs text-white placeholder:text-sky-200/60 outline-none"
                    />
                    {guarantors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setGuarantors((p) => p.filter((x) => x.id !== g.id))}
                        className="text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setGuarantors((p) => [...p, { id: uid('g'), name: '', phone: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#FACC15]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة ضامن آخر</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-[11px] font-bold text-sky-100">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{guaranteeImage ? 'تغيير صورة الضمان' : 'رفع صورة الضمانة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      readImageFile(e.target.files?.[0], (url) => setGuaranteeImage(url))
                    }
                  />
                </label>
                {guaranteeImage && (
                  <img
                    src={guaranteeImage}
                    alt="صورة الضمان"
                    className="h-10 w-14 rounded-lg object-cover ring-1 ring-white/40"
                  />
                )}
              </div>
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات إضافية (اختياري)"
            className="min-h-[40px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
          />

          {error && <p className="text-xs font-bold text-[#DC2626]">{error}</p>}

          <div className="rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-2.5 text-[11px] font-bold text-slate-600">
            حفظها كـ <strong className="text-[#0D47A1]">مسودة</strong> يتيح تعديل الأصناف والمبلغ دون ترحيلها للكشف أو المخزون. أما <strong className="text-[#92400E]">الاعتماد</strong> فيرحّلها للكشف ويقفل مبلغها وأصنافها (ويمكن إكمال أصناف الفاتورة اليدوية الناقصة لاحقاً دون تغيير مبلغها).
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-12">
            <button
              type="button"
              onClick={() => submitWithMode(true)}
              className="m3-expressive-btn min-h-[48px] rounded-2xl border-2 border-[#0D47A1] bg-white px-4 text-xs font-extrabold text-[#0D47A1] sm:col-span-5"
            >
              حفظ كمسودة (قابل للتعديل)
            </button>
            <button
              type="submit"
              className="m3-expressive-btn min-h-[48px] rounded-2xl bg-gradient-to-l from-[#FACC15] to-[#EAB308] px-4 text-xs font-extrabold text-[#071633] shadow-lg sm:col-span-5 sm:text-sm"
            >
              {lines.length > 0
                ? 'اعتماد الفاتورة وترحيلها للكشف'
                : 'اعتماد (إكمال الأصناف لاحقاً)'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-2xl border border-[#DBEAFE] px-4 text-xs font-bold text-slate-600 sm:col-span-2"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
