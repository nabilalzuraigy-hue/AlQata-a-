import * as XLSX from 'xlsx';
import { EXCEL_COLUMNS } from '../constants';
import { ParameterRow } from '../types';

function isYes(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'نعم' || v === 'yes' || v === 'true' || v === '1';
}

function isNo(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'لا' || v === 'no' || v === 'false' || v === '0';
}

export function validateParameterRows(rows: ParameterRow[]): {
  validatedRows: ParameterRow[];
  totalErrors: number;
  columnWarning?: string;
} {
  const registerCounts = new Map<string, number>();

  for (const row of rows) {
    const reg = row.modbus_register.trim();
    if (reg && reg !== 'ضع_الرقم_هنا') {
      registerCounts.set(reg, (registerCounts.get(reg) ?? 0) + 1);
    }
  }

  let totalErrors = 0;

  const validatedRows = rows.map((row) => {
    const errors: string[] = [];
    const reg = row.modbus_register.trim();
    const isExampleRow = row.notes.includes('توضيحي') || reg === 'ضع_الرقم_هنا';

    if (!row.brand.trim()) {
      errors.push('اسم الماركة (brand) فارغ');
    }
    if (!row.model.trim()) {
      errors.push('الموديل (model) فارغ');
    }
    if (!row.parameter_name.trim()) {
      errors.push('اسم البارامتر (parameter_name) فارغ');
    }

    // Rule 1: No empty register for an active parameter
    if (!reg) {
      errors.push('رقم الريجستر (modbus_register) فارغ لبارامتر مفعّل');
    }

    // Rule 2: No duplicate register in same brand & model
    if (reg && reg !== 'ضع_الرقم_هنا' && (registerCounts.get(reg) ?? 0) > 1) {
      errors.push(`رقم الريجستر (${reg}) مكرر في نفس الكشف`);
    }

    // Rule 3: Cannot set writable = نعم if verified_on_real_device = لا
    const writableYes = isYes(row.writable);
    const verifiedNo = isNo(row.verified_on_real_device) || !row.verified_on_real_device.trim();
    if (writableYes && verifiedNo) {
      errors.push('ممنوع تفعيل الكتابة (writable=نعم) قبل التحقق على جهاز حقيقي (verified_on_real_device=نعم)');
    }

    // Rule 4: allowed_values cannot be empty when writable = نعم
    if (writableYes && !row.allowed_values.trim()) {
      errors.push('قائمة القيم المسموحة (allowed_values) فارغة لبارامتر قابل للكتابة');
    }

    if (isExampleRow && writableYes) {
      errors.push('الصف التوضيحي لا يمكن أن يكون قابلاً للكتابة');
    }

    totalErrors += errors.length;
    return { ...row, errors };
  });

  return { validatedRows, totalErrors };
}

export async function parseParameterSpreadsheet(file: File): Promise<{
  rows: ParameterRow[];
  headersValid: boolean;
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
    return { rows: [], headersValid: false, foundHeaders: [] };
  }

  const foundHeaders = matrix[0].map((h) => String(h ?? '').trim());
  const headersValid = EXCEL_COLUMNS.every(
    (col, idx) => (foundHeaders[idx] ?? '').toLowerCase() === col.toLowerCase(),
  );

  const rows: ParameterRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const line = matrix[i];
    if (!line || line.every((cell) => String(cell ?? '').trim() === '')) {
      continue;
    }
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

  return { rows, headersValid, foundHeaders };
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
      'ضع_كود_الوظيفة',
      'UINT16',
      '1',
      'لا',
      'لا',
      'صف توضيحي فقط - لا يعمل على جهاز حقيقي - رقم الريجستر يأتي من كشف المهندس بعد التحقق',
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
