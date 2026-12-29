import * as XLSX from 'xlsx';
import { EXCEL_COLUMNS, EXCEL_COLUMNS_COMPACT } from '../constants';
import { ParameterRow } from '../types';
import {
  formatRegisterHex,
  normalizeDataType,
  normalizeFunctionCode,
  parseAccessToWritable,
  parseModbusRegisterAddress,
  parseScaleFactor,
} from './modbus';

function isYes(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'نعم' || v === 'yes' || v === 'true' || v === '1';
}

function isNo(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'لا' || v === 'no' || v === 'false' || v === '0';
}

export type DetectedExcelFormat = 'full16' | 'compact9' | 'unknown';

export function validateParameterRows(
  rows: ParameterRow[],
  options?: { format?: DetectedExcelFormat; confirmedCompactVerified?: boolean },
): {
  validatedRows: ParameterRow[];
  totalErrors: number;
  columnWarning?: string;
} {
  const format = options?.format ?? 'full16';
  const confirmedCompactVerified = Boolean(options?.confirmedCompactVerified);
  const registerCounts = new Map<string, number>();

  for (const row of rows) {
    const parsedAddr = parseModbusRegisterAddress(row.modbus_register);
    const regKey = parsedAddr !== null ? String(parsedAddr) : row.modbus_register.trim();
    if (regKey && regKey !== 'ضع_الرقم_هنا') {
      registerCounts.set(regKey, (registerCounts.get(regKey) ?? 0) + 1);
    }
  }

  let totalErrors = 0;

  const validatedRows = rows.map((row) => {
    const errors: string[] = [];
    const regRaw = row.modbus_register.trim();
    const isExampleRow = row.notes.includes('توضيحي') || regRaw === 'ضع_الرقم_هنا';
    const parsedAddr = parseModbusRegisterAddress(regRaw);
    const regKey = parsedAddr !== null ? String(parsedAddr) : regRaw;

    if (!row.brand.trim()) {
      errors.push('اسم الماركة (Brand) فارغ');
    }
    if (!row.model.trim()) {
      errors.push('الموديل (Model) فارغ');
    }
    if (!row.parameter_name.trim()) {
      errors.push('اسم البارامتر (Parameter_Name) فارغ');
    }

    // Rule 1: Valid Hex (0x...) or Decimal register address (0..65535)
    if (!regRaw) {
      errors.push('عنوان الريجستر (Register_Address / modbus_register) فارغ');
    } else if (!isExampleRow && parsedAddr === null) {
      errors.push(`عنوان الريجستر (${regRaw}) غير صالح — استخدم Hex مثل 0x2000 أو Decimal مثل 8192 (0..65535)`);
    }

    // Rule 2: No duplicate register in same brand & model (compares normalized numeric address!)
    if (regKey && regKey !== 'ضع_الرقم_هنا' && (registerCounts.get(regKey) ?? 0) > 1) {
      const hexLabel = parsedAddr !== null ? ` (${formatRegisterHex(parsedAddr)})` : '';
      errors.push(`عنوان الريجستر (${regRaw}${hexLabel}) مكرر في نفس الكشف`);
    }

    // Rule 3: Function_Code must be 03 (Read) or 06 (Write) when provided
    const fcRaw = row.function_code.trim();
    const normalizedFc = fcRaw && !fcRaw.includes('ضع_') ? normalizeFunctionCode(fcRaw) : null;
    if (!isExampleRow && fcRaw && normalizedFc === null) {
      errors.push(`كود الوظيفة Function_Code (${fcRaw}) غير مدعوم — المسموح 03 للقراءة أو 06 للكتابة فقط`);
    }

    // Rule 4: Data_Type must be UINT16 or INT16 when provided
    const dtRaw = row.data_type.trim();
    if (!isExampleRow && dtRaw && normalizeDataType(dtRaw) === null) {
      errors.push(`نوع البيانات Data_Type (${dtRaw}) غير مدعوم — المسموح Uint16 أو Int16 فقط`);
    }

    // Rule 5: Scale_Factor must be finite positive number
    const scaleRaw = row.scaling.trim();
    if (!isExampleRow && scaleRaw && parseScaleFactor(scaleRaw) === null) {
      errors.push(`معامل القياس Scale_Factor (${scaleRaw}) غير صالح — استخدم رقماً موجباً مثل 0.1 أو 0.01 أو 1`);
    }

    // Rule 6: Write safety & real-device verification check
    const writableYes = isYes(row.writable);
    const verifiedFlag =
      format === 'compact9' && confirmedCompactVerified
        ? 'نعم'
        : row.verified_on_real_device;
    const verifiedNo = isNo(verifiedFlag) || !verifiedFlag.trim();

    if (writableYes && verifiedNo) {
      errors.push(
        format === 'compact9'
          ? 'صف قابل للكتابة (Write): فعّل خيار تأكيد التحقق على جهاز حقيقي قبل الاعتماد'
          : 'ممنوع تفعيل الكتابة (writable=نعم) قبل التحقق على جهاز حقيقي (verified_on_real_device=نعم)',
      );
    }

    if (writableYes && format === 'full16' && !row.allowed_values.trim()) {
      errors.push('قائمة القيم المسموحة (allowed_values) فارغة لبارامتر قابل للكتابة');
    }

    if (writableYes && normalizedFc === '03') {
      errors.push('تعارض: البارامتر قابل للكتابة ولكن Function_Code هو 03 (قراءة فقط) — استخدم 06');
    }

    if (isExampleRow && writableYes) {
      errors.push('الصف التوضيحي لا يمكن أن يكون قابلاً للكتابة');
    }

    totalErrors += errors.length;
    return {
      ...row,
      verified_on_real_device:
        format === 'compact9' && confirmedCompactVerified
          ? 'نعم'
          : row.verified_on_real_device,
      errors,
    };
  });

  return { validatedRows, totalErrors };
}

export async function parseParameterSpreadsheet(file: File): Promise<{
  rows: ParameterRow[];
  headersValid: boolean;
  format: DetectedExcelFormat;
  foundHeaders: string[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  if (matrix.length === 0) {
    return { rows: [], headersValid: false, format: 'unknown', foundHeaders: [] };
  }

  const foundHeaders = matrix[0].map((h) => String(h ?? '').trim());
  const normalizedFound = foundHeaders.map((h) => h.toLowerCase());

  const matchesFull16 = EXCEL_COLUMNS.every(
    (col, idx) => (normalizedFound[idx] ?? '') === col.toLowerCase(),
  );

  // Compact 9-column header matching (supports exact order OR named columns)
  const compactIndex = (name: string): number =>
    normalizedFound.findIndex((h) => h === name.toLowerCase());
  const idxBrand = compactIndex('Brand');
  const idxModel = compactIndex('Model');
  const idxParam = compactIndex('Parameter_Name');
  const idxReg = compactIndex('Register_Address');
  const idxFc = compactIndex('Function_Code');
  const idxDt = compactIndex('Data_Type');
  const idxScale = compactIndex('Scale_Factor');
  const idxUnit = compactIndex('Unit');
  const idxAccess = compactIndex('Access');

  const matchesCompact9 =
    idxBrand >= 0 &&
    idxModel >= 0 &&
    idxParam >= 0 &&
    idxReg >= 0 &&
    idxFc >= 0 &&
    idxDt >= 0 &&
    idxScale >= 0 &&
    idxUnit >= 0 &&
    idxAccess >= 0;

  if (matchesFull16) {
    const rows: ParameterRow[] = [];
    for (let i = 1; i < matrix.length; i++) {
      const line = matrix[i];
      if (!line || line.every((cell) => String(cell ?? '').trim() === '')) continue;
      const get = (idx: number) => String(line[idx] ?? '').trim();
      rows.push({
        rowNumber: i + 1,
        brand: get(0),
        model: get(1),
        parameter_name: get(2),
        factory_name: get(3),
        unit: get(4),
        min_value: get(5),
        max_value: get(6),
        default_value: get(7),
        allowed_values: get(8),
        modbus_register: get(9),
        function_code: get(10),
        data_type: get(11),
        scaling: get(12),
        writable: get(13),
        verified_on_real_device: get(14),
        notes: get(15),
      });
    }
    return { rows, headersValid: true, format: 'full16', foundHeaders };
  }

  if (matchesCompact9) {
    const rows: ParameterRow[] = [];
    for (let i = 1; i < matrix.length; i++) {
      const line = matrix[i];
      if (!line || line.every((cell) => String(cell ?? '').trim() === '')) continue;
      const get = (idx: number) => String(line[idx] ?? '').trim();
      const accessRaw = get(idxAccess);
      const writableBool = parseAccessToWritable(accessRaw);
      const isWritable =
        writableBool !== null
          ? writableBool
          : normalizeFunctionCode(get(idxFc)) === '06';
      rows.push({
        rowNumber: i + 1,
        brand: get(idxBrand),
        model: get(idxModel),
        parameter_name: get(idxParam),
        factory_name: '',
        unit: get(idxUnit),
        min_value: '',
        max_value: '',
        default_value: '',
        allowed_values: '',
        modbus_register: get(idxReg),
        function_code: get(idxFc),
        data_type: get(idxDt),
        scaling: get(idxScale) || '1',
        writable: isWritable ? 'نعم' : 'لا',
        verified_on_real_device: 'لا',
        notes: accessRaw ? `Access: ${accessRaw}` : '',
      });
    }
    return { rows, headersValid: true, format: 'compact9', foundHeaders };
  }

  return { rows: [], headersValid: false, format: 'unknown', foundHeaders };
}

export function getBlankTemplateRows(): (string | number)[][] {
  return [
    [...EXCEL_COLUMNS],
    [
      'مثال_توضيحي_فقط',
      'MODEL_EXAMPLE',
      'التردد المطلوب (مثال فقط)',
      'FACTORY_CODE_HERE',
      'Hz',
      '40',
      '50',
      '50',
      '40,45,50',
      'ضع_الرقم_هنا',
      '06',
      'UINT16',
      '0.01',
      'لا',
      'لا',
      'صف توضيحي فقط - لا يعمل على جهاز حقيقي - رقم الريجستر يأتي من كشف المهندس بعد التحقق',
    ],
  ];
}

export function getBlankCompactTemplateRows(): (string | number)[][] {
  return [
    [...EXCEL_COLUMNS_COMPACT],
    [
      'مثال_توضيحي_فقط',
      'MODEL_EXAMPLE',
      'التردد',
      'ضع_الرقم_هنا',
      '03',
      'Uint16',
      '0.01',
      'Hz',
      'Read',
    ],
  ];
}

export function downloadBlankExcelTemplate(): void {
  const ws = XLSX.utils.aoa_to_sheet(getBlankTemplateRows());
  ws['!cols'] = EXCEL_COLUMNS.map(() => ({ wch: 22 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'parameters_template');
  XLSX.writeFile(wb, 'al_qatta_parameters_template.xlsx');
}

export function downloadBlankCompactExcelTemplate(): void {
  const ws = XLSX.utils.aoa_to_sheet(getBlankCompactTemplateRows());
  ws['!cols'] = EXCEL_COLUMNS_COMPACT.map(() => ({ wch: 20 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'iiot_modbus_mapping');
  XLSX.writeFile(wb, 'al_qatta_iiot_compact_template.xlsx');
}

export function downloadBlankCsvTemplate(): void {
  const rows = getBlankTemplateRows();
  const csv = rows
    .map((line) =>
      line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
    )
    .join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'al_qatta_parameters_template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSheetToExcel(
  fileName: string,
  rows: ParameterRow[],
): void {
  const data = [
    [...EXCEL_COLUMNS],
    ...rows.map((r) => [
      r.brand,
      r.model,
      r.parameter_name,
      r.factory_name,
      r.unit,
      r.min_value,
      r.max_value,
      r.default_value,
      r.allowed_values,
      r.modbus_register,
      r.function_code,
      r.data_type,
      r.scaling,
      r.writable,
      r.verified_on_real_device,
      r.notes,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'parameters');
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

export function exportSheetToJson(fileName: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
