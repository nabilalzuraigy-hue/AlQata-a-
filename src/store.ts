import {
  BUILTIN_INVERTER_TYPES,
  INITIAL_PUMP_BRAND_PROFILES,
} from './constants';
import {
  AppState,
  Currency,
  Customer,
  DeviceRecord,
  Invoice,
  LedgerEntry,
  ReceiptVoucher,
} from './types';
import { todayIsoDate } from './utils/format';

const LEGACY_STORAGE_KEY = 'al_qatta_solar_app_state_v3';
export const COMMERCIAL_STORAGE_KEY = 'al_qatta_commercial_local_v1';
export const COMMERCIAL_BACKUP_KEY = 'al_qatta_commercial_backup_v1';
export const TECHNICAL_STORAGE_KEY = 'al_qatta_technical_cache_v1';

export interface CommercialDataSlice {
  customers: AppState['customers'];
  items: AppState['items'];
  invoices: AppState['invoices'];
  receiptVouchers: AppState['receiptVouchers'];
  ledgerEntries: AppState['ledgerEntries'];
  statementLogs: AppState['statementLogs'];
  installments: AppState['installments'];
  engineerCodes: AppState['engineerCodes'];
  sultanAccessCode?: string;
  sultanReadNotifIds: string[];
}

export interface CommercialBackupPayload {
  app: 'al_qatta_solar_commercial_backup';
  version: 1;
  savedAt: string;
  data: CommercialDataSlice;
}

export function createEmptyDeviceReadings() {
  return {
    pumpReadings: {
      currentFrequencyHz: null,
      targetFrequencyHz: null,
      currentAmp: null,
      voltageV: null,
      pressureBar: null,
      faultCode: '',
      accelTimeSec: '',
      decelTimeSec: '',
      targetPressureBar: '',
      motorProtectionCurrentA: null,
    },
    hybridReadings: {
      batterySocPercent: null,
      batteryVoltageV: null,
      pvGenerationW: null,
      houseLoadW: null,
      gridOrGenStatus: '',
      faultCode: '',
    },
    onGridReadings: {
      pvGenerationW: null,
      gridVoltageV: null,
      exportCurrentA: null,
      faultCode: '',
    },
    basicReadings: {
      batteryVoltageV: null,
      batterySocPercent: null,
      houseLoadW: null,
      faultCode: '',
    },
    mpptReadings: {
      pvVoltageV: null,
      chargeCurrentA: null,
      batteryVoltageV: null,
      chargeStage: '',
      faultCode: '',
    },
    lithiumReadings: {
      socPercent: null,
      voltageV: null,
      currentA: null,
      temperatureC: null,
      faultCode: '',
    },
  };
}

function isoDaysOffset(offset: number): string {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export function recomputeInvoicesFromVouchers(
  invoices: Invoice[],
  receiptVouchers: ReceiptVoucher[],
): Invoice[] {
  return invoices.map((inv) => {
    const voucherSum = receiptVouchers
      .filter((v) => v.invoiceId === inv.id && v.currency === inv.currency)
      .reduce((sum, v) => sum + v.amount, 0);
    const totalPaid = Math.min(inv.amount, Math.round(voucherSum * 100) / 100);
    const remaining = Math.max(0, inv.amount - totalPaid);
    // Any invoice that has received a payment is automatically locked/approved
    const effectiveDocStatus: 'draft' | 'approved' =
      totalPaid > 0.009 || inv.docStatus !== 'draft' ? 'approved' : 'draft';
    return {
      ...inv,
      docStatus: effectiveDocStatus,
      paidAmount: totalPaid,
      guarantee: inv.guarantee
        ? { ...inv.guarantee, active: inv.paymentType === 'credit' && remaining > 0.009 }
        : undefined,
    };
  });
}

/**
 * Rich realistic Yemeni commercial & technical demo data.
 * Strictly movement-based accounting (كشف الحساب يبنى من الحركات لا من المتبقي):
 * - Every approved invoice posts ONE full-value DEBIT movement (debit = amount, credit = 0).
 * - Every actual payment (cash sale / down payment / installment payment) is an independent
 *   numbered ReceiptVoucher (سند قبض) posted as its own CREDIT movement with its date & amount.
 * - Remaining balance is ALWAYS calculated from movements, never written as a movement.
 * - Reconciled per currency:
 *     YER: Debit 5,050,000 - Credit 2,750,000 = 2,300,000 (=== Debts YER)
 *     SAR: Debit 24,500    - Credit 16,000    = 8,500     (=== Debts SAR)
 *     USD: Debit 6,400     - Credit 4,200     = 2,200     (=== Debts USD)
 */
export function createYemeniDemoState(): AppState {
  const today = todayIsoDate();
  const tomorrow = isoDaysOffset(1);
  const twoDaysAgo = isoDaysOffset(-2);
  const threeDaysAgo = isoDaysOffset(-3);
  const sixteenDaysAgo = isoDaysOffset(-16);
  const nextWeek = isoDaysOffset(7);

  const customers: Customer[] = [
    {
      id: 'cust-ye-1',
      code: 'C-1042',
      name: 'أحمد محمد الشيباني',
      phone: '777123456',
      address: 'صنعاء - حدة، شارع 14',
      notes: 'تركيب 10 كيلو - صيانة دورية',
      status: 'active',
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      lastVisit: '12 مايو',
    },
    {
      id: 'cust-ye-2',
      code: 'C-1043',
      name: 'محمد عبدالله الحمدي',
      phone: '712345678',
      address: 'تعز - الحوبان',
      notes: 'مشروع مضخة غطاس + ألواح',
      status: 'followup',
      createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
      lastVisit: '10 مايو',
    },
    {
      id: 'cust-ye-3',
      code: 'C-1044',
      name: 'سارة عبدالله العريفي',
      phone: '777888999',
      address: 'عدن - كريتر، بجانب الجامعة',
      notes: 'دفع الأقساط منتظم',
      status: 'active',
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      lastVisit: '08 مايو',
    },
    {
      id: 'cust-ye-4',
      code: 'C-1045',
      name: 'خالد علي المطري',
      phone: '770123456',
      address: 'الحديدة - شارع صنعاء',
      notes: 'عميل قديم - أولوية دعم',
      status: 'active',
      createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
      lastVisit: '05 مايو',
    },
    {
      id: 'cust-ye-5',
      code: 'C-1046',
      name: 'فارس ناصر العتيبي',
      phone: '734222111',
      address: 'ذمار - قاع جهران',
      notes: 'بانتظار إكمال أصناف فاتورة يدوية',
      status: 'followup',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      lastVisit: 'اليوم',
    },
  ];

  const items = [
    {
      id: 'item-ye-1',
      name: 'لوح شمسي 550W مونو',
      brandModel: 'JA Solar · 550 واط',
      unit: 'لوح',
      price: 185000,
      currency: 'YER' as Currency,
      category: 'الألواح الشمسية',
      categoryKey: 'panels' as const,
      stockQty: 6,
      minStock: 8,
    },
    {
      id: 'item-ye-2',
      name: 'انفرتر هايبرد 5kW',
      brandModel: 'Growatt · أحادي الطور',
      unit: 'حبة',
      price: 420000,
      currency: 'YER' as Currency,
      category: 'انفرترات الهايبرد',
      categoryKey: 'hybrid' as const,
      stockQty: 12,
      minStock: 4,
    },
    {
      id: 'item-ye-3',
      name: 'بطارية ليثيوم 100Ah LiFePO4',
      brandModel: 'Pylontech · 5.12kWh',
      unit: 'بطارية',
      price: 680000,
      currency: 'YER' as Currency,
      category: 'بطاريات الليثيوم',
      categoryKey: 'lithium' as const,
      stockQty: 5,
      minStock: 6,
    },
    {
      id: 'item-ye-4',
      name: 'كابل شمسي 6mm نحاس',
      brandModel: 'DC 6mm² · أحمر/أسود',
      unit: 'متر',
      price: 1200,
      currency: 'YER' as Currency,
      category: 'الكابلات',
      categoryKey: 'cables' as const,
      stockQty: 180,
      minStock: 40,
    },
    {
      id: 'item-ye-5',
      name: 'انفرتر مضخة وغطاس 15kW',
      brandModel: 'Solar Pump VFD',
      unit: 'حبة',
      price: 1650,
      currency: 'USD' as Currency,
      category: 'انفرترات المضخات والغطاسات',
      categoryKey: 'pumps' as const,
      stockQty: 0,
      minStock: 2,
    },
    {
      id: 'item-ye-6',
      name: 'قاعدة ألمنيوم تثبيت ألواح',
      brandModel: 'Rail Set 4 Panels',
      unit: 'طقم',
      price: 185,
      currency: 'SAR' as Currency,
      category: 'القواعد',
      categoryKey: 'rails' as const,
      stockQty: 24,
      minStock: 5,
    },
    {
      id: 'item-ye-7',
      name: 'قاطع حماية DC مزدوج 63A',
      brandModel: 'DC MCB 1000V',
      unit: 'حبة',
      price: 14500,
      currency: 'YER' as Currency,
      category: 'القواطع',
      categoryKey: 'breakers' as const,
      stockQty: 32,
      minStock: 8,
    },
    {
      id: 'item-ye-8',
      name: 'انفرتر أون جريد 10kW',
      brandModel: 'On-Grid 3-Phase',
      unit: 'حبة',
      price: 1250,
      currency: 'USD' as Currency,
      category: 'الانفرترات',
      categoryKey: 'inverters' as const,
      stockQty: 7,
      minStock: 3,
    },
  ];

  const rawInvoices: Invoice[] = [
    {
      id: 'inv-ye-1',
      invoiceNumber: 'INV-2041',
      customerId: 'cust-ye-1',
      date: sixteenDaysAgo,
      amount: 1250000,
      paidAmount: 1250000,
      currency: 'YER',
      paymentType: 'cash',
      source: 'instant',
      status: 'complete',
      docStatus: 'approved',
      approvedAt: new Date(Date.now() - 16 * 86400000).toISOString(),
      items: [
        {
          id: 'il-1',
          catalogItemId: 'item-ye-1',
          name: 'لوح شمسي 550W مونو',
          unit: 'لوح',
          quantity: 6,
          unitPrice: 185000,
          currency: 'YER',
        },
        {
          id: 'il-2',
          catalogItemId: 'item-ye-7',
          name: 'قاطع حماية DC مزدوج 63A',
          unit: 'حبة',
          quantity: 4,
          unitPrice: 35000,
          currency: 'YER',
        },
      ],
      stockDeductedMap: { 'item-ye-1': 6, 'item-ye-7': 4 },
      notes: 'نظام 5 كيلو مسدد نقداً',
      createdAt: new Date(Date.now() - 16 * 86400000).toISOString(),
    },
    {
      id: 'inv-ye-2',
      invoiceNumber: 'INV-2056',
      customerId: 'cust-ye-1',
      date: sixteenDaysAgo,
      amount: 1800000,
      paidAmount: 600000,
      currency: 'YER',
      paymentType: 'credit',
      source: 'instant',
      status: 'complete',
      docStatus: 'approved',
      approvedAt: new Date(Date.now() - 16 * 86400000).toISOString(),
      items: [
        {
          id: 'il-3',
          catalogItemId: 'item-ye-3',
          name: 'بطارية ليثيوم 100Ah LiFePO4',
          unit: 'بطارية',
          quantity: 2,
          unitPrice: 680000,
          currency: 'YER',
        },
      ],
      stockDeductedMap: { 'item-ye-3': 2 },
      guarantee: {
        type: 'سند قبض موثق + ضمانة',
        guarantors: [
          { id: 'g-1', name: 'محمد سالم القاضي', phone: '733987654' },
          { id: 'g-2', name: 'خالد عبدالله الحمدي', phone: '770456789' },
        ],
        active: true,
      },
      notes: 'بطاريات ليثيوم — دفعة أولى مسددة بسند قبض مستقل',
      createdAt: new Date(Date.now() - 16 * 86400000).toISOString(),
    },
    {
      id: 'inv-ye-3',
      invoiceNumber: 'INV-2084',
      customerId: 'cust-ye-1',
      date: twoDaysAgo,
      amount: 2000000,
      paidAmount: 900000,
      currency: 'YER',
      paymentType: 'credit',
      source: 'manual_upload',
      status: 'incomplete_items',
      docStatus: 'approved',
      approvedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      items: [],
      stockDeductedMap: {},
      guarantee: {
        type: 'ضمانة تجارية موقعة',
        guarantors: [{ id: 'g-3', name: 'ناصر أحمد العولقي', phone: '771654321' }],
        active: true,
      },
      notes: 'فاتورة يدوية آجلة — ناقصة الأصناف وتُكمل لاحقاً دون تغيير المبلغ',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'inv-ye-4',
      invoiceNumber: 'INV-2090',
      customerId: 'cust-ye-2',
      date: threeDaysAgo,
      amount: 14500,
      paidAmount: 6000,
      currency: 'SAR',
      paymentType: 'credit',
      source: 'manual_upload',
      status: 'incomplete_items',
      docStatus: 'approved',
      approvedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      items: [],
      stockDeductedMap: {},
      guarantee: {
        type: 'ضمان شخصي تضامني',
        guarantors: [{ id: 'g-4', name: 'عبدالرحمن القاضي', phone: '775223344' }],
        active: true,
      },
      notes: 'فاتورة يدوية آجلة — مشروع تعز',
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'inv-ye-5',
      invoiceNumber: 'INV-2091',
      customerId: 'cust-ye-3',
      date: twoDaysAgo,
      amount: 10000,
      paidAmount: 10000,
      currency: 'SAR',
      paymentType: 'credit',
      source: 'instant',
      status: 'complete',
      docStatus: 'approved',
      approvedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      items: [],
      stockDeductedMap: {},
      notes: 'مسددة بالكامل على دفعتين بسندات قبض مستقلة',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'inv-ye-6',
      invoiceNumber: 'INV-2092',
      customerId: 'cust-ye-4',
      date: threeDaysAgo,
      amount: 6400,
      paidAmount: 4200,
      currency: 'USD',
      paymentType: 'credit',
      source: 'instant',
      status: 'complete',
      docStatus: 'approved',
      approvedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      items: [
        {
          id: 'il-6',
          catalogItemId: 'item-ye-8',
          name: 'انفرتر أون جريد 10kW',
          unit: 'حبة',
          quantity: 1,
          unitPrice: 1250,
          currency: 'USD',
        },
      ],
      stockDeductedMap: { 'item-ye-8': 1 },
      notes: 'توريد منظومة أون جريد 10kW',
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
  ];

  // Every actual payment is its own numbered ReceiptVoucher (دائن مستقل)
  const receiptVouchers: ReceiptVoucher[] = [
    {
      id: 'rv-ye-1',
      voucherNumber: 'RV-1001',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-1',
      date: sixteenDaysAgo,
      amount: 1250000,
      currency: 'YER',
      notes: 'سداد فاتورة نقدية #INV-2041',
      createdAt: new Date(Date.now() - 16 * 86400000 + 60000).toISOString(),
    },
    {
      id: 'rv-ye-2',
      voucherNumber: 'RV-1002',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-2',
      date: sixteenDaysAgo,
      amount: 600000,
      currency: 'YER',
      notes: 'دفعة مقدمة لفاتورة #INV-2056',
      createdAt: new Date(Date.now() - 16 * 86400000 + 180000).toISOString(),
    },
    {
      id: 'rv-ye-3',
      voucherNumber: 'RV-1003',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-3',
      date: twoDaysAgo,
      amount: 900000,
      currency: 'YER',
      notes: 'دفعة مقدمة لفاتورة #INV-2084',
      createdAt: new Date(Date.now() - 2 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'rv-ye-4',
      voucherNumber: 'RV-1004',
      customerId: 'cust-ye-2',
      invoiceId: 'inv-ye-4',
      date: threeDaysAgo,
      amount: 6000,
      currency: 'SAR',
      notes: 'دفعة مقدمة لفاتورة #INV-2090',
      createdAt: new Date(Date.now() - 3 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'rv-ye-5',
      voucherNumber: 'RV-1005',
      customerId: 'cust-ye-3',
      invoiceId: 'inv-ye-5',
      date: twoDaysAgo,
      amount: 5000,
      currency: 'SAR',
      notes: 'دفعة أولى لفاتورة #INV-2091',
      createdAt: new Date(Date.now() - 2 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'rv-ye-6',
      voucherNumber: 'RV-1006',
      customerId: 'cust-ye-3',
      invoiceId: 'inv-ye-5',
      date: today,
      amount: 5000,
      currency: 'SAR',
      notes: 'تحويل وارد - سداد المتبقي من فاتورة #INV-2091',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'rv-ye-7',
      voucherNumber: 'RV-1007',
      customerId: 'cust-ye-4',
      invoiceId: 'inv-ye-6',
      date: threeDaysAgo,
      amount: 3200,
      currency: 'USD',
      notes: 'دفعة أولى لفاتورة #INV-2092',
      createdAt: new Date(Date.now() - 3 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'rv-ye-8',
      voucherNumber: 'RV-1008',
      customerId: 'cust-ye-4',
      invoiceId: 'inv-ye-6',
      date: twoDaysAgo,
      amount: 1000,
      currency: 'USD',
      notes: 'دفعة سداد جزئية لفاتورة #INV-2092',
      createdAt: new Date(Date.now() - 2 * 86400000 + 120000).toISOString(),
    },
  ];

  const invoices = recomputeInvoicesFromVouchers(rawInvoices, receiptVouchers);

  // Strict Movement-Based Ledger:
  // Full invoice amount = DEBIT movement; every payment voucher = separate CREDIT movement.
  const ledgerEntries: LedgerEntry[] = [
    // YER
    {
      id: 'led-ye-1',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-1',
      entryType: 'invoice_debit',
      date: sixteenDaysAgo,
      description: 'فاتورة مبيعات رقم #INV-2041 (نظام 5 كيلو)',
      currency: 'YER',
      debit: 1250000,
      credit: 0,
      createdAt: new Date(Date.now() - 16 * 86400000).toISOString(),
    },
    {
      id: 'led-ye-2',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-1',
      voucherId: 'rv-ye-1',
      voucherNumber: 'RV-1001',
      entryType: 'receipt_voucher',
      date: sixteenDaysAgo,
      description: 'سند قبض رقم RV-1001 - سداد فاتورة نقدية #INV-2041',
      currency: 'YER',
      debit: 0,
      credit: 1250000,
      createdAt: new Date(Date.now() - 16 * 86400000 + 60000).toISOString(),
    },
    {
      id: 'led-ye-3',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-2',
      entryType: 'invoice_debit',
      date: sixteenDaysAgo,
      description: 'فاتورة مبيعات رقم #INV-2056 (بطاريات ليثيوم)',
      currency: 'YER',
      debit: 1800000,
      credit: 0,
      createdAt: new Date(Date.now() - 16 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'led-ye-4',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-2',
      voucherId: 'rv-ye-2',
      voucherNumber: 'RV-1002',
      entryType: 'receipt_voucher',
      date: sixteenDaysAgo,
      description: 'سند قبض رقم RV-1002 - دفعة مقدمة لفاتورة #INV-2056',
      currency: 'YER',
      debit: 0,
      credit: 600000,
      createdAt: new Date(Date.now() - 16 * 86400000 + 180000).toISOString(),
    },
    {
      id: 'led-ye-5',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-3',
      entryType: 'invoice_debit',
      date: twoDaysAgo,
      description: 'فاتورة مبيعات رقم #INV-2084 (يدوية ناقصة الأصناف)',
      currency: 'YER',
      debit: 2000000,
      credit: 0,
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'led-ye-6',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-3',
      voucherId: 'rv-ye-3',
      voucherNumber: 'RV-1003',
      entryType: 'receipt_voucher',
      date: twoDaysAgo,
      description: 'سند قبض رقم RV-1003 - دفعة مقدمة لفاتورة #INV-2084',
      currency: 'YER',
      debit: 0,
      credit: 900000,
      createdAt: new Date(Date.now() - 2 * 86400000 + 120000).toISOString(),
    },
    // SAR
    {
      id: 'led-ye-7',
      customerId: 'cust-ye-2',
      invoiceId: 'inv-ye-4',
      entryType: 'invoice_debit',
      date: threeDaysAgo,
      description: 'فاتورة مبيعات رقم #INV-2090 (مشروع تعز)',
      currency: 'SAR',
      debit: 14500,
      credit: 0,
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'led-ye-8',
      customerId: 'cust-ye-2',
      invoiceId: 'inv-ye-4',
      voucherId: 'rv-ye-4',
      voucherNumber: 'RV-1004',
      entryType: 'receipt_voucher',
      date: threeDaysAgo,
      description: 'سند قبض رقم RV-1004 - دفعة مقدمة لفاتورة #INV-2090',
      currency: 'SAR',
      debit: 0,
      credit: 6000,
      createdAt: new Date(Date.now() - 3 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'led-ye-9',
      customerId: 'cust-ye-3',
      invoiceId: 'inv-ye-5',
      entryType: 'invoice_debit',
      date: twoDaysAgo,
      description: 'فاتورة مبيعات رقم #INV-2091',
      currency: 'SAR',
      debit: 10000,
      credit: 0,
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'led-ye-10',
      customerId: 'cust-ye-3',
      invoiceId: 'inv-ye-5',
      voucherId: 'rv-ye-5',
      voucherNumber: 'RV-1005',
      entryType: 'receipt_voucher',
      date: twoDaysAgo,
      description: 'سند قبض رقم RV-1005 - دفعة أولى لفاتورة #INV-2091',
      currency: 'SAR',
      debit: 0,
      credit: 5000,
      createdAt: new Date(Date.now() - 2 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'led-ye-11',
      customerId: 'cust-ye-3',
      invoiceId: 'inv-ye-5',
      voucherId: 'rv-ye-6',
      voucherNumber: 'RV-1006',
      entryType: 'receipt_voucher',
      date: today,
      description: 'سند قبض رقم RV-1006 - تحويل وارد سداد فاتورة #INV-2091',
      currency: 'SAR',
      debit: 0,
      credit: 5000,
      createdAt: new Date().toISOString(),
    },
    // USD
    {
      id: 'led-ye-12',
      customerId: 'cust-ye-4',
      invoiceId: 'inv-ye-6',
      entryType: 'invoice_debit',
      date: threeDaysAgo,
      description: 'فاتورة مبيعات رقم #INV-2092 (أون جريد 10kW)',
      currency: 'USD',
      debit: 6400,
      credit: 0,
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'led-ye-13',
      customerId: 'cust-ye-4',
      invoiceId: 'inv-ye-6',
      voucherId: 'rv-ye-7',
      voucherNumber: 'RV-1007',
      entryType: 'receipt_voucher',
      date: threeDaysAgo,
      description: 'سند قبض رقم RV-1007 - دفعة أولى لفاتورة #INV-2092',
      currency: 'USD',
      debit: 0,
      credit: 3200,
      createdAt: new Date(Date.now() - 3 * 86400000 + 120000).toISOString(),
    },
    {
      id: 'led-ye-14',
      customerId: 'cust-ye-4',
      invoiceId: 'inv-ye-6',
      voucherId: 'rv-ye-8',
      voucherNumber: 'RV-1008',
      entryType: 'receipt_voucher',
      date: twoDaysAgo,
      description: 'سند قبض رقم RV-1008 - دفعة سداد جزئية لفاتورة #INV-2092',
      currency: 'USD',
      debit: 0,
      credit: 1000,
      createdAt: new Date(Date.now() - 2 * 86400000 + 120000).toISOString(),
    },
  ];

  const installments = [
    {
      id: 'inst-ye-1',
      customerId: 'cust-ye-2',
      invoiceId: 'inv-ye-4',
      amount: 8500,
      currency: 'SAR' as Currency,
      dueDate: threeDaysAgo,
      status: 'remaining' as const,
      notes: 'قسط متأخر - مشروع تعز',
    },
    {
      id: 'inst-ye-2',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-2',
      amount: 600000,
      currency: 'YER' as Currency,
      dueDate: today,
      status: 'remaining' as const,
      notes: 'قسط مستحق اليوم - فاتورة #INV-2056',
    },
    {
      id: 'inst-ye-3',
      customerId: 'cust-ye-4',
      invoiceId: 'inv-ye-6',
      amount: 2200,
      currency: 'USD' as Currency,
      dueDate: tomorrow,
      status: 'remaining' as const,
      notes: 'قسط يستحق غداً - الحديدة',
    },
    {
      id: 'inst-ye-4',
      customerId: 'cust-ye-1',
      invoiceId: 'inv-ye-3',
      amount: 550000,
      currency: 'YER' as Currency,
      dueDate: nextWeek,
      status: 'remaining' as const,
      notes: 'قسط قادم - فاتورة #INV-2084',
    },
    {
      id: 'inst-ye-5',
      customerId: 'cust-ye-3',
      invoiceId: 'inv-ye-5',
      amount: 5000,
      currency: 'SAR' as Currency,
      dueDate: twoDaysAgo,
      status: 'paid' as const,
      notes: 'مدفوع بسند قبض RV-1001',
      paidAt: today,
    },
  ];

  const engineerProjects = [
    {
      id: 'proj-ye-1',
      name: 'مشروع صنعاء - حي حدة',
      location: 'صنعاء، حي حدة',
      technicalPhone: '777123456',
      installDate: sixteenDaysAgo,
      installNotes: 'مضخة غطاس شمسي 15kW مع بوابة 4G',
      createdAt: new Date(Date.now() - 16 * 86400000).toISOString(),
    },
    {
      id: 'proj-ye-2',
      name: 'مشروع عدن - خور مكسر',
      location: 'عدن، خور مكسر',
      technicalPhone: '777888999',
      installDate: threeDaysAgo,
      installNotes: 'نظام بيت هايبرد وليثيوم 10kVA',
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
    },
    {
      id: 'proj-ye-3',
      name: 'مشروع تعز - وادي القاضي',
      location: 'تعز، وادي القاضي',
      technicalPhone: '712345678',
      installDate: twoDaysAgo,
      installNotes: 'انفرتر WEG يحتاج كرت RS485 المنفصل قبل التوصيل',
      createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
    {
      id: 'proj-ye-4',
      name: 'مشروع إب - المشنة',
      location: 'إب، المشنة',
      technicalPhone: '734222111',
      installDate: twoDaysAgo,
      installNotes: 'بطارية ليثيوم شحنها منخفض تحتاج متابعة',
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
  ];

  const devices: DeviceRecord[] = [
    {
      id: 'dev-ye-1',
      projectId: 'proj-ye-1',
      siteName: 'بئر حدة - مضخة غطاس',
      typeId: 'pump_vfd',
      brandProfileId: 'pump-veichi-si23',
      capacityLabel: '15 kW - 20 HP',
      gatewayId: 'GW-4G-101',
      connected: true,
      runState: 'running',
      lastReadingAt: 'قبل دقيقة',
      commCard: { status: 'builtin', cardName: '', installed: true },
      ...createEmptyDeviceReadings(),
      pumpReadings: {
        currentFrequencyHz: 45,
        targetFrequencyHz: 45,
        currentAmp: 8.6,
        voltageV: 380,
        pressureBar: 4.2,
        faultCode: '',
        accelTimeSec: '10',
        decelTimeSec: '10',
        targetPressureBar: '4.5',
        motorProtectionCurrentA: 11.5,
      },
    },
    {
      id: 'dev-ye-2',
      projectId: 'proj-ye-2',
      siteName: 'فيلا خور مكسر - هايبرد وليثيوم',
      typeId: 'hybrid',
      brandProfileId: '',
      capacityLabel: '10 kVA',
      gatewayId: 'GW-4G-102',
      connected: true,
      runState: 'running',
      lastReadingAt: 'قبل دقيقتين',
      commCard: { status: 'builtin', cardName: '', installed: true },
      ...createEmptyDeviceReadings(),
      hybridReadings: {
        batterySocPercent: 84,
        batteryVoltageV: 52.1,
        pvGenerationW: 6400,
        houseLoadW: 2800,
        gridOrGenStatus: 'طاقة شمسية',
        faultCode: '',
      },
    },
    {
      id: 'dev-ye-3',
      projectId: 'proj-ye-3',
      siteName: 'بئر وادي القاضي - WEG',
      typeId: 'pump_vfd',
      brandProfileId: 'pump-weg-cfw500',
      capacityLabel: '7.5 kW',
      gatewayId: 'GW-4G-103',
      connected: false,
      runState: 'fault',
      lastReadingAt: 'قبل 12 دقيقة',
      commCard: {
        status: 'separate',
        cardName: 'RS485 Modbus-RTU الإضافي',
        installed: false,
      },
      ...createEmptyDeviceReadings(),
      pumpReadings: {
        currentFrequencyHz: 0,
        targetFrequencyHz: 45,
        currentAmp: 0,
        voltageV: 372,
        pressureBar: 0,
        faultCode: 'E-104',
        accelTimeSec: '10',
        decelTimeSec: '10',
        targetPressureBar: '3.5',
        motorProtectionCurrentA: null,
      },
    },
    {
      id: 'dev-ye-4',
      projectId: 'proj-ye-4',
      siteName: 'محطة المشنة - بطارية ليثيوم',
      typeId: 'lithium_bms',
      brandProfileId: '',
      capacityLabel: '5.12 kWh',
      gatewayId: 'GW-4G-104',
      connected: true,
      runState: 'stopped',
      lastReadingAt: 'قبل 22 دقيقة',
      commCard: { status: 'builtin', cardName: '', installed: true },
      ...createEmptyDeviceReadings(),
      lithiumReadings: {
        socPercent: 18,
        voltageV: 46.8,
        currentA: 4.2,
        temperatureC: 29,
        faultCode: '',
      },
    },
  ];

  const faultLogs = [
    {
      id: 'flt-ye-1',
      deviceId: 'dev-ye-3',
      projectId: 'proj-ye-3',
      timestamp: new Date(Date.now() - 12 * 60000).toISOString(),
      typeLabel: 'مضخة وغطاس VFD',
      brandModel: 'WEG — CFW500 Solar Pump',
      faultCode: 'E-104',
      readingsSnapshot: 'انقطاع اتصال كرت RS485 المنفصل — الجهد 372V · التردد 0Hz',
    },
  ];

  return {
    customers,
    items,
    invoices,
    receiptVouchers,
    ledgerEntries,
    statementLogs: [],
    installments,
    engineerCodes: [
      {
        id: 'code-default-1',
        code: 'QT-482915',
        engineerName: 'المهندس المعتمد',
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        active: true,
      },
    ],
    inverterTypes: [...BUILTIN_INVERTER_TYPES],
    brandProfiles: [...INITIAL_PUMP_BRAND_PROFILES],
    engineerProjects,
    devices,
    faultLogs,
    activeEngineerName: 'المهندس المعتمد',
    sultanAccessCode: '',
    sultanReadNotifIds: [],
    engineerReadNotifIds: [],
  };
}

export function extractCommercialSlice(state: AppState): CommercialDataSlice {
  return {
    customers: state.customers,
    items: state.items,
    invoices: state.invoices,
    receiptVouchers: state.receiptVouchers,
    ledgerEntries: state.ledgerEntries,
    statementLogs: state.statementLogs,
    installments: state.installments,
    engineerCodes: state.engineerCodes,
    sultanAccessCode: state.sultanAccessCode ?? '',
    sultanReadNotifIds: state.sultanReadNotifIds,
  };
}

function isValidCommercialSlice(val: unknown): val is Partial<CommercialDataSlice> {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    Array.isArray(obj.customers) &&
    Array.isArray(obj.invoices) &&
    Array.isArray(obj.ledgerEntries)
  );
}

/**
 * Ensures any legacy ledger rows written under the old full-debit rule are safely
 * normalized to the strict remaining-only credit invoice accounting rule.
 */
function normalizeCommercialData(
  parsed: Partial<CommercialDataSlice>,
  base: AppState,
): CommercialDataSlice {
  const customers = Array.isArray(parsed.customers) ? parsed.customers : base.customers;
  const items = Array.isArray(parsed.items) ? parsed.items : base.items;
  const rawInvoices = Array.isArray(parsed.invoices) ? parsed.invoices : base.invoices;
  const receiptVouchers = Array.isArray(parsed.receiptVouchers)
    ? parsed.receiptVouchers
    : [];
  const rawLedger = Array.isArray(parsed.ledgerEntries)
    ? parsed.ledgerEntries
    : base.ledgerEntries;

  const invoices = rawInvoices.map((inv) => {
    if (inv.paymentType === 'cash') {
      return {
        ...inv,
        initialPaidAmount: inv.amount,
        paidAmount: inv.amount,
      };
    }
    const voucherSum = receiptVouchers
      .filter((v) => v.invoiceId === inv.id && v.currency === inv.currency)
      .reduce((s, v) => s + v.amount, 0);
    const inferredInitial =
      typeof inv.initialPaidAmount === 'number'
        ? inv.initialPaidAmount
        : Math.max(0, inv.paidAmount - voucherSum);
    return {
      ...inv,
      initialPaidAmount: inferredInitial,
    };
  });

  // Normalize any legacy credit ledger entry that recorded debit=full & credit=downPayment
  const ledgerEntries: LedgerEntry[] = rawLedger.map((entry) => {
    if (entry.entryType) return entry;
    if (!entry.invoiceId) return { ...entry, entryType: 'manual' };
    const inv = invoices.find((i) => i.id === entry.invoiceId);
    if (!inv) return { ...entry, entryType: 'manual' };
    if (inv.paymentType === 'cash') {
      return {
        ...entry,
        entryType: 'cash_sale',
        debit: inv.amount,
        credit: inv.amount,
        description: entry.description.includes('مسددة')
          ? entry.description
          : `فاتورة نقدية مسددة #${inv.invoiceNumber}`,
      };
    }
    // Legacy credit invoice initial row had debit === inv.amount and credit >= 0
    if (entry.debit === inv.amount && !entry.voucherId) {
      const rem = Math.max(0, inv.amount - (inv.initialPaidAmount ?? entry.credit));
      return {
        ...entry,
        entryType: 'credit_remaining',
        debit: rem,
        credit: 0,
        description: entry.description.includes('المتبقي')
          ? entry.description
          : `فاتورة آجل #${inv.invoiceNumber} (المتبقي الآجل)`,
      };
    }
    return {
      ...entry,
      entryType: entry.voucherId ? 'receipt_voucher' : 'manual',
    };
  });

  return {
    customers,
    items,
    invoices,
    receiptVouchers,
    ledgerEntries,
    statementLogs: Array.isArray(parsed.statementLogs) ? parsed.statementLogs : [],
    installments: Array.isArray(parsed.installments) ? parsed.installments : base.installments,
    engineerCodes:
      Array.isArray(parsed.engineerCodes) && parsed.engineerCodes.length > 0
        ? parsed.engineerCodes
        : base.engineerCodes,
    sultanAccessCode:
      typeof parsed.sultanAccessCode === 'string' ? parsed.sultanAccessCode : '',
    sultanReadNotifIds: Array.isArray(parsed.sultanReadNotifIds)
      ? parsed.sultanReadNotifIds
      : [],
  };
}

export function loadCommercialBackupInfo(): { savedAt: string | null } {
  try {
    const raw = localStorage.getItem(COMMERCIAL_BACKUP_KEY);
    if (!raw) return { savedAt: null };
    const parsed = JSON.parse(raw) as Partial<CommercialBackupPayload>;
    return { savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null };
  } catch {
    return { savedAt: null };
  }
}

export function saveCommercialStateLocal(state: AppState): string {
  const savedAt = new Date().toISOString();
  const slice = extractCommercialSlice(state);
  try {
    localStorage.setItem(COMMERCIAL_STORAGE_KEY, JSON.stringify(slice));
    const backup: CommercialBackupPayload = {
      app: 'al_qatta_solar_commercial_backup',
      version: 1,
      savedAt,
      data: slice,
    };
    localStorage.setItem(COMMERCIAL_BACKUP_KEY, JSON.stringify(backup));
  } catch {
    // ignore storage quota errors
  }
  return savedAt;
}

export function saveTechnicalStateLocal(state: AppState): void {
  try {
    const techSlice = {
      inverterTypes: state.inverterTypes,
      brandProfiles: state.brandProfiles,
      engineerProjects: state.engineerProjects,
      devices: state.devices,
      faultLogs: state.faultLogs,
      activeEngineerName: state.activeEngineerName,
      engineerReadNotifIds: state.engineerReadNotifIds,
    };
    localStorage.setItem(TECHNICAL_STORAGE_KEY, JSON.stringify(techSlice));
  } catch {
    // ignore
  }
}

/**
 * Loads isolated commercial data (with automatic fallback recovery from local backup
 * if primary localStorage data is missing or corrupted) + technical cache.
 */
export function loadAppStateWithMeta(): {
  state: AppState;
  recoveredFromBackup: boolean;
  lastBackupAt: string | null;
} {
  const base = createYemeniDemoState();
  let commercialSlice: CommercialDataSlice | null = null;
  let recoveredFromBackup = false;
  let lastBackupAt: string | null = loadCommercialBackupInfo().savedAt;

  // 1. Try primary commercial key
  try {
    const rawPrimary = localStorage.getItem(COMMERCIAL_STORAGE_KEY);
    if (rawPrimary) {
      const parsed = JSON.parse(rawPrimary);
      if (isValidCommercialSlice(parsed)) {
        commercialSlice = normalizeCommercialData(parsed, base);
      }
    }
  } catch {
    commercialSlice = null;
  }

  // 2. If primary missing/corrupted, automatically restore from local backup!
  if (!commercialSlice) {
    try {
      const rawBackup = localStorage.getItem(COMMERCIAL_BACKUP_KEY);
      if (rawBackup) {
        const parsedBackup = JSON.parse(rawBackup) as Partial<CommercialBackupPayload>;
        if (parsedBackup?.data && isValidCommercialSlice(parsedBackup.data)) {
          commercialSlice = normalizeCommercialData(parsedBackup.data, base);
          recoveredFromBackup = true;
          lastBackupAt = parsedBackup.savedAt ?? lastBackupAt;
          // Rewrite recovered primary cleanly
          localStorage.setItem(COMMERCIAL_STORAGE_KEY, JSON.stringify(commercialSlice));
        }
      }
    } catch {
      // ignore corrupted backup
    }
  }

  // 3. One-time fallback migration from legacy v3 key only if neither exists
  if (!commercialSlice) {
    try {
      const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (rawLegacy) {
        const parsedLegacy = JSON.parse(rawLegacy) as Partial<AppState>;
        if (isValidCommercialSlice(parsedLegacy)) {
          commercialSlice = normalizeCommercialData(parsedLegacy, base);
        }
      }
    } catch {
      // ignore
    }
  }

  // 4. Load separate technical slice (Engineer projects/monitoring — never mixed into commercial backup!)
  let techSlice: Partial<AppState> = {};
  try {
    const rawTech = localStorage.getItem(TECHNICAL_STORAGE_KEY);
    if (rawTech) {
      techSlice = JSON.parse(rawTech) as Partial<AppState>;
    }
  } catch {
    techSlice = {};
  }

  const finalCommercial = commercialSlice ?? extractCommercialSlice(base);
  const state: AppState = {
    ...base,
    ...finalCommercial,
    inverterTypes:
      Array.isArray(techSlice.inverterTypes) && techSlice.inverterTypes.length > 0
        ? techSlice.inverterTypes
        : base.inverterTypes,
    brandProfiles:
      Array.isArray(techSlice.brandProfiles) && techSlice.brandProfiles.length > 0
        ? techSlice.brandProfiles
        : base.brandProfiles,
    engineerProjects: Array.isArray(techSlice.engineerProjects)
      ? techSlice.engineerProjects
      : base.engineerProjects,
    devices: Array.isArray(techSlice.devices) ? techSlice.devices : base.devices,
    faultLogs: Array.isArray(techSlice.faultLogs) ? techSlice.faultLogs : base.faultLogs,
    activeEngineerName:
      typeof techSlice.activeEngineerName === 'string'
        ? techSlice.activeEngineerName
        : base.activeEngineerName,
    engineerReadNotifIds: Array.isArray(techSlice.engineerReadNotifIds)
      ? techSlice.engineerReadNotifIds
      : [],
  };

  return { state, recoveredFromBackup, lastBackupAt };
}

export function loadAppState(): AppState {
  return loadAppStateWithMeta().state;
}

export function saveAppState(state: AppState): void {
  saveCommercialStateLocal(state);
  saveTechnicalStateLocal(state);
}

/**
 * Exports ONLY Sultan's local commercial data to a downloadable .json backup file.
 * Engineer projects/monitoring are strictly excluded.
 */
export function exportCommercialBackupFile(state: AppState): string {
  const savedAt = new Date().toISOString();
  const payload: CommercialBackupPayload = {
    app: 'al_qatta_solar_commercial_backup',
    version: 1,
    savedAt,
    data: extractCommercialSlice(state),
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const fileName = `al_qatta_commercial_backup_${todayIsoDate()}.json`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

/**
 * Validates and parses a user-selected commercial backup .json file.
 * Returns strictly the commercial slice so restoring NEVER modifies Engineer/Firestore data.
 */
export function parseCommercialBackupJson(
  rawText: string,
): { ok: true; data: CommercialDataSlice; savedAt: string } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<CommercialBackupPayload>;
    const candidate = parsed?.data ?? (parsed as unknown);
    if (!isValidCommercialSlice(candidate)) {
      return { ok: false, error: 'ملف النسخة الاحتياطية غير صالح أو غير مكتمل.' };
    }
    const normalized = normalizeCommercialData(candidate, createYemeniDemoState());
    return {
      ok: true,
      data: normalized,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return { ok: false, error: 'تعذر قراءة ملف النسخة الاحتياطية (تلف في صيغة JSON).' };
  }
}

export function getCustomerCurrencyBalances(
  entries: LedgerEntry[],
  customerId: string,
): Record<
  Currency,
  { totalDebit: number; totalCredit: number; balance: number; hasActivity: boolean; lastDate: string }
> {
  const result: Record<
    Currency,
    { totalDebit: number; totalCredit: number; balance: number; hasActivity: boolean; lastDate: string }
  > = {
    YER: { totalDebit: 0, totalCredit: 0, balance: 0, hasActivity: false, lastDate: '' },
    SAR: { totalDebit: 0, totalCredit: 0, balance: 0, hasActivity: false, lastDate: '' },
    USD: { totalDebit: 0, totalCredit: 0, balance: 0, hasActivity: false, lastDate: '' },
  };
  for (const e of entries) {
    if (e.customerId !== customerId) continue;
    const b = result[e.currency];
    b.totalDebit += e.debit;
    b.totalCredit += e.credit;
    b.balance = b.totalDebit - b.totalCredit;
    b.hasActivity = true;
    if (!b.lastDate || e.date > b.lastDate) b.lastDate = e.date;
  }
  return result;
}

export function getCurrencyTotals(entries: LedgerEntry[]): Record<
  Currency,
  { totalCredit: number; totalDebit: number; net: number }
> {
  const totals: Record<Currency, { totalCredit: number; totalDebit: number; net: number }> = {
    YER: { totalCredit: 0, totalDebit: 0, net: 0 },
    SAR: { totalCredit: 0, totalDebit: 0, net: 0 },
    USD: { totalCredit: 0, totalDebit: 0, net: 0 },
  };
  for (const e of entries) {
    totals[e.currency].totalCredit += e.credit;
    totals[e.currency].totalDebit += e.debit;
  }
  (['YER', 'SAR', 'USD'] as Currency[]).forEach((cur) => {
    totals[cur].net = totals[cur].totalDebit - totals[cur].totalCredit;
  });
  return totals;
}

export interface DebtRow {
  customer: Customer;
  currency: Currency;
  amount: number;
  paidAmount: number;
  originalAmount: number;
  lastDate: string;
  isOverdue: boolean;
  invoice?: Invoice;
}

/**
 * Returns open debt rows for credit invoices (remaining > 0) and any unlinked
 * positive debit balance so sum(debtRows) === sum(debit) - sum(credit) per currency!
 */
export function getDebtRows(state: AppState): DebtRow[] {
  const today = todayIsoDate();
  const rows: DebtRow[] = [];

  for (const inv of state.invoices) {
    // Draft invoices are NOT posted to statement/debts until approved
    if (inv.docStatus === 'draft') continue;
    if (inv.paymentType !== 'credit') continue;
    const remaining = Math.max(0, inv.amount - inv.paidAmount);
    if (remaining <= 0.009) continue;
    const customer = state.customers.find((c) => c.id === inv.customerId);
    if (!customer) continue;
    const ageDays = Math.round(
      (new Date(`${today}T00:00:00`).getTime() -
        new Date(`${inv.date}T00:00:00`).getTime()) /
        86400000,
    );
    rows.push({
      customer,
      currency: inv.currency,
      amount: remaining,
      paidAmount: inv.paidAmount,
      originalAmount: inv.amount,
      lastDate: inv.date,
      isOverdue: ageDays >= 14,
      invoice: inv,
    });
  }

  // Include any standalone manual ledger debit entries not linked to an invoice
  for (const customer of state.customers) {
    const manualEntries = state.ledgerEntries.filter(
      (e) => e.customerId === customer.id && !e.invoiceId,
    );
    if (manualEntries.length === 0) continue;
    (['YER', 'SAR', 'USD'] as Currency[]).forEach((currency) => {
      const curEntries = manualEntries.filter((e) => e.currency === currency);
      if (curEntries.length === 0) return;
      const totalDebit = curEntries.reduce((s, e) => s + e.debit, 0);
      const totalCredit = curEntries.reduce((s, e) => s + e.credit, 0);
      const net = totalDebit - totalCredit;
      if (net > 0.009) {
        const lastDate = curEntries
          .map((e) => e.date)
          .sort()
          .slice(-1)[0];
        rows.push({
          customer,
          currency,
          amount: net,
          paidAmount: totalCredit,
          originalAmount: totalDebit,
          lastDate: lastDate || customer.createdAt.slice(0, 10),
          isOverdue: false,
        });
      }
    });
  }

  return rows.sort(
    (a, b) => Number(b.isOverdue) - Number(a.isOverdue) || b.lastDate.localeCompare(a.lastDate),
  );
}

export function getHomeSummary(state: AppState) {
  const today = todayIsoDate();
  const debtRows = getDebtRows(state);
  const debtTotalsByCurrency: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
  const debtorIds = new Set<string>();
  for (const row of debtRows) {
    debtTotalsByCurrency[row.currency] += row.amount;
    debtorIds.add(row.customer.id);
  }

  const dueTodayInstallments = state.installments.filter(
    (inst) => inst.status === 'remaining' && inst.dueDate === today,
  );
  const overdueInstallments = state.installments.filter(
    (inst) => inst.status === 'remaining' && inst.dueDate < today,
  );
  const runningSites = state.devices.filter((d) => d.runState === 'running');
  const stoppedSites = state.devices.filter(
    (d) => d.runState === 'stopped' || d.runState === 'offline',
  );
  const faultSites = state.devices.filter((d) => d.runState === 'fault');

  return {
    today,
    debtTotalsByCurrency,
    debtorCount: debtorIds.size,
    dueTodayInstallments,
    overdueInstallments,
    customerCount: state.customers.length,
    runningSites,
    stoppedSites,
    faultSites,
  };
}
