import {
  BrandProfile,
  Currency,
  InverterType,
} from './types';

export const BRAND_INFO = {
  projectName: 'القطاع للطاقة الشمسية',
  supervisor: 'بإشراف المدير العام الشيخ عادل القطاع',
  manager: 'عناية المدير التجاري سلطان القطاع',
  author: 'إعداد وتقديم نبيل الزريقي',
  whatsappMessage:
    'السلام عليكم، مرفق كشف حسابكم لدى القطاع للطاقة الشمسية، بإشراف المدير العام الشيخ عادل القطاع، عناية المدير التجاري سلطان القطاع.',
};

export const CURRENCIES: { code: Currency; label: string; symbol: string }[] = [
  { code: 'YER', label: 'ريال يمني', symbol: 'ر.ي' },
  { code: 'SAR', label: 'ريال سعودي', symbol: 'ر.س' },
  { code: 'USD', label: 'دولار أمريكي', symbol: '$' },
];

export const EXCEL_COLUMNS = [
  'brand',
  'model',
  'parameter_name',
  'factory_name',
  'unit',
  'min_value',
  'max_value',
  'default_value',
  'allowed_values',
  'modbus_register',
  'function_code',
  'data_type',
  'scaling',
  'writable',
  'verified_on_real_device',
  'notes',
] as const;

export const EXCEL_COLUMNS_COMPACT = [
  'Brand',
  'Model',
  'Parameter_Name',
  'Register_Address',
  'Function_Code',
  'Data_Type',
  'Scale_Factor',
  'Unit',
  'Access',
] as const;

export const WEG_FIXED_NOTE =
  'WEG بكرت اتصال منفصل، تأكد من وجود وتركيب كرت RS485 Modbus-RTU الإضافي قبل توصيل البوابة.';

export const WEG_FIXED_ALERT =
  'تنبيه، WEG بكرت اتصال منفصل، تأكد من تركيب كرت RS485 قبل التوصيل.';

export const SEPARATE_CARD_ALERT =
  'ركّب كرت الاتصال RS485 المنفصل أولاً قبل توصيل البوابة، ولا تفعّل المراقبة إلا بعد تركيبه.';

export const BRAND_NO_AUTO_MONITORING_WARNING =
  'إضافة الماركة وحدها لا تشغّل المراقبة، لا تعمل إلا بعد رفع كشف إكسل باراميترزها والتحقق منه على جهاز حقيقي.';

export const UNIFIED_PUMP_TARGET_FREQUENCIES = ['40', '45', '50'] as const;

export const UNIFIED_PUMP_PARAMETERS = [
  '1. تشغيل / إيقاف',
  '2. التردد الحالي',
  '3. التيار',
  '4. الجهد',
  '5. الضغط',
  '6. كود العطل',
  '7. التردد المطلوب (40 أو 45 أو 50 فقط)',
  '8. ضغط التشغيل المطلوب (قائمة محددة من الإكسل)',
  '9. زمن التسارع (قائمة محددة من الإكسل)',
  '10. زمن التباطؤ (قائمة محددة من الإكسل)',
  '11. تيار المحرك (يضبطه المهندس مرة واحدة فقط، ولا يتغير من التطبيق اليومي)',
];

export const ITEM_CATEGORIES = [
  'الألواح الشمسية',
  'انفرترات المضخات والغطاسات',
  'انفرترات الهايبرد',
  'انفرترات أوف جريد',
  'انفرترات أون جريد',
  'منظمات شحن MPPT',
  'بطاريات الليثيوم',
  'بطاريات أخرى',
  'الكابلات',
  'القواعد',
  'القواطع',
  'مستلزمات أخرى',
];

export const BUILTIN_INVERTER_TYPES: InverterType[] = [
  {
    id: 'pump_vfd',
    label: 'انفرتر مضخة وغطاس شمسي VFD',
    shortLabel: 'مضخة وغطاس VFD',
    description: 'مراقبة والتحكم عن بعد في مضخات وغطاسات الطاقة الشمسية',
    readingProfile: 'pump',
    isBuiltIn: true,
  },
  {
    id: 'hybrid',
    label: 'انفرتر هايبرد Hybrid، ألواح وبطارية وشبكة أو مولد',
    shortLabel: 'هايبرد Hybrid',
    description: 'ألواح + بطارية + شبكة أو مولد',
    readingProfile: 'hybrid_offgrid',
    isBuiltIn: true,
  },
  {
    id: 'off_grid',
    label: 'انفرتر أوف جريد Off-Grid، ألواح وبطارية بدون شبكة',
    shortLabel: 'أوف جريد Off-Grid',
    description: 'ألواح + بطارية بدون شبكة',
    readingProfile: 'hybrid_offgrid',
    isBuiltIn: true,
  },
  {
    id: 'on_grid',
    label: 'انفرتر أون جريد On-Grid، ألواح وشبكة بدون بطارية',
    shortLabel: 'أون جريد On-Grid',
    description: 'ألواح + شبكة بدون بطارية',
    readingProfile: 'ongrid',
    isBuiltIn: true,
  },
  {
    id: 'home_basic',
    label: 'انفرتر عادي منزلي، بطارية إلى أحمال البيت',
    shortLabel: 'انفرتر عادي منزلي',
    description: 'بطارية إلى أحمال البيت',
    readingProfile: 'basic_inverter',
    isBuiltIn: true,
  },
  {
    id: 'mppt',
    label: 'منظم شحن MPPT',
    shortLabel: 'منظم شحن MPPT',
    description: 'تنظيم شحن البطاريات من الألواح الشمسية',
    readingProfile: 'mppt',
    isBuiltIn: true,
  },
  {
    id: 'lithium_bms',
    label: 'بطارية ليثيوم BMS',
    shortLabel: 'بطارية ليثيوم BMS',
    description: 'مراقبة حالة ونسبة الشحن والحرارة عبر BMS',
    readingProfile: 'lithium',
    isBuiltIn: true,
  },
  {
    id: 'battery_other',
    label: 'بطارية أخرى',
    shortLabel: 'بطارية أخرى',
    description: 'أنواع البطاريات الأخرى',
    readingProfile: 'battery_other',
    isBuiltIn: true,
  },
];

// Requested Pump Brand Profiles ONLY — NO invented Hybrid/Lithium brands, NO invented Modbus registers!
export const INITIAL_PUMP_BRAND_PROFILES: BrandProfile[] = [
  {
    id: 'pump-bedford',
    brand: 'Bedford',
    model: 'Solar Pump VFD',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف فارغ — بانتظار رفع كشف إكسل الباراميترز وتحديد كرت الاتصال بعد فحص الجهاز الحقيقي.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-veichi-si23',
    brand: 'Veichi',
    model: 'SI23',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف فارغ — بانتظار رفع كشف إكسل الباراميترز وتحديد كرت الاتصال بعد فحص الجهاز الحقيقي.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-frecon-pv500',
    brand: 'Frecon',
    model: 'PV500 / PV580 / PV150A',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف فارغ — بانتظار رفع كشف إكسل الباراميترز وتحديد كرت الاتصال بعد فحص الجهاز الحقيقي.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-invt-gd100pv',
    brand: 'INVT',
    model: 'GD100-PV',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف فارغ — بانتظار رفع كشف إكسل الباراميترز وتحديد كرت الاتصال بعد فحص الجهاز الحقيقي.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-saj',
    brand: 'SAJ',
    model: 'Solar Pump VFD',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف فارغ — بانتظار رفع كشف إكسل الباراميترز وتحديد كرت الاتصال بعد فحص الجهاز الحقيقي.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-jntech',
    brand: 'Jntech',
    model: 'Solar Pump VFD',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف فارغ — بانتظار رفع كشف إكسل الباراميترز وتحديد كرت الاتصال بعد فحص الجهاز الحقيقي.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-weg-cfw500',
    brand: 'WEG',
    model: 'CFW500 Solar Pump / CFW11',
    typeId: 'pump_vfd',
    commCard: {
      status: 'separate',
      cardName: 'RS485 Modbus-RTU الإضافي',
      installed: false,
    },
    notes: WEG_FIXED_NOTE,
    isBuiltIn: true,
    isWegProfile: true,
    activeVersion: null,
    versions: [],
  },
  {
    id: 'pump-generic',
    brand: 'Generic / أخرى',
    model: 'يحدده المهندس',
    typeId: 'pump_vfd',
    commCard: { status: 'none', cardName: '', installed: false },
    notes: 'ملف تعريف عام — يمكن إضافة ماركات وموديلات أخرى من حقل التعبئة.',
    isBuiltIn: true,
    activeVersion: null,
    versions: [],
  },
];
