export type UserRole = 'sultan' | 'engineer';

export type Currency = 'YER' | 'SAR' | 'USD';

export type AppRoute =
  | 'home'
  | 'monitoring' // Sultan's Remote Monitoring page (Image 3)
  | 'engineer_home' // Engineer's One-Screen Dark Navy Bento Home (Image 2)
  | 'engineer_pumps'
  | 'engineer_homes'
  | 'engineer_projects'
  | 'engineer_faults'
  | 'engineer_project_detail'
  | 'engineer_device_detail'
  | 'engineer_brands'
  | 'engineer_excel'
  | 'engineer_settings'
  | 'engineer_add_project'
  | 'customers' // Customer Archive
  | 'customer_profile' // Customer Profile (Image 4)
  | 'items' // Items & Inventory (Image 5)
  | 'ledger' // Account / Debit & Credit (Image 6)
  | 'installments' // Installments (Image 7)
  | 'debts' // Debts (Image 8)
  | 'sultan_notifications' // Sultan Alerts (Image 9)
  | 'engineer_notifications'; // Engineer Alerts (Image 10)

export type CustomerStatus = 'active' | 'followup' | 'done';

export interface Customer {
  id: string;
  code: string; // e.g. C-1042
  name: string;
  phone: string;
  address: string;
  notes: string;
  status: CustomerStatus;
  createdAt: string;
  lastVisit?: string;
}

export type InventoryCategoryKey =
  | 'panels'
  | 'inverters'
  | 'pumps'
  | 'hybrid'
  | 'lithium'
  | 'cables'
  | 'rails'
  | 'breakers';

export interface CatalogItem {
  id: string;
  name: string;
  brandModel: string;
  unit: string;
  price: number;
  currency: Currency;
  category: string;
  categoryKey: InventoryCategoryKey;
  stockQty: number;
  minStock: number;
  notes?: string;
}

export interface InvoiceItemLine {
  id: string;
  catalogItemId?: string; // undefined if manually added custom item
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  currency: Currency;
}

export interface Guarantor {
  id: string;
  name: string;
  phone: string;
}

export interface GuaranteeInfo {
  type: string; // free text e.g. سند قبض موثق + ضمانة
  guarantors: Guarantor[];
  imageDataUrl?: string; // camera or gallery upload
  active: boolean; // stays active until fully paid
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  initialPaidAmount?: number; // down payment collected when invoice was issued
  paidAmount: number;
  currency: Currency;
  paymentType: 'cash' | 'credit';
  source: 'instant' | 'manual_upload';
  imageDataUrl?: string; // manual invoice photo
  status: 'complete' | 'incomplete_items';
  items: InvoiceItemLine[];
  stockDeductedMap: Record<string, number>; // catalogItemId -> deducted qty so edits only adjust delta!
  guarantee?: GuaranteeInfo;
  docStatus?: 'draft' | 'approved'; // draft = editable; approved (or has payment) = locked
  approvedAt?: string;
  notes: string;
  createdAt: string;
}

export interface ReceiptVoucher {
  id: string;
  voucherNumber: string; // e.g. RV-1001
  customerId: string;
  invoiceId?: string;
  date: string; // YYYY-MM-DD
  amount: number;
  currency: Currency;
  originalCurrency?: Currency;
  originalAmount?: number;
  exchangeRate?: number;
  notes: string;
  createdAt: string;
}

export type LedgerEntryType =
  | 'invoice_debit'
  | 'cash_sale'
  | 'credit_remaining'
  | 'receipt_voucher'
  | 'return'
  | 'adjustment'
  | 'manual';

export interface LedgerEntry {
  id: string;
  customerId: string;
  invoiceId?: string;
  voucherId?: string;
  voucherNumber?: string;
  entryType?: LedgerEntryType;
  date: string; // YYYY-MM-DD
  description: string;
  currency: Currency;
  originalCurrency?: Currency;
  originalAmount?: number;
  exchangeRate?: number;
  credit: number; // دائن
  debit: number; // مدين
  createdAt: string;
}

export interface StatementLog {
  id: string;
  customerId: string;
  customerName: string;
  phone: string;
  sentAt: string;
  dateOnly: string;
  method: 'whatsapp_pdf' | 'print_a4';
  currenciesIncluded: Currency[];
}

export interface Installment {
  id: string;
  customerId: string;
  invoiceId?: string;
  amount: number;
  currency: Currency;
  dueDate: string; // YYYY-MM-DD
  status: 'paid' | 'remaining';
  notes: string;
  paidAt?: string;
}

export interface EngineerAccessCode {
  id: string;
  code: string;
  engineerName: string;
  createdAt: string;
  active: boolean;
  lastUsedAt?: string;
}

export type InverterTypeKey =
  | 'pump_vfd'
  | 'hybrid'
  | 'off_grid'
  | 'on_grid'
  | 'home_basic'
  | 'mppt'
  | 'lithium_bms'
  | 'battery_other'
  | string;

export interface InverterType {
  id: InverterTypeKey;
  label: string;
  shortLabel: string;
  description: string;
  readingProfile:
    | 'pump'
    | 'hybrid_offgrid'
    | 'ongrid'
    | 'basic_inverter'
    | 'mppt'
    | 'lithium'
    | 'battery_other';
  isBuiltIn: boolean;
  notes?: string;
}

export type CommCardStatus = 'builtin' | 'separate' | 'none';

export interface CommCardInfo {
  status: CommCardStatus;
  cardName: string;
  installed: boolean;
}

export interface ParameterRow {
  rowNumber: number;
  brand: string;
  model: string;
  parameter_name: string;
  factory_name: string;
  unit: string;
  min_value: string;
  max_value: string;
  default_value: string;
  allowed_values: string;
  modbus_register: string;
  function_code: string;
  data_type: string;
  scaling: string;
  writable: string;
  verified_on_real_device: string;
  notes: string;
  errors?: string[];
}

export interface ParameterSheetVersion {
  version: number;
  uploadedBy: string;
  uploadedAt: string;
  fileName: string;
  rows: ParameterRow[];
}

export interface BrandProfile {
  id: string;
  brand: string;
  model: string;
  typeId: InverterTypeKey;
  commCard: CommCardInfo;
  notes: string;
  isBuiltIn: boolean;
  isWegProfile?: boolean;
  activeVersion: number | null;
  versions: ParameterSheetVersion[];
}

export interface EngineerProject {
  id: string;
  name: string;
  location: string;
  technicalPhone: string;
  installDate: string;
  installNotes: string;
  createdAt: string;
}

export type DeviceRunState = 'running' | 'stopped' | 'fault' | 'offline';

export interface PumpReadings {
  currentFrequencyHz: number | null;
  targetFrequencyHz: number | null;
  currentAmp: number | null;
  voltageV: number | null;
  pressureBar: number | null;
  faultCode: string;
  accelTimeSec: string;
  decelTimeSec: string;
  targetPressureBar: string;
  motorProtectionCurrentA: number | null;
}

export interface HybridReadings {
  batterySocPercent: number | null;
  batteryVoltageV: number | null;
  pvGenerationW: number | null;
  houseLoadW: number | null;
  gridOrGenStatus: string;
  faultCode: string;
}

export interface OnGridReadings {
  pvGenerationW: number | null;
  gridVoltageV: number | null;
  exportCurrentA: number | null;
  faultCode: string;
}

export interface BasicInverterReadings {
  batteryVoltageV: number | null;
  batterySocPercent: number | null;
  houseLoadW: number | null;
  faultCode: string;
}

export interface MpptReadings {
  pvVoltageV: number | null;
  chargeCurrentA: number | null;
  batteryVoltageV: number | null;
  chargeStage: string;
  faultCode: string;
}

export interface LithiumBmsReadings {
  socPercent: number | null;
  voltageV: number | null;
  currentA: number | null;
  temperatureC: number | null;
  faultCode: string;
}

export interface DeviceFaultLog {
  id: string;
  deviceId: string;
  projectId: string;
  timestamp: string;
  typeLabel: string;
  brandModel: string;
  faultCode: string;
  readingsSnapshot: string;
}

export interface DeviceLiveParam {
  value: number | string;
  raw: number;
  unit: string;
  registerHex?: string;
  updatedAt: string;
}

export interface DeviceCommandAck {
  cmdId: string;
  ok: boolean;
  message: string;
  param?: string;
  timestamp: string;
}

export interface GatewayStatusInfo {
  gatewayId: string;
  online: boolean;
  lastSeenAt: string;
  source?: 'lwt' | 'online' | 'data' | 'ack';
}

export interface DeviceRecord {
  id: string;
  projectId: string;
  siteName: string;
  typeId: InverterTypeKey;
  brandProfileId: string;
  capacityLabel: string;
  gatewayId: string;
  slaveId?: number; // RS485 Modbus slave address 1..32
  connected: boolean;
  gatewayOnline?: boolean; // Derived from MQTT Last Will (pumps/{gateway_id}/status)
  runState: DeviceRunState;
  lastReadingAt: string | null;
  commCard: CommCardInfo;
  pumpReadings: PumpReadings;
  hybridReadings: HybridReadings;
  onGridReadings: OnGridReadings;
  basicReadings: BasicInverterReadings;
  mpptReadings: MpptReadings;
  lithiumReadings: LithiumBmsReadings;
  liveParams?: Record<string, DeviceLiveParam>; // Dynamic readings keyed by Excel Parameter_Name
  lastAck?: DeviceCommandAck;
}

export interface MqttConfigInverterEntry {
  device_id: string;
  slave_id: number;
  brand: string;
  model: string;
  registers: Array<{
    name: string;
    addr: number;
    fc: '03' | '06';
    dt: 'UINT16' | 'INT16';
    scale: number;
    unit: string;
    writable: boolean;
  }>;
}

export interface MqttConfigPayload {
  gateway_id: string;
  poll_interval_ms: number;
  updated_at: string;
  inverters: MqttConfigInverterEntry[];
}

export interface MqttDataPayload {
  gateway_id: string;
  ts?: number | string;
  inverters: Array<{
    slave_id: number;
    ok: boolean;
    error?: string;
    regs: Record<string, number>; // key = decimal register address string, value = raw uint16
  }>;
}

export interface MqttCmdPayload {
  cmd_id: string;
  gateway_id: string;
  slave_id: number;
  device_id: string;
  param: string;
  fc: '06';
  addr: number;
  raw_value: number;
  eng_value: number;
  unit: string;
  ts: string;
}

export interface MqttAckPayload {
  cmd_id: string;
  gateway_id: string;
  slave_id: number;
  ok: boolean;
  addr?: number;
  raw_value?: number;
  error?: string;
  ts?: string;
}

export type NotificationSeverity = 'high' | 'medium' | 'normal';

export interface AppNotification {
  id: string; // deterministic unique ID (prevents duplicates!)
  audience: UserRole;
  severity: NotificationSeverity;
  badge: string;
  title: string;
  description: string;
  timeLabel: string;
  timestamp: number;
  iconKey:
    | 'installment_overdue'
    | 'installment_due'
    | 'invoice_incomplete'
    | 'invoice_mismatch'
    | 'stock_out'
    | 'stock_low'
    | 'fault'
    | 'offline'
    | 'stopped'
    | 'battery_low'
    | 'card_missing'
    | 'brand_no_sheet';
  targetRoute: AppRoute;
  targetId?: string;
  secondaryId?: string;
  metaProgress?: { current: number; max: number };
}

export interface AppState {
  customers: Customer[];
  items: CatalogItem[];
  invoices: Invoice[];
  receiptVouchers: ReceiptVoucher[];
  ledgerEntries: LedgerEntry[];
  statementLogs: StatementLog[];
  installments: Installment[];
  engineerCodes: EngineerAccessCode[];
  inverterTypes: InverterType[];
  brandProfiles: BrandProfile[];
  engineerProjects: EngineerProject[];
  devices: DeviceRecord[];
  faultLogs: DeviceFaultLog[];
  activeEngineerName: string;
  sultanAccessCode?: string;
  sultanReadNotifIds: string[];
  engineerReadNotifIds: string[];
}
