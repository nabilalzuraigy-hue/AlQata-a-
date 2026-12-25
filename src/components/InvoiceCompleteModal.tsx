import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { CatalogItem, Invoice, InvoiceItemLine } from '../types';
import { formatAmount, uid } from '../utils/format';

interface InvoiceCompleteModalProps {
  invoice: Invoice | null;
  items: CatalogItem[];
  customerName: string;
  onClose: () => void;
  onSaveItems: (invoice: Invoice) => void;
}

export function InvoiceCompleteModal({
  invoice,
  items,
  customerName,
  onClose,
  onSaveItems,
}: InvoiceCompleteModalProps) {
  const [lines, setLines] = useState<InvoiceItemLine[]>(invoice?.items ?? []);
  const [pickItemId, setPickItemId] = useState(items[0]?.id ?? '');
  const [pickQty, setPickQty] = useState('1');
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [zoomOpen, setZoomOpen] = useState(false);

  if (!invoice) return null;

  const linesTotal = lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const hasMismatch =
    lines.length > 0 && Math.abs(linesTotal - invoice.amount) > 0.01;

  const addFromInventory = () => {
    const cat = items.find((i) => i.id === pickItemId);
    if (!cat) return;
    const qty = Math.max(1, Number(pickQty) || 1);
    setLines((prev) => {
      const existing = prev.find((l) => l.catalogItemId === cat.id);
      if (existing) {
        return prev.map((l) =>
          l.catalogItemId === cat.id ? { ...l, quantity: l.quantity + qty } : l,
        );
      }
      return [
        ...prev,
        {
          id: uid('il'),
          catalogItemId: cat.id,
          name: cat.name,
          unit: cat.unit,
          quantity: qty,
          unitPrice: cat.price,
          currency: invoice.currency,
        },
      ];
    });
  };

  const addCustom = () => {
    if (!customName.trim()) return;
    const qty = Math.max(1, Number(customQty) || 1);
    const unitPrice = Math.max(0, Number(customPrice) || 0);
    setLines((prev) => [
      ...prev,
      {
        id: uid('il'),
        name: customName.trim(),
        unit: 'حبة',
        quantity: qty,
        unitPrice,
        currency: invoice.currency,
      },
    ]);
    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
  };

  const handleSave = () => {
    const updated: Invoice = {
      ...invoice,
      items: lines,
      status: lines.length > 0 ? 'complete' : 'incomplete_items',
    };
    onSaveItems(updated);
    onClose();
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
        <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#DBEAFE] pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#071633]">
              إكمال وتعديل أصناف الفاتورة #{invoice.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-600">
              {customerName} · مبلغ الفاتورة:{' '}
              <strong className="font-mono text-[#0D47A1]">
                {formatAmount(invoice.amount, invoice.currency)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Zoomable Uploaded Photo */}
        {invoice.imageDataUrl && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-3">
            <div className="flex items-center gap-3">
              <img
                src={invoice.imageDataUrl}
                alt="صورة الفاتورة"
                className="h-14 w-20 rounded-xl border border-[#BFDBFE] object-cover"
              />
              <span className="text-xs font-bold text-[#0D47A1]">
                صورة الفاتورة المرفوعة
              </span>
            </div>
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#0D47A1] px-3 py-1.5 text-xs font-bold text-white"
            >
              <ZoomIn className="h-4 w-4" /> تكبير
            </button>
          </div>
        )}

        {/* Pick from Inventory */}
        <div className="space-y-2 rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-3.5">
          <div className="text-xs font-extrabold text-[#0D47A1]">
            اختيار صنف من المخزون (يُخصم تلقائياً مرة واحدة فقط)
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={pickItemId}
              onChange={(e) => setPickItemId(e.target.value)}
              className="min-h-[40px] flex-1 rounded-xl border border-[#BFDBFE] bg-white px-2.5 text-xs font-semibold outline-none"
            >
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} — {formatAmount(it.price, it.currency)} (متوفر: {it.stockQty})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={pickQty}
              onChange={(e) => setPickQty(e.target.value)}
              dir="ltr"
              className="min-h-[40px] w-16 rounded-xl border border-[#BFDBFE] bg-white px-2 text-center font-mono text-xs font-bold outline-none"
            />
            <button
              type="button"
              onClick={addFromInventory}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#0D47A1] px-3.5 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> إضافة
            </button>
          </div>
        </div>

        {/* Custom Non-Inventory Item */}
        <div className="mt-3 space-y-2 rounded-2xl border border-amber-200 bg-[#FFFBEB] p-3.5">
          <div className="text-xs font-extrabold text-[#92400E]">
            أو إضافة بند مخصص خارج المخزون (خدمة / تركيب / صنف خاص)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="اسم الصنف أو الخدمة"
              className="min-h-[38px] rounded-xl border border-amber-200 bg-white px-2.5 text-xs outline-none sm:col-span-6"
            />
            <input
              type="number"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              dir="ltr"
              placeholder="السعر"
              className="min-h-[38px] rounded-xl border border-amber-200 bg-white px-2.5 font-mono text-xs outline-none sm:col-span-3"
            />
            <input
              type="number"
              min={1}
              value={customQty}
              onChange={(e) => setCustomQty(e.target.value)}
              dir="ltr"
              placeholder="الكمية"
              className="min-h-[38px] rounded-xl border border-amber-200 bg-white px-2 font-mono text-xs outline-none sm:col-span-1"
            />
            <button
              type="button"
              onClick={addCustom}
              className="min-h-[38px] rounded-xl bg-[#EAB308] text-xs font-extrabold text-[#071633] sm:col-span-2"
            >
              إدراج
            </button>
          </div>
        </div>

        {/* Lines Table */}
        <div className="mt-4 space-y-2">
          {lines.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs font-semibold text-slate-500">
              لم تتم إضافة أصناف بعد — ستبقى الفاتورة بحالة «ناقص الأصناف».
            </p>
          ) : (
            lines.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-white px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-extrabold text-[#071633]">
                    {l.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {l.catalogItemId ? 'مرتبط بالمخزون' : 'بند مخصص'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={l.quantity}
                    onChange={(e) => {
                      const next = Math.max(1, Number(e.target.value) || 1);
                      setLines((p) =>
                        p.map((x) => (x.id === l.id ? { ...x, quantity: next } : x)),
                      );
                    }}
                    dir="ltr"
                    className="min-h-[34px] w-14 rounded-lg border border-[#BFDBFE] px-1 text-center font-mono text-xs font-bold"
                  />
                  <span className="text-xs text-slate-400">×</span>
                  <input
                    type="number"
                    min={0}
                    value={l.unitPrice}
                    onChange={(e) => {
                      const next = Math.max(0, Number(e.target.value) || 0);
                      setLines((p) =>
                        p.map((x) => (x.id === l.id ? { ...x, unitPrice: next } : x)),
                      );
                    }}
                    dir="ltr"
                    className="min-h-[34px] w-24 rounded-lg border border-[#BFDBFE] px-2 text-center font-mono text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setLines((p) => p.filter((x) => x.id !== l.id))}
                    className="text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Summary & Non-Blocking Mismatch Warning */}
        <div className="mt-4 space-y-2 rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-3.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-600">مجموع الأصناف</span>
            <span className="font-mono text-base font-extrabold text-[#0D47A1]">
              {formatAmount(linesTotal, invoice.currency)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-600">مبلغ الفاتورة المسجل</span>
            <span className="font-mono text-base font-extrabold text-[#071633]">
              {formatAmount(invoice.amount, invoice.currency)}
            </span>
          </div>

          {hasMismatch ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-[#FEF9C3] p-2.5 text-xs font-bold text-[#854D0E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
              <span>
                يوجد فرق بقيمة{' '}
                {formatAmount(Math.abs(linesTotal - invoice.amount), invoice.currency)} — لن
                يُمنع الحفظ ولكن سيظهر تنبيه للمراجعة.
              </span>
            </div>
          ) : lines.length > 0 ? (
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
              <CheckCircle2 className="h-4 w-4" />
              <span>إجمالي الأصناف مطابق تماماً لمبلغ الفاتورة</span>
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="m3-expressive-btn flex-1 min-h-[48px] rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white shadow-md"
          >
            حفظ الأصناف وتحديث المخزون (بالفارق فقط)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-2xl border border-[#DBEAFE] px-4 text-sm font-bold text-slate-600"
          >
            إلغاء
          </button>
        </div>
      </div>

      {zoomOpen && invoice.imageDataUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <img
            src={invoice.imageDataUrl}
            alt="صورة الفاتورة مكبرة"
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
