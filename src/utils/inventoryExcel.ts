import * as XLSX from 'xlsx';
import { CatalogItem, Currency, InventoryCategoryKey } from '../types';

export const INVENTORY_CATEGORIES: {
  key: InventoryCategoryKey;
  label: string;
  fullLabel: string;
}[] = [
  { key: 'panels', label: 'ألواح', fullLabel: 'الألواح الشمسية' },
  { key: 'inverters', label: 'انفرترات', fullLabel: 'الانفرترات' },
  { key: 'pumps', label: 'مضخات', fullLabel: 'انفرترات المضخات والغطاسات' },
  { key: 'hybrid', label: 'هايبرد', fullLabel: 'انفرترات الهايبرد' },
  { key: 'lithium', label: 'بطاريات ليثيوم', fullLabel: 'بطاريات الليثيوم' },
  { key: 'cables', label: 'كابلات', fullLabel: 'الكابلات' },
  { key: 'rails', label: 'قواعد', fullLabel: 'القواعد' },
  { key: 'breakers', label: 'قواطع', fullLabel: 'القواطع' },
];

export const INVENTORY_EXCEL_COLUMNS = [
  'category',
  'name',
  'brand',
  'model',
  'quantity',
  'unit',
  'price',
  'currency',
] as const;

export function inferCategoryKey(rawCategory: string, name: string): InventoryCategoryKey {
  const txt = `${rawCategory} ${name}`.toLowerCase();
  if (txt.includes('لوح') || txt.includes('ألواح') || txt.includes('panel')) return 'panels';
  if (txt.includes('مضخ') || txt.includes('غطاس') || txt.includes('pump') || txt.includes('vfd')) return 'pumps';
  if (txt.includes('هايبرد') || txt.includes('hybrid')) return 'hybrid';
  if (txt.includes('ليثيوم') || txt.includes('بطار') || txt.includes('lifepo') || txt.includes('battery')) return 'lithium';
  if (txt.includes('كابل') || txt.includes('سلك') || txt.includes('cable')) return 'cables';
  if (txt.includes('قاعد') || txt.includes('قواعد') || txt.includes('rail') || txt.includes('mount')) return 'rails';
  if (txt.includes('قاطع') || txt.includes('قواطع') || txt.includes('breaker') || txt.includes('mcb')) return 'breakers';
  return 'inverters';
}

export function getCategoryLabel(key: InventoryCategoryKey): string {
  return INVENTORY_CATEGORIES.find((c) => c.key === key)?.fullLabel ?? 'أصناف أخرى';
}

export function downloadInventoryTemplate(): void {
  const rows = [
    [...INVENTORY_EXCEL_COLUMNS],
    ['ألواح', 'لوح شمسي 550W مونو', 'JA Solar', '550W', '36', 'حبة', '185000', 'YER'],
    ['هايبرد', 'انفرتر هايبرد 5kW', 'Growatt', 'SPF 5000', '12', 'حبة', '420000', 'YER'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = INVENTORY_EXCEL_COLUMNS.map(() => ({ wch: 20 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'inventory');
  XLSX.writeFile(wb, 'al_qatta_inventory_template.xlsx');
}

export interface ParsedInventoryRow {
  rowNumber: number;
  categoryKey: InventoryCategoryKey;
  categoryLabel: string;
  name: string;
  brandModel: string;
  quantity: number;
  unit: string;
  price: number;
  currency: Currency;
  error?: string;
}

export async function parseInventorySpreadsheet(file: File): Promise<ParsedInventoryRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<string[]>(ws, {
    header: 1,
    defval: '',
    raw: false,
  });

  const rows: ParsedInventoryRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const line = matrix[i];
    if (!line || line.every((c) => String(c ?? '').trim() === '')) continue;
    const rawCat = String(line[0] ?? '').trim();
    const name = String(line[1] ?? '').trim();
    const brand = String(line[2] ?? '').trim();
    const model = String(line[3] ?? '').trim();
    const qtyRaw = Number(String(line[4] ?? '').trim());
    const unit = String(line[5] ?? '').trim() || 'حبة';
    const priceRaw = Number(String(line[6] ?? '').trim());
    const curRaw = String(line[7] ?? 'YER').trim().toUpperCase();

    const currency: Currency =
      curRaw === 'SAR' || curRaw.includes('سعودي')
        ? 'SAR'
        : curRaw === 'USD' || curRaw.includes('دولار')
          ? 'USD'
          : 'YER';

    const categoryKey = inferCategoryKey(rawCat, name);
    let error: string | undefined;
    if (!name) error = 'اسم الصنف فارغ';
    else if (Number.isNaN(qtyRaw) || qtyRaw < 0) error = 'الكمية غير صالحة';
    else if (Number.isNaN(priceRaw) || priceRaw < 0) error = 'السعر غير صالح';

    rows.push({
      rowNumber: i + 1,
      categoryKey,
      categoryLabel: getCategoryLabel(categoryKey),
      name,
      brandModel: [brand, model].filter(Boolean).join(' · '),
      quantity: Number.isNaN(qtyRaw) ? 0 : qtyRaw,
      unit,
      price: Number.isNaN(priceRaw) ? 0 : priceRaw,
      currency,
      error,
    });
  }
  return rows;
}

export function inventoryRowToCatalogItem(row: ParsedInventoryRow, id: string): CatalogItem {
  return {
    id,
    name: row.name,
    brandModel: row.brandModel,
    unit: row.unit,
    price: row.price,
    currency: row.currency,
    category: row.categoryLabel,
    categoryKey: row.categoryKey,
    stockQty: row.quantity,
    minStock: 8,
  };
}
