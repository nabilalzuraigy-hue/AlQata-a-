import { useState } from 'react';
import { AlertTriangle, Cpu, Pencil, Plus } from 'lucide-react';
import {
  BRAND_NO_AUTO_MONITORING_WARNING,
  WEG_FIXED_NOTE,
} from '../../constants';
import { BrandProfile, CommCardInfo, InverterType } from '../../types';
import { uid } from '../../utils/format';
import { CommCardFields } from '../CommCardFields';

interface TypesAndBrandsPanelProps {
  inverterTypes: InverterType[];
  brandProfiles: BrandProfile[];
  onAddType: (type: InverterType) => void;
  onSaveBrand: (brand: BrandProfile) => void;
}

export function TypesAndBrandsPanel({
  inverterTypes,
  brandProfiles,
  onAddType,
  onSaveBrand,
}: TypesAndBrandsPanelProps) {
  // Custom Type state
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeNotes, setNewTypeNotes] = useState('');
  const [newTypeProfile, setNewTypeProfile] =
    useState<InverterType['readingProfile']>('hybrid_offgrid');
  const [typeError, setTypeError] = useState('');

  // Custom / Edit Brand state
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [brandTypeId, setBrandTypeId] = useState(inverterTypes[0]?.id ?? 'pump_vfd');
  const [brandNotes, setBrandNotes] = useState('');
  const [commCard, setCommCard] = useState<CommCardInfo>({
    status: 'none',
    cardName: '',
    installed: false,
  });
  const [brandError, setBrandError] = useState('');

  const handleAddType = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTypeName.trim();
    if (!cleaned) {
      setTypeError('اكتب اسم النوع الجديد.');
      return;
    }
    const exists = inverterTypes.some(
      (t) =>
        t.label.trim().toLowerCase() === cleaned.toLowerCase() ||
        t.shortLabel.trim().toLowerCase() === cleaned.toLowerCase(),
    );
    if (exists) {
      setTypeError('هذا النوع موجود بالفعل — لا يقبل نوع مكرر.');
      return;
    }
    const id = `custom_${Date.now().toString(36)}`;
    onAddType({
      id,
      label: cleaned,
      shortLabel: cleaned,
      description: newTypeNotes.trim() || 'نوع مضاف بواسطة المهندس',
      readingProfile: newTypeProfile,
      isBuiltIn: false,
      notes: newTypeNotes.trim(),
    });
    setBrandTypeId(id);
    setNewTypeName('');
    setNewTypeNotes('');
    setTypeError('');
  };

  const resetBrandForm = () => {
    setEditingBrandId(null);
    setBrandName('');
    setBrandModel('');
    setBrandTypeId(inverterTypes[0]?.id ?? 'pump_vfd');
    setBrandNotes('');
    setCommCard({ status: 'none', cardName: '', installed: false });
    setBrandError('');
  };

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) {
      setBrandError('اسم الماركة مطلوب.');
      return;
    }
    if (!brandModel.trim()) {
      setBrandError('الموديل مطلوب.');
      return;
    }
    if (commCard.status === 'separate' && !commCard.cardName.trim()) {
      setBrandError('أدخل اسم كرت الاتصال المنفصل أولاً.');
      return;
    }
    const duplicate = brandProfiles.some(
      (b) =>
        b.id !== editingBrandId &&
        b.brand.trim().toLowerCase() === brandName.trim().toLowerCase() &&
        b.model.trim().toLowerCase() === brandModel.trim().toLowerCase() &&
        b.typeId === brandTypeId,
    );
    if (duplicate) {
      setBrandError('لا يقبل ماركة مكررة بنفس الاسم والموديل والنوع.');
      return;
    }
    const existing = editingBrandId
      ? brandProfiles.find((b) => b.id === editingBrandId)
      : null;
    const isWeg = brandName.trim().toLowerCase().includes('weg') || existing?.isWegProfile;

    onSaveBrand({
      id: editingBrandId ?? uid('brand'),
      brand: brandName.trim(),
      model: brandModel.trim(),
      typeId: brandTypeId,
      commCard,
      notes: isWeg && !brandNotes.includes('WEG بكرت اتصال منفصل')
        ? `${WEG_FIXED_NOTE}${brandNotes.trim() ? ` | ${brandNotes.trim()}` : ''}`
        : brandNotes.trim(),
      isBuiltIn: existing?.isBuiltIn ?? false,
      isWegProfile: isWeg,
      activeVersion: existing?.activeVersion ?? null,
      versions: existing?.versions ?? [],
    });
    resetBrandForm();
  };

  const startEditBrand = (b: BrandProfile) => {
    setEditingBrandId(b.id);
    setBrandName(b.brand);
    setBrandModel(b.model);
    setBrandTypeId(b.typeId);
    setBrandNotes(b.notes);
    setCommCard({ ...b.commCard });
    setBrandError('');
  };

  return (
    <div className="space-y-6">
      {/* Add Custom Inverter/Device Type */}
      <form
        onSubmit={handleAddType}
        className="rounded-2xl border border-[#BFDBFE] bg-white p-5"
      >
        <h2 className="text-lg font-extrabold text-[#0D47A1]">
          9. إضافة نوع انفرتر أو جهاز جديد
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          القائمة الثابتة تحتوي على الأنواع 1 إلى 8. هنا يمكن للمهندس إضافة نوع جديد مع منع التكرار.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              اسم النوع الجديد *
            </label>
            <input
              type="text"
              value={newTypeName}
              onChange={(e) => setNewTypeName(e.target.value)}
              placeholder="اكتب اسم النوع"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              قالب القراءات الأنسب
            </label>
            <select
              value={newTypeProfile}
              onChange={(e) =>
                setNewTypeProfile(e.target.value as InverterType['readingProfile'])
              }
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            >
              <option value="pump">مضخة وغطاس شمسي VFD</option>
              <option value="hybrid_offgrid">هايبرد / أوف جريد</option>
              <option value="ongrid">أون جريد On-Grid</option>
              <option value="basic_inverter">انفرتر عادي منزلي</option>
              <option value="mppt">منظم شحن MPPT</option>
              <option value="lithium">بطارية ليثيوم BMS</option>
              <option value="battery_other">بطارية أخرى</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              ملاحظات النوع
            </label>
            <input
              type="text"
              value={newTypeNotes}
              onChange={(e) => setNewTypeNotes(e.target.value)}
              placeholder="اختياري"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            />
          </div>
        </div>
        {typeError && <p className="mt-2 text-sm font-bold text-[#B91C1C]">{typeError}</p>}
        <button
          type="submit"
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D47A1] px-5 text-sm font-bold text-white hover:bg-[#1565C0]"
        >
          <Plus className="h-4 w-4" />
          <span>حفظ النوع في القائمة</span>
        </button>
      </form>

      {/* Add / Edit Brand & Model with Mandatory Communication Card */}
      <form
        onSubmit={handleSaveBrand}
        className="space-y-4 rounded-2xl border border-[#BFDBFE] bg-white p-5"
      >
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0D47A1]">
            <Cpu className="h-5 w-5" />
            <span>{editingBrandId ? 'تعديل ماركة وموديل' : 'إضافة ماركة وموديل جديد'}</span>
          </h2>
          <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF9E7] p-3 text-sm font-bold text-[#B47800]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{BRAND_NO_AUTO_MONITORING_WARNING}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              اسم الماركة * (يكتبه المهندس بيده)
            </label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="مثال: اسم الماركة"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              الموديل *
            </label>
            <input
              type="text"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder="مثال: رقم أو رمز الموديل"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              النوع * (من القائمة)
            </label>
            <select
              value={brandTypeId}
              onChange={(e) => setBrandTypeId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            >
              {inverterTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <CommCardFields
          value={commCard}
          onChange={setCommCard}
          isWeg={brandName.trim().toLowerCase().includes('weg')}
        />

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            ملاحظات
          </label>
          <input
            type="text"
            value={brandNotes}
            onChange={(e) => setBrandNotes(e.target.value)}
            placeholder="ملاحظات فنية عن الماركة أو الكرت"
            className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
          />
        </div>

        {brandError && <p className="text-sm font-bold text-[#B91C1C]">{brandError}</p>}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D47A1] px-5 text-sm font-bold text-white hover:bg-[#1565C0]"
          >
            <Plus className="h-4 w-4" />
            <span>{editingBrandId ? 'حفظ التعديلات' : 'حفظ الماركة والموديل'}</span>
          </button>
          {editingBrandId && (
            <button
              type="button"
              onClick={resetBrandForm}
              className="min-h-[44px] rounded-xl border border-[#BFDBFE] bg-white px-5 text-sm font-semibold text-[#0D47A1] hover:bg-[#E8F1FB]"
            >
              إلغاء التعديل
            </button>
          )}
        </div>
      </form>

      {/* Registered Brand Profiles Table */}
      <div className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
        <h3 className="text-base font-extrabold text-[#0D47A1]">
          ملفات الماركات والموديلات المسجلة ({brandProfiles.length})
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-[#BFDBFE] bg-[#F8FBFF] text-xs font-bold text-[#0D47A1]">
                <th className="px-3 py-3">الماركة والموديل</th>
                <th className="px-3 py-3">النوع</th>
                <th className="px-3 py-3">كرت الاتصال</th>
                <th className="px-3 py-3">كشف الإكسل</th>
                <th className="px-3 py-3">ملاحظات</th>
                <th className="px-3 py-3 text-left">تعديل</th>
              </tr>
            </thead>
            <tbody>
              {brandProfiles.map((b) => {
                const typeLabel =
                  inverterTypes.find((t) => t.id === b.typeId)?.shortLabel ?? b.typeId;
                return (
                  <tr key={b.id} className="border-b border-[#E8F1FB] last:border-b-0">
                    <td className="px-3 py-3 font-bold text-slate-900">
                      {b.brand} — {b.model}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700">{typeLabel}</td>
                    <td className="px-3 py-3 text-xs">
                      {b.commCard.status === 'builtin' ? (
                        <span className="font-bold text-[#15803D]">مدمج</span>
                      ) : b.commCard.status === 'separate' ? (
                        <span
                          className={`font-bold ${
                            b.commCard.installed ? 'text-[#15803D]' : 'text-[#B91C1C]'
                          }`}
                        >
                          منفصل ({b.commCard.cardName || 'RS485'}) ·{' '}
                          {b.commCard.installed ? 'مركّب' : 'غير مركّب'}
                        </span>
                      ) : (
                        <span className="text-slate-500">لم يحدد بعد</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs font-bold">
                      {b.activeVersion ? (
                        <span className="text-[#15803D]">مرفوع (v{b.activeVersion})</span>
                      ) : (
                        <span className="text-[#B47800]">فارغ (لا يعمل)</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{b.notes || '—'}</td>
                    <td className="px-3 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => startEditBrand(b)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#BFDBFE] px-2.5 text-xs font-bold text-[#0D47A1] hover:bg-[#E8F1FB]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>تعديل</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
