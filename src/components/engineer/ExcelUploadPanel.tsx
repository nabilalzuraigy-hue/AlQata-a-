import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { EXCEL_COLUMNS, EXCEL_COLUMNS_COMPACT, WEG_FIXED_NOTE } from '../../constants';
import { BrandProfile, InverterType, ParameterRow, ParameterSheetVersion } from '../../types';
import {
  DetectedExcelFormat,
  downloadBlankCompactExcelTemplate,
  downloadBlankCsvTemplate,
  downloadBlankExcelTemplate,
  exportSheetToExcel,
  exportSheetToJson,
  parseParameterSpreadsheet,
  validateParameterRows,
} from '../../utils/excel';
import { formatDateTime } from '../../utils/format';
import { formatRegisterHex, parseModbusRegisterAddress } from '../../utils/modbus';

interface ExcelUploadPanelProps {
  inverterTypes: InverterType[];
  brandProfiles: BrandProfile[];
  engineerName: string;
  onSaveSheetVersion: (
    brandProfileId: string,
    newVersion: ParameterSheetVersion,
  ) => void;
  onRestoreVersion: (brandProfileId: string, versionNumber: number) => void;
}

export function ExcelUploadPanel({
  inverterTypes,
  brandProfiles,
  engineerName,
  onSaveSheetVersion,
  onRestoreVersion,
}: ExcelUploadPanelProps) {
  const [selectedTypeId, setSelectedTypeId] = useState(inverterTypes[0]?.id ?? 'pump_vfd');
  const matchingProfiles = brandProfiles.filter((b) => b.typeId === selectedTypeId);
  const [selectedProfileId, setSelectedProfileId] = useState(matchingProfiles[0]?.id ?? '');
  const activeProfile =
    brandProfiles.find((b) => b.id === selectedProfileId && b.typeId === selectedTypeId) ??
    matchingProfiles[0] ??
    null;

  const [fileName, setFileName] = useState('');
  const [headersValid, setHeadersValid] = useState<boolean | null>(null);
  const [detectedFormat, setDetectedFormat] = useState<DetectedExcelFormat>('unknown');
  const [confirmCompactVerified, setConfirmCompactVerified] = useState(false);
  const [foundHeaders, setFoundHeaders] = useState<string[]>([]);
  const [rawParsedRows, setRawParsedRows] = useState<ParameterRow[]>([]);
  const [previewRows, setPreviewRows] = useState<ParameterRow[]>([]);
  const [totalErrors, setTotalErrors] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetPreview = () => {
    setRawParsedRows([]);
    setPreviewRows([]);
    setHeadersValid(null);
    setDetectedFormat('unknown');
    setConfirmCompactVerified(false);
    setTotalErrors(0);
    setFileName('');
  };

  const handleTypeChange = (nextTypeId: string) => {
    setSelectedTypeId(nextTypeId);
    const first = brandProfiles.find((b) => b.typeId === nextTypeId);
    setSelectedProfileId(first?.id ?? '');
    resetPreview();
    setStatusMessage('');
  };

  const runValidation = (
    rows: ParameterRow[],
    format: DetectedExcelFormat,
    verifiedCheck: boolean,
  ) => {
    const { validatedRows, totalErrors: errs } = validateParameterRows(rows, {
      format,
      confirmedCompactVerified: verifiedCheck,
    });
    setPreviewRows(validatedRows);
    setTotalErrors(errs);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage('');
    setFileName(file.name);
    setConfirmCompactVerified(false);
    try {
      const parsed = await parseParameterSpreadsheet(file);
      setHeadersValid(parsed.headersValid);
      setDetectedFormat(parsed.format);
      setFoundHeaders(parsed.foundHeaders);
      setRawParsedRows(parsed.rows);
      runValidation(parsed.rows, parsed.format, false);
    } catch {
      setStatusMessage('تعذّر قراءة الملف. تأكد أنه ملف Excel (.xlsx) أو CSV صحيح.');
      setPreviewRows([]);
      setRawParsedRows([]);
    }
    e.target.value = '';
  };

  const handleToggleCompactVerified = (checked: boolean) => {
    setConfirmCompactVerified(checked);
    if (rawParsedRows.length > 0) {
      runValidation(rawParsedRows, detectedFormat, checked);
    }
  };

  const handleApproveAndSave = () => {
    if (!activeProfile) return;
    if (!headersValid) {
      setStatusMessage('أعمدة الملف غير مطابقة لأي من القالبين المعتمدين (9 أعمدة أو 16 عموداً).');
      return;
    }
    if (previewRows.length === 0) {
      setStatusMessage('الكشف فارغ لا يحتوي على أي صفوف.');
      return;
    }
    if (totalErrors > 0) {
      setStatusMessage('لا يمكن اعتماد الكشف لوجود صفوف بها أخطاء باللون الأحمر. صحّحها أولاً.');
      return;
    }

    const nextVerNum =
      activeProfile.versions.length > 0
        ? Math.max(...activeProfile.versions.map((v) => v.version)) + 1
        : 1;

    const newVersion: ParameterSheetVersion = {
      version: nextVerNum,
      uploadedBy: engineerName || 'المهندس',
      uploadedAt: new Date().toISOString(),
      fileName: fileName || `${activeProfile.brand}_${activeProfile.model}_v${nextVerNum}.xlsx`,
      rows: previewRows.map(({ errors: _e, ...rest }) => rest),
    };

    onSaveSheetVersion(activeProfile.id, newVersion);
    setStatusMessage(
      `تم اعتماد وحفظ الكشف للماركة ${activeProfile.brand} - ${activeProfile.model} بنجاح (النسخة v${nextVerNum}) ومزامنته مع خادم البوابات.`,
    );
    resetPreview();
  };

  const activeVersionObj = activeProfile?.versions.find(
    (v) => v.version === activeProfile.activeVersion,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#0D47A1]">
              <FileSpreadsheet className="h-5 w-5" />
              <span>رفع كشف باراميترز ماركة (ديناميكي Modbus)</span>
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              القاعدة الأساسية: لا تُخترع أرقام Modbus أبداً ولا تُنسخ تلقائياً. أي ماركة بلا كشف مرفوع ومتحقق منه تبقى فارغة ولا تعمل.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadBlankCompactExcelTemplate}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0D47A1] bg-[#0D47A1] px-4 text-xs font-bold text-white hover:bg-[#1565C0] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>قالب IIoT المختصر (9 أعمدة)</span>
            </button>
            <button
              type="button"
              onClick={downloadBlankExcelTemplate}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0D47A1] bg-[#E8F1FB] px-4 text-xs font-bold text-[#0D47A1] hover:bg-[#0D47A1] hover:text-white whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>القالب الكامل (16 عموداً)</span>
            </button>
            <button
              type="button"
              onClick={downloadBlankCsvTemplate}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#BFDBFE] bg-white px-4 text-xs font-bold text-[#0D47A1] hover:bg-[#F8FBFF] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Supported Column Formats Reference */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-3">
            <div className="text-xs font-bold text-[#0D47A1]">
              الصيغة المختصرة (9 أعمدة — Hex أو Decimal):
            </div>
            <div dir="ltr" className="mt-1 font-mono text-[11px] leading-relaxed text-slate-700 break-words">
              {EXCEL_COLUMNS_COMPACT.join(', ')}
            </div>
          </div>
          <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-3">
            <div className="text-xs font-bold text-[#0D47A1]">
              الصيغة الكاملة (16 عموداً — مع الحدود والقيم المسموحة):
            </div>
            <div dir="ltr" className="mt-1 font-mono text-[11px] leading-relaxed text-slate-700 break-words">
              {EXCEL_COLUMNS.join(', ')}
            </div>
          </div>
        </div>

        {/* Type / Brand / Model selector */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              نوع الانفرتر أو الجهاز *
            </label>
            <select
              value={selectedTypeId}
              onChange={(e) => handleTypeChange(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            >
              {inverterTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              الماركة والموديل *
            </label>
            <select
              value={activeProfile?.id ?? ''}
              onChange={(e) => {
                setSelectedProfileId(e.target.value);
                resetPreview();
              }}
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm outline-none"
            >
              {matchingProfiles.length === 0 && (
                <option value="">لا توجد ماركات مضافة لهذا النوع — أضفها أولاً</option>
              )}
              {matchingProfiles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brand} — {b.model}{' '}
                  {b.activeVersion ? `(نسخة v${b.activeVersion})` : '(فارغة - بدون كشف)'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeProfile?.isWegProfile && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm font-bold text-[#B91C1C]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{WEG_FIXED_NOTE}</span>
          </div>
        )}

        {/* File Picker */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={!activeProfile}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#0D47A1] px-5 text-sm font-bold text-white hover:bg-[#1565C0] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>اختيار ملف Excel أو CSV للمعاينة والتحقق</span>
          </button>
          {fileName && (
            <span className="font-mono text-xs font-semibold text-slate-700">
              الملف: {fileName}{' '}
              {detectedFormat === 'compact9'
                ? '(صيغة 9 أعمدة)'
                : detectedFormat === 'full16'
                  ? '(صيغة 16 عموداً)'
                  : ''}
            </span>
          )}
        </div>

        {statusMessage && (
          <div
            className={`mt-4 rounded-xl border p-3 text-sm font-bold ${
              statusMessage.includes('بنجاح')
                ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {statusMessage}
          </div>
        )}

        {/* Header Validation Notice */}
        {headersValid === false && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
            <div className="font-extrabold">خطأ: أعمدة الملف غير مطابقة للقالب المختصر (9 أعمدة) أو الكامل (16 عموداً)</div>
            <div className="mt-1 font-mono text-xs" dir="ltr">
              Found: {foundHeaders.join(', ')}
            </div>
          </div>
        )}

        {/* Explicit real-device verification checkbox for compact 9-column format */}
        {detectedFormat === 'compact9' && previewRows.length > 0 && (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FEF9E7] p-3 text-xs font-bold text-[#92400E]">
            <input
              type="checkbox"
              checked={confirmCompactVerified}
              onChange={(e) => handleToggleCompactVerified(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0D47A1]"
            />
            <span>
              أؤكد بصفتي المهندس الفني أن جميع عناوين Modbus (Register_Address) ومعاملات القياس (Scale_Factor) في هذا الملف تم التحقق منها على جهاز حقيقي قبل تفعيل أوامر الكتابة.
            </span>
          </label>
        )}

        {/* Row-by-row Preview Table */}
        {previewRows.length > 0 && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] px-4 py-3">
              <div className="text-sm font-bold text-[#0D47A1]">
                معاينة الكشف قبل الحفظ — عدد الصفوف: {previewRows.length}
              </div>
              <div
                className={`text-sm font-extrabold ${
                  totalErrors > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {totalErrors > 0
                  ? `يوجد ${totalErrors} مخالفة/خطأ — راجع الصفوف المظللة بالأحمر`
                  : 'جميع الصفوف مطابقة لقواعد التحقق الإلزامية'}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#BFDBFE]">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-[#BFDBFE] bg-[#E8F1FB] font-bold text-[#0D47A1]">
                    <th className="px-2 py-2.5">#</th>
                    <th className="px-2 py-2.5">Brand / Model</th>
                    <th className="px-2 py-2.5">Parameter_Name</th>
                    <th className="px-2 py-2.5">Register (Hex / Dec)</th>
                    <th className="px-2 py-2.5">FC</th>
                    <th className="px-2 py-2.5">Data_Type</th>
                    <th className="px-2 py-2.5">Scale_Factor</th>
                    <th className="px-2 py-2.5">Unit</th>
                    <th className="px-2 py-2.5">Access</th>
                    <th className="px-2 py-2.5">نتيجة التحقق</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((r) => {
                    const hasErr = (r.errors?.length ?? 0) > 0;
                    const parsedAddr = parseModbusRegisterAddress(r.modbus_register);
                    return (
                      <tr
                        key={r.rowNumber}
                        className={`border-b border-[#E8F1FB] last:border-b-0 ${
                          hasErr ? 'bg-[#FEF2F2] text-[#7F1D1D]' : 'bg-white'
                        }`}
                      >
                        <td className="px-2 py-2 font-mono">{r.rowNumber}</td>
                        <td className="px-2 py-2 font-semibold">
                          {r.brand} / <span className="font-mono">{r.model}</span>
                        </td>
                        <td className="px-2 py-2 font-semibold">{r.parameter_name}</td>
                        <td className="px-2 py-2 font-mono font-bold" dir="ltr">
                          {parsedAddr !== null
                            ? `${formatRegisterHex(parsedAddr)} (${parsedAddr})`
                            : r.modbus_register || '(فارغ)'}
                        </td>
                        <td className="px-2 py-2 font-mono">{r.function_code || '—'}</td>
                        <td className="px-2 py-2 font-mono">{r.data_type || '—'}</td>
                        <td className="px-2 py-2 font-mono">{r.scaling || '1'}</td>
                        <td className="px-2 py-2 font-mono">{r.unit || '—'}</td>
                        <td className="px-2 py-2 font-bold">
                          {r.writable === 'نعم' ? 'Write' : 'Read'}
                        </td>
                        <td className="px-2 py-2">
                          {hasErr ? (
                            <ul className="list-inside list-disc space-y-0.5 font-bold text-[#B91C1C]">
                              {r.errors?.map((err, i) => (
                                <li key={i}>{err}</li>
                              ))}
                            </ul>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              سليم
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={totalErrors > 0 || !headersValid}
                onClick={handleApproveAndSave}
                className="min-h-[46px] rounded-xl bg-[#15803D] px-6 text-sm font-bold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-40"
              >
                اعتماد وحفظ الكشف ومزامنته مع البوابات
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Saved Versions History & Export / Restore */}
      {activeProfile && (
        <div className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[#0D47A1]">
              <History className="h-5 w-5" />
              <span>
                نسخ الكشف المحفوظة لـ {activeProfile.brand} — {activeProfile.model}
              </span>
            </h3>
            {activeVersionObj && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportSheetToExcel(
                      `${activeProfile.brand}_${activeProfile.model}_v${activeVersionObj.version}`,
                      activeVersionObj.rows,
                    )
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#E8F1FB] px-3 text-xs font-bold text-[#0D47A1] hover:bg-[#0D47A1] hover:text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تصدير Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportSheetToJson(
                      `${activeProfile.brand}_${activeProfile.model}_v${activeVersionObj.version}`,
                      {
                        profileId: activeProfile.id,
                        brand: activeProfile.brand,
                        model: activeProfile.model,
                        typeId: activeProfile.typeId,
                        version: activeVersionObj.version,
                        uploadedBy: activeVersionObj.uploadedBy,
                        uploadedAt: activeVersionObj.uploadedAt,
                        parameters: activeVersionObj.rows,
                      },
                    )
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 text-xs font-bold text-[#0D47A1] hover:bg-[#E8F1FB]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تصدير JSON للبوابة</span>
                </button>
              </div>
            )}
          </div>

          {activeProfile.versions.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[#FDE68A] bg-[#FEF9E7] p-4 text-sm font-semibold text-[#B47800]">
              هذا الملف فارغ ولم يُرفع له أي كشف باراميترز بعد. تبقى المراقبة والتحكم متوقفين لهذه الماركة حتى يرفع المهندس كشفها المعتمد.
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {[...activeProfile.versions]
                .sort((a, b) => b.version - a.version)
                .map((ver) => {
                  const isActive = ver.version === activeProfile.activeVersion;
                  return (
                    <div
                      key={ver.version}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${
                        isActive
                          ? 'border-[#15803D] bg-[#ECFDF3]'
                          : 'border-[#BFDBFE] bg-[#F8FBFF]'
                      }`}
                    >
                      <div className="text-sm">
                        <span className="font-mono font-extrabold text-[#0D47A1]">
                          v{ver.version}
                        </span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="font-bold">{ver.fileName}</span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="text-xs text-slate-600">
                          بواسطة {ver.uploadedBy} · {formatDateTime(ver.uploadedAt)} ·{' '}
                          {ver.rows.length} بارامتر
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {isActive ? (
                          <span className="text-xs font-extrabold text-[#15803D]">
                            النسخة الفعّالة حالياً
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRestoreVersion(activeProfile.id, ver.version)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#BFDBFE] bg-white px-3 text-xs font-bold text-[#0D47A1] hover:bg-[#E8F1FB]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>استرجاع هذه النسخة</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
