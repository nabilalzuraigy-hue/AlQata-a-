import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Cable,
  Cpu,
  Download,
  FileSpreadsheet,
  Gauge,
  Grid2x2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CURRENCIES } from '../constants';
import { CatalogItem, Currency, InventoryCategoryKey } from '../types';
import { formatAmount, uid } from '../utils/format';
import {
  INVENTORY_CATEGORIES,
  ParsedInventoryRow,
  downloadInventoryTemplate,
  getCategoryLabel,
  inventoryRowToCatalogItem,
  parseInventorySpreadsheet,
} from '../utils/inventoryExcel';
import { SectorLogo } from './SectorLogo';

interface ItemsScreenProps {
  items: CatalogItem[];
  onBack: () => void;
  onSaveItem: (item: CatalogItem) => void;
  onBulkImportItems: (newItems: CatalogItem[]) => void;
  onDeleteItem: (id: string) => void;
}

function CategoryIcon({
  categoryKey,
  className,
}: {
  categoryKey: InventoryCategoryKey;
  className?: string;
}) {
  switch (categoryKey) {
    case 'panels':
      return <Sun className={className} />;
    case 'inverters':
      return <Cpu className={className} />;
    case 'pumps':
      return <Gauge className={className} />;
    case 'hybrid':
      return <Zap className={className} />;
    case 'lithium':
      return <BatteryCharging className={className} />;
    case 'cables':
      return <Cable className={className} />;
    case 'rails':
      return <Grid2x2 className={className} />;
    case 'breakers':
      return <ShieldAlert className={className} />;
    default:
      return <Wrench className={className} />;
  }
}

export function ItemsScreen({
  items,
  onBack,
  onSaveItem,
  onBulkImportItems,
  onDeleteItem,
}: ItemsScreenProps) {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<'all' | InventoryCategoryKey>('all');

  // Excel upload preview
  const [previewRows, setPreviewRows] = useState<ParsedInventoryRow[] | null>(null);
  const [uploadError, setUploadError] = useState('');

  // Add/Edit Item modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [categoryKey, setCategoryKey] = useState<InventoryCategoryKey>('panels');
  const [unit, setUnit] = useState('حبة');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<Currency>('YER');
  const [stockQty, setStockQty] = useState('10');
  const [minStock, setMinStock] = useState('5');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCat !== 'all' && it.categoryKey !== selectedCat) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.brandModel.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
      );
    });
  }, [items, search, selectedCat]);

  const inStockCount = items.filter((i) => i.stockQty > i.minStock).length;
  const lowCount = items.filter((i) => i.stockQty > 0 && i.stockQty <= i.minStock).length;
  const outCount = items.filter((i) => i.stockQty <= 0).length;

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setBrandModel('');
    setCategoryKey(selectedCat === 'all' ? 'panels' : selectedCat);
    setUnit('حبة');
    setPrice('');
    setCurrency('YER');
    setStockQty('10');
    setMinStock('5');
    setModalOpen(true);
  };

  const openEdit = (it: CatalogItem) => {
    setEditingId(it.id);
    setName(it.name);
    setBrandModel(it.brandModel);
    setCategoryKey(it.categoryKey);
    setUnit(it.unit);
    setPrice(String(it.price));
    setCurrency(it.currency);
    setStockQty(String(it.stockQty));
    setMinStock(String(it.minStock));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveItem({
      id: editingId ?? uid('item'),
      name: name.trim(),
      brandModel: brandModel.trim(),
      unit: unit.trim() || 'حبة',
      price: Math.max(0, Number(price) || 0),
      currency,
      category: getCategoryLabel(categoryKey),
      categoryKey,
      stockQty: Math.max(0, Number(stockQty) || 0),
      minStock: Math.max(0, Number(minStock) || 0),
    });
    setModalOpen(false);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    try {
      const parsed = await parseInventorySpreadsheet(file);
      if (parsed.length === 0) {
        setUploadError('الملف فارغ أو لا يحتوي على صفوف أصناف.');
        return;
      }
      setPreviewRows(parsed);
    } catch {
      setUploadError('تعذر قراءة الملف. تأكد أنه بصيغة .xlsx أو .csv صحيحة.');
    }
  };

  const confirmImport = () => {
    if (!previewRows) return;
    const valid = previewRows
      .filter((r) => !r.error)
      .map((r) => inventoryRowToCatalogItem(r, uid('item')));
    if (valid.length > 0) onBulkImportItems(valid);
    setPreviewRows(null);
  };

  return (
    <div className="sultan-canvas min-h-screen px-4 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-3xl space-y-4 pb-24">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm"
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="text-xl font-extrabold text-[#071633] sm:text-2xl">
              الأصناف والمخزون
            </h1>
            <p className="text-xs font-semibold text-slate-600">
              {items.length} صنف مسجل في المخزن
            </p>
          </div>

          <SectorLogo size={42} />
        </header>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#0D47A1]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الصنف أو الماركة..."
            className="min-h-[48px] w-full rounded-2xl border border-[#DBEAFE] bg-white pr-12 pl-4 text-sm font-semibold text-[#071633] shadow-sm outline-none focus:border-[#0D47A1]"
          />
        </div>

        {/* Dark-Navy Excel Inventory Upload Banner (Image 5) */}
        <section className="rounded-3xl bg-gradient-to-l from-[#071633] via-[#0B234D] to-[#0D47A1] p-4 text-white shadow-[0_12px_28px_rgba(7,22,51,0.28)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/20 text-[#4ADE80]">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold sm:text-base">
                  رفع ملف إكسل المخزون
                </h2>
                <p className="text-[11px] text-sky-200">
                  استيراد الأصناف والكميات والأسعار من ملف Excel أو CSV
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadInventoryTemplate}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20"
              >
                <Download className="h-3.5 w-3.5" />
                <span>قالب فارغ</span>
              </button>
              <label className="m3-expressive-btn inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#EAB308] px-3.5 text-xs font-extrabold text-[#071633]">
                <Upload className="h-3.5 w-3.5" />
                <span>رفع ملف</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
          {uploadError && (
            <p className="mt-2 rounded-xl bg-red-500/25 px-3 py-1.5 text-xs font-bold text-red-100">
              {uploadError}
            </p>
          )}
        </section>

        {/* 4×2 Category Filter Grid (Image 5) */}
        <section className="grid grid-cols-4 gap-2">
          {INVENTORY_CATEGORIES.map((cat) => {
            const active = selectedCat === cat.key;
            const count = items.filter((i) => i.categoryKey === cat.key).length;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCat(active ? 'all' : cat.key)}
                className={`m3-bento-card flex flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 text-center transition ${
                  active
                    ? 'border-[#0D47A1] bg-[#0D47A1] text-white shadow-md'
                    : 'border-[#DBEAFE] bg-white text-[#071633]'
                }`}
              >
                <CategoryIcon
                  categoryKey={cat.key}
                  className={`h-5 w-5 ${active ? 'text-[#FACC15]' : 'text-[#0D47A1]'}`}
                />
                <span className="truncate text-[11px] font-extrabold">{cat.label}</span>
                <span
                  className={`font-mono text-[10px] font-bold ${
                    active ? 'text-sky-200' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </section>

        {/* Products List */}
        <section className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className="quiet-card rounded-3xl p-8 text-center text-sm font-bold text-slate-500">
              لا توجد أصناف في هذا القسم.
            </div>
          ) : (
            filtered.map((it) => {
              const status =
                it.stockQty <= 0
                  ? { label: 'نفد', cls: 'bg-[#FEE2E2] text-[#B91C1C]' }
                  : it.stockQty <= it.minStock
                    ? { label: 'كمية محدودة', cls: 'bg-[#FEF3C7] text-[#92400E]' }
                    : { label: 'متوفر', cls: 'bg-[#DCFCE7] text-[#15803D]' };

              return (
                <div
                  key={it.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#DBEAFE] bg-white p-4 shadow-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F1FB] text-[#0D47A1]">
                      <CategoryIcon categoryKey={it.categoryKey} className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-extrabold text-[#071633] sm:text-base">
                          {it.name}
                        </h3>
                        <span
                          className={`rounded-xl px-2 py-0.5 text-[10px] font-extrabold ${status.cls}`}
                        >
                          {status.label}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {it.brandModel || it.category}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <div className="font-mono text-sm font-extrabold text-[#0D47A1] tabular-nums">
                        {formatAmount(it.price, it.currency)}
                      </div>
                      <div className="font-mono text-xs font-bold text-slate-600 tabular-nums">
                        الكمية: {it.stockQty} {it.unit}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(it)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F1FB] text-[#0D47A1]"
                        aria-label="تعديل"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(it.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-50 text-[#DC2626]"
                        aria-label="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Bottom Summary Strip (Image 5) */}
        <div className="grid grid-cols-3 gap-2 rounded-3xl border border-[#DBEAFE] bg-white p-3.5 text-center shadow-sm">
          <div>
            <div className="font-mono text-lg font-extrabold text-[#15803D]">{inStockCount}</div>
            <div className="text-[11px] font-bold text-slate-600">متوفر</div>
          </div>
          <div className="border-x border-[#DBEAFE]">
            <div className="font-mono text-lg font-extrabold text-[#D97706]">{lowCount}</div>
            <div className="text-[11px] font-bold text-slate-600">كمية محدودة</div>
          </div>
          <div>
            <div className="font-mono text-lg font-extrabold text-[#DC2626]">{outCount}</div>
            <div className="text-[11px] font-bold text-slate-600">نفد</div>
          </div>
        </div>
      </div>

      {/* Floating Add Item Button */}
      <button
        type="button"
        onClick={openAdd}
        className="m3-expressive-btn fixed bottom-5 left-5 z-30 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-gradient-to-l from-[#FACC15] to-[#EAB308] px-5 text-sm font-extrabold text-[#071633] shadow-xl"
      >
        <Plus className="h-5 w-5" />
        <span>إضافة صنف</span>
      </button>

      {/* Excel Preview Modal */}
      {previewRows && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setPreviewRows(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h3 className="text-lg font-extrabold text-[#071633]">
                معاينة ملف إكسل المخزون ({previewRows.length} صف)
              </h3>
              <button
                type="button"
                onClick={() => setPreviewRows(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#E8F1FB] text-[#0D47A1]">
                  <tr>
                    <th className="p-2">الفئة</th>
                    <th className="p-2">الصنف</th>
                    <th className="p-2">الكمية</th>
                    <th className="p-2">السعر</th>
                    <th className="p-2">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="p-2">{r.categoryLabel}</td>
                      <td className="p-2 font-bold">{r.name || '—'}</td>
                      <td className="p-2 font-mono">{r.quantity}</td>
                      <td className="p-2 font-mono">
                        {formatAmount(r.price, r.currency)}
                      </td>
                      <td className="p-2">
                        {r.error ? (
                          <span className="font-bold text-red-600">{r.error}</span>
                        ) : (
                          <span className="font-bold text-emerald-700">صالح</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={confirmImport}
                className="flex-1 min-h-[44px] rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white"
              >
                استيراد الأصناف الصالحة ({previewRows.filter((r) => !r.error).length})
              </button>
              <button
                type="button"
                onClick={() => setPreviewRows(null)}
                className="min-h-[44px] rounded-2xl border border-[#DBEAFE] px-4 text-sm font-bold text-slate-600"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-md space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h3 className="text-lg font-extrabold text-[#071633]">
                {editingId ? 'تعديل الصنف' : 'إضافة صنف جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسم الصنف *"
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <input
              type="text"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder="الماركة والموديل"
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={categoryKey}
                onChange={(e) => setCategoryKey(e.target.value as InventoryCategoryKey)}
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-2.5 text-xs font-bold outline-none"
              >
                {INVENTORY_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.fullLabel}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="الوحدة (حبة / لوح / متر)"
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] px-3 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                dir="ltr"
                placeholder="السعر"
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-slate-600">الكمية بالمخزن</label>
                <input
                  type="number"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  dir="ltr"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">حد التنبيه الأدنى</label>
                <input
                  type="number"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  dir="ltr"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white"
            >
              حفظ الصنف
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
