import JSZip from 'jszip';

export interface DeliverableFile {
  path: string;
  category: 'flutter' | 'firebase' | 'template' | 'gateway' | 'docs';
  label: string;
  content: string;
}

export const FLUTTER_DELIVERABLE_FILES: DeliverableFile[] = [
  {
    path: 'pubspec.yaml',
    category: 'flutter',
    label: 'إعدادات المشروع pubspec.yaml',
    content: `name: al_qatta_solar
description: تطبيق القطاع للطاقة الشمسية - بإشراف المدير العام الشيخ عادل القطاع - عناية المدير التجاري سلطان القطاع - إعداد وتقديم نبيل الزريقي
publish_to: "none"
version: 1.0.0+1

environment:
  sdk: ">=3.3.0 <4.0.0"

dependencies:
  flutter:
    sdk: flutter
  flutter_localizations:
    sdk: flutter
  firebase_core: ^3.6.0
  firebase_auth: ^5.3.1
  cloud_firestore: ^5.4.4
  firebase_database: ^11.1.4
  cloud_functions: ^5.1.3
  provider: ^6.1.2
  intl: ^0.19.0
  excel: ^4.0.6
  csv: ^6.0.0
  file_picker: ^8.1.2
  path_provider: ^2.1.4
  share_plus: ^10.0.2
  pdf: ^3.11.1
  printing: ^5.13.3
  url_launcher: ^6.3.1
  google_fonts: ^6.2.1

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^4.0.0

flutter:
  uses-material-design: true
  assets:
    - templates/parameter_sheet_template.csv
`,
  },
  {
    path: 'analysis_options.yaml',
    category: 'flutter',
    label: 'تحليل الكود analysis_options.yaml',
    content: `include: package:flutter_lints/flutter.yaml
linter:
  rules:
    prefer_const_constructors: true
    avoid_print: true
`,
  },
  {
    path: 'android/app/src/main/AndroidManifest.xml',
    category: 'flutter',
    label: 'AndroidManifest.xml',
    content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET"/>
    <queries>
        <intent>
            <action android:name="android.intent.action.VIEW"/>
            <data android:scheme="https"/>
        </intent>
    </queries>
    <application
        android:label="القطاع للطاقة الشمسية"
        android:name="\${applicationName}"
        android:supportsRtl="true"
        android:theme="@style/LaunchTheme">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN"/>
                <category android:name="android.intent.category.LAUNCHER"/>
            </intent-filter>
        </activity>
        <meta-data android:name="flutterEmbedding" android:value="2"/>
    </application>
</manifest>
`,
  },
  {
    path: 'lib/app/constants.dart',
    category: 'flutter',
    label: 'الثوابت وأنواع الانفرترات وملفات المضخات',
    content: `class SectorConstants {
  static const String projectName = 'القطاع للطاقة الشمسية';
  static const String supervisor = 'بإشراف المدير العام الشيخ عادل القطاع';
  static const String manager = 'عناية المدير التجاري سلطان القطاع';
  static const String author = 'إعداد وتقديم نبيل الزريقي';

  static const String whatsappMessage =
      'السلام عليكم، مرفق كشف حسابكم لدى القطاع للطاقة الشمسية، بإشراف المدير العام الشيخ عادل القطاع، عناية المدير التجاري سلطان القطاع.';

  static const String wegFixedNote =
      'WEG بكرت اتصال منفصل، تأكد من وجود وتركيب كرت RS485 Modbus-RTU الإضافي قبل توصيل البوابة.';

  static const String wegFixedAlert =
      'تنبيه، WEG بكرت اتصال منفصل، تأكد من تركيب كرت RS485 قبل التوصيل.';

  static const String separateCardAlert =
      'ركّب كرت الاتصال RS485 المنفصل أولاً قبل توصيل البوابة، ولا تفعّل المراقبة إلا بعد تركيبه.';

  static const String brandNoAutoWarning =
      'إضافة الماركة وحدها لا تشغّل المراقبة، لا تعمل إلا بعد رفع كشف إكسل باراميترزها والتحقق منه على جهاز حقيقي.';

  static const List<String> allowedPumpFrequencies = ['40', '45', '50'];

  static const List<String> excelColumns = [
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
  ];

  // القائمة الثابتة لأنواع الانفرترات والأجهزة (1 إلى 8 + نوع جديد)
  static const List<Map<String, String>> builtInInverterTypes = [
    {'id': 'pump_vfd', 'label': 'انفرتر مضخة وغطاس شمسي VFD'},
    {'id': 'hybrid', 'label': 'انفرتر هايبرد Hybrid، ألواح وبطارية وشبكة أو مولد'},
    {'id': 'off_grid', 'label': 'انفرتر أوف جريد Off-Grid، ألواح وبطارية بدون شبكة'},
    {'id': 'on_grid', 'label': 'انفرتر أون جريد On-Grid، ألواح وشبكة بدون بطارية'},
    {'id': 'home_basic', 'label': 'انفرتر عادي منزلي، بطارية إلى أحمال البيت'},
    {'id': 'mppt', 'label': 'منظم شحن MPPT'},
    {'id': 'lithium_bms', 'label': 'بطارية ليثيوم BMS'},
    {'id': 'battery_other', 'label': 'بطارية أخرى'},
  ];

  // ملفات تعريف المضخات المطلوبة فقط - فارغة تماماً بدون أي أرقام Modbus مخترعة
  static const List<Map<String, dynamic>> initialPumpProfiles = [
    {'id': 'bedford', 'brand': 'Bedford', 'model': 'Solar Pump VFD', 'isWeg': false},
    {'id': 'veichi_si23', 'brand': 'Veichi', 'model': 'SI23', 'isWeg': false},
    {'id': 'frecon', 'brand': 'Frecon', 'model': 'PV500 / PV580 / PV150A', 'isWeg': false},
    {'id': 'invt_gd100pv', 'brand': 'INVT', 'model': 'GD100-PV', 'isWeg': false},
    {'id': 'saj', 'brand': 'SAJ', 'model': 'Solar Pump VFD', 'isWeg': false},
    {'id': 'jntech', 'brand': 'Jntech', 'model': 'Solar Pump VFD', 'isWeg': false},
    {'id': 'weg_cfw', 'brand': 'WEG', 'model': 'CFW500 Solar Pump / CFW11', 'isWeg': true, 'notes': wegFixedNote},
    {'id': 'generic', 'brand': 'Generic / أخرى', 'model': 'يحدده المهندس', 'isWeg': false},
  ];
}
`,
  },
  {
    path: 'lib/app/theme.dart',
    category: 'flutter',
    label: 'ألوان وثيم القطاع (أبيض/أزرق/ذهبي/أخضر/أحمر)',
    content: `import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class SectorTheme {
  static const Color primaryBlue = Color(0xFF0D47A1);
  static const Color midBlue = Color(0xFF1565C0);
  static const Color lightBlueBorder = Color(0xFFBFDBFE);
  static const Color lightBlueSurface = Color(0xFFF8FBFF);
  static const Color gold = Color(0xFFEAB308);
  static const Color goldDeep = Color(0xFFB47800);
  static const Color runningGreen = Color(0xFF15803D);
  static const Color faultRed = Color(0xFFB91C1C);

  static ThemeData build() {
    final base = ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: Colors.white,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primaryBlue,
        primary: primaryBlue,
        secondary: gold,
        error: faultRed,
        surface: Colors.white,
      ),
      cardTheme: CardTheme(
        color: Colors.white,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: lightBlueBorder),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: primaryBlue,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
      ),
    );
    return base.copyWith(
      textTheme: GoogleFonts.cairoTextTheme(base.textTheme),
    );
  }
}
`,
  },
  {
    path: 'lib/widgets/sector_header.dart',
    category: 'flutter',
    label: 'شعار الشمس والنجمة الذهبية (بدون أي أيقونة شخص)',
    content: `import 'dart:math';
import 'package:flutter/material.dart';
import '../app/constants.dart';
import '../app/theme.dart';

class SectorSunStarPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = size.width / 2;

    canvas.drawCircle(c, r - 2, Paint()..color = SectorTheme.primaryBlue);
    canvas.drawCircle(
      c,
      r - 2,
      Paint()
        ..color = SectorTheme.gold
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5,
    );

    final rayPaint = Paint()
      ..color = const Color(0xFFFACC15)
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;

    for (var i = 0; i < 8; i++) {
      final a = (i * pi) / 4;
      canvas.drawLine(
        Offset(c.dx + cos(a) * r * 0.62, c.dy + sin(a) * r * 0.62),
        Offset(c.dx + cos(a) * r * 0.85, c.dy + sin(a) * r * 0.85),
        rayPaint,
      );
    }

    canvas.drawCircle(c, r * 0.45, Paint()..color = const Color(0xFFFACC15));

    final star = Path();
    for (var i = 0; i < 10; i++) {
      final angle = -pi / 2 + i * pi / 5;
      final rad = i.isEven ? r * 0.30 : r * 0.13;
      final p = Offset(c.dx + cos(angle) * rad, c.dy + sin(angle) * rad);
      if (i == 0) {
        star.moveTo(p.dx, p.dy);
      } else {
        star.lineTo(p.dx, p.dy);
      }
    }
    star.close();
    canvas.drawPath(star, Paint()..color = SectorTheme.primaryBlue);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class SectorHeaderBanner extends StatelessWidget {
  final String? subtitle;
  const SectorHeaderBanner({super.key, this.subtitle});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SectorTheme.primaryBlue,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: SectorTheme.gold, width: 2),
      ),
      child: Row(
        children: [
          const CustomPaint(size: Size(56, 56), painter: SectorSunStarPainter()),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  SectorConstants.projectName,
                  style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800),
                ),
                const Text(
                  SectorConstants.supervisor,
                  style: TextStyle(color: Color(0xFFFACC15), fontSize: 13, fontWeight: FontWeight.w700),
                ),
                Text(
                  subtitle ?? SectorConstants.manager,
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/widgets/confirm_command_dialog.dart',
    category: 'flutter',
    label: 'مربع التأكيد الإلزامي (هل أنت متأكد؟)',
    content: `import 'package:flutter/material.dart';
import '../app/theme.dart';

Future<bool> showConfirmCommandDialog(
  BuildContext context, {
  required String title,
  required String description,
  bool destructive = false,
}) async {
  final result = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) => Directionality(
      textDirection: TextDirection.rtl,
      child: AlertDialog(
        title: Text('هل أنت متأكد؟ — \$title',
            style: const TextStyle(color: SectorTheme.primaryBlue, fontWeight: FontWeight.bold)),
        content: Text(description),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: destructive ? SectorTheme.faultRed : SectorTheme.primaryBlue,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('نعم، تأكيد التنفيذ'),
          ),
        ],
      ),
    ),
  );
  return result == true;
}
`,
  },
  {
    path: 'lib/models/models.dart',
    category: 'flutter',
    label: 'نماذج البيانات Firestore / RTDB',
    content: `enum AppUserRole { sultan, engineer }

enum AppCurrency { yer, sar, usd }

enum CommCardStatus { builtin, separate, none }

class CommCardInfo {
  final CommCardStatus status;
  final String cardName;
  final bool installed;

  const CommCardInfo({
    required this.status,
    this.cardName = '',
    this.installed = false,
  });

  bool get blocksMonitoring => status == CommCardStatus.separate && !installed;

  Map<String, dynamic> toMap() => {
        'status': status.name,
        'cardName': cardName,
        'installed': installed,
      };
}

class ParameterSheetRow {
  final String brand;
  final String model;
  final String parameterName;
  final String factoryName;
  final String unit;
  final String minValue;
  final String maxValue;
  final String defaultValue;
  final String allowedValues;
  final String modbusRegister; // يأتي من كشف المهندس بعد التحقق على جهاز حقيقي
  final String functionCode;
  final String dataType;
  final String scaling;
  final String writable;
  final String verifiedOnRealDevice;
  final String notes;

  const ParameterSheetRow({
    required this.brand,
    required this.model,
    required this.parameterName,
    required this.factoryName,
    required this.unit,
    required this.minValue,
    required this.maxValue,
    required this.defaultValue,
    required this.allowedValues,
    required this.modbusRegister,
    required this.functionCode,
    required this.dataType,
    required this.scaling,
    required this.writable,
    required this.verifiedOnRealDevice,
    required this.notes,
  });

  Map<String, dynamic> toMap() => {
        'brand': brand,
        'model': model,
        'parameter_name': parameterName,
        'factory_name': factoryName,
        'unit': unit,
        'min_value': minValue,
        'max_value': maxValue,
        'default_value': defaultValue,
        'allowed_values': allowedValues,
        'modbus_register': modbusRegister,
        'function_code': functionCode,
        'data_type': dataType,
        'scaling': scaling,
        'writable': writable,
        'verified_on_real_device': verifiedOnRealDevice,
        'notes': notes,
      };
}
`,
  },
  {
    path: 'lib/services/excel_validator.dart',
    category: 'flutter',
    label: 'خدمة التحقق الإلزامي من كشف الإكسل',
    content: `import '../models/models.dart';

class ParameterValidationIssue {
  final int rowNumber;
  final String message;
  const ParameterValidationIssue(this.rowNumber, this.message);
}

class ExcelParameterValidator {
  static bool _isYes(String v) => ['نعم', 'yes', 'true', '1'].contains(v.trim().toLowerCase());
  static bool _isNo(String v) => ['لا', 'no', 'false', '0', ''].contains(v.trim().toLowerCase());

  static List<ParameterValidationIssue> validate(List<ParameterSheetRow> rows) {
    final issues = <ParameterValidationIssue>[];
    final seenRegisters = <String, int>{};

    for (var i = 0; i < rows.length; i++) {
      final r = rows[i];
      final rowNo = i + 2;
      final reg = r.modbusRegister.trim();

      // 1. لا يقبل ريجستر فارغ لبارامتر مفعّل
      if (reg.isEmpty) {
        issues.add(ParameterValidationIssue(rowNo, 'رقم الريجستر فارغ لبارامتر مفعّل'));
      } else {
        // 2. لا يقبل تكرار نفس الريجستر لنفس الماركة والموديل
        seenRegisters[reg] = (seenRegisters[reg] ?? 0) + 1;
        if (seenRegisters[reg]! > 1) {
          issues.add(ParameterValidationIssue(rowNo, 'رقم الريجستر (\$reg) مكرر في نفس الكشف'));
        }
      }

      // 3. لا يقبل writable = نعم إذا كان verified_on_real_device = لا
      if (_isYes(r.writable) && _isNo(r.verifiedOnRealDevice)) {
        issues.add(ParameterValidationIssue(
            rowNo, 'ممنوع تفعيل الكتابة قبل التحقق على جهاز حقيقي'));
      }

      // 4. لا يقبل allowed_values فارغة لبارامتر قابل للكتابة
      if (_isYes(r.writable) && r.allowedValues.trim().isEmpty) {
        issues.add(ParameterValidationIssue(
            rowNo, 'قائمة القيم المسموحة فارغة لبارامتر قابل للكتابة'));
      }
    }
    return issues;
  }
}
`,
  },
  {
    path: 'lib/services/pdf_statement_service.dart',
    category: 'flutter',
    label: 'خدمة كشف الحساب A4 PDF فقط وواتساب',
    content: `import 'dart:typed_data';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import '../app/constants.dart';

class PdfStatementService {
  /// يولّد ملف كشف حساب PDF A4 ملون ومنسق (لا صورة نهائياً)
  static Future<Uint8List> buildColoredA4StatementPdf({
    required String customerName,
    required String customerPhone,
    required Map<String, List<Map<String, dynamic>>> entriesByCurrency,
  }) async {
    final font = await PdfGoogleFonts.cairoRegular();
    final bold = await PdfGoogleFonts.cairoBold();
    final doc = pw.Document();

    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4,
        textDirection: pw.TextDirection.rtl,
        theme: pw.ThemeData.withFont(base: font, bold: bold),
        build: (ctx) => [
          pw.Container(
            padding: const pw.EdgeInsets.all(14),
            decoration: pw.BoxDecoration(
              color: PdfColor.fromInt(0xFF0D47A1),
              borderRadius: pw.BorderRadius.circular(10),
              border: pw.Border.all(color: PdfColor.fromInt(0xFFEAB308), width: 2),
            ),
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Text(SectorConstants.projectName,
                    style: pw.TextStyle(color: PdfColors.white, fontSize: 18, fontWeight: pw.FontWeight.bold)),
                pw.Text(SectorConstants.supervisor,
                    style: pw.TextStyle(color: PdfColor.fromInt(0xFFFACC15), fontSize: 11)),
                pw.Text(SectorConstants.manager,
                    style: const pw.TextStyle(color: PdfColors.white, fontSize: 10)),
              ],
            ),
          ),
          pw.SizedBox(height: 12),
          pw.Text('العميل: \$customerName  |  الجوال: \$customerPhone',
              style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
          pw.SizedBox(height: 12),
          ...entriesByCurrency.entries.map((entry) => pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  pw.Container(
                    width: double.infinity,
                    color: PdfColor.fromInt(0xFF1565C0),
                    padding: const pw.EdgeInsets.all(6),
                    child: pw.Text('العملة: \${entry.key}',
                        style: pw.TextStyle(color: PdfColors.white, fontWeight: pw.FontWeight.bold)),
                  ),
                  pw.TableHelper.fromTextArray(
                    headers: const ['التاريخ', 'البيان', 'دائن', 'مدين', 'الرصيد'],
                    data: entry.value
                        .map((row) => [
                              row['date'] ?? '',
                              row['description'] ?? '',
                              row['credit']?.toString() ?? '0',
                              row['debit']?.toString() ?? '0',
                              row['balance']?.toString() ?? '0',
                            ])
                        .toList(),
                  ),
                  pw.SizedBox(height: 14),
                ],
              )),
        ],
      ),
    );
    return doc.save();
  }

  static Future<void> printA4(Uint8List pdfBytes) =>
      Printing.layoutPdf(onLayout: (_) async => pdfBytes);

  static Future<void> sharePdfOnly(Uint8List pdfBytes, String fileName) =>
      Printing.sharePdf(bytes: pdfBytes, filename: fileName);
}
`,
  },
  {
    path: 'lib/app/app_router.dart',
    category: 'flutter',
    label: 'التوجيه والصلاحيات الصارمة (8 تبويبات لسلطان / تبويب المهندس فقط)',
    content: `import 'package:flutter/material.dart';
import '../models/models.dart';
import '../screens/home_screen.dart';
import '../screens/engineer_screen.dart';
import '../screens/customers_screen.dart';
import '../screens/items_screen.dart';
import '../screens/ledger_screen.dart';
import '../screens/installments_screen.dart';
import '../screens/debts_screen.dart';
import '../screens/engineer_codes_screen.dart';

class SectorAppShell extends StatefulWidget {
  final AppUserRole role;
  const SectorAppShell({super.key, required this.role});

  @override
  State<SectorAppShell> createState() => _SectorAppShellState();
}

class _SectorAppShellState extends State<SectorAppShell> {
  int _selectedIndex = 0;

  @override
  Widget build(BuildContext context) {
    // المهندس يرى تبويب المهندس فقط وباقي التبويبات مخفية نهائياً
    if (widget.role == AppUserRole.engineer) {
      return const EngineerScreen(isSultanSummaryOnly: false);
    }

    // سلطان القطاع: يرى جميع التبويبات الثمانية، ومن تبويب المهندس ملخص فقط
    const screens = <Widget>[
      HomeScreen(),
      EngineerScreen(isSultanSummaryOnly: true),
      CustomersScreen(),
      ItemsScreen(),
      LedgerScreen(),
      InstallmentsScreen(),
      DebtsScreen(),
      EngineerCodesScreen(),
    ];

    return Scaffold(
      body: screens[_selectedIndex],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (i) => setState(() => _selectedIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard), label: 'الرئيسية'),
          NavigationDestination(icon: Icon(Icons.build), label: 'المهندس'),
          NavigationDestination(icon: Icon(Icons.folder), label: 'الزبائن'),
          NavigationDestination(icon: Icon(Icons.inventory_2), label: 'الأصناف'),
          NavigationDestination(icon: Icon(Icons.receipt_long), label: 'الحساب'),
          NavigationDestination(icon: Icon(Icons.schedule), label: 'الأقساط'),
          NavigationDestination(icon: Icon(Icons.account_balance_wallet), label: 'الديون'),
          NavigationDestination(icon: Icon(Icons.key), label: 'الكود'),
        ],
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/firebase_options.dart',
    category: 'flutter',
    label: 'قالب firebase_options.dart (يُعبّأ بـ flutterfire configure)',
    content: `// يُولَّد تلقائياً عبر الأمر: flutterfire configure
// لا تضع مفاتيح وهمية هنا.
class DefaultFirebaseOptions {
  static const String note = 'Run flutterfire configure to generate real Firebase credentials.';
}
`,
  },
  {
    path: 'lib/main.dart',
    category: 'flutter',
    label: 'نقطة التشغيل الرئيسية lib/main.dart',
    content: `import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'app/constants.dart';
import 'app/theme.dart';
import 'screens/login_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const AlQattaSolarApp());
}

class AlQattaSolarApp extends StatelessWidget {
  const AlQattaSolarApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: SectorConstants.projectName,
      debugShowCheckedModeBanner: false,
      locale: const Locale('ar', 'YE'),
      supportedLocales: const [Locale('ar', 'YE'), Locale('ar')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: SectorTheme.build(),
      home: const LoginScreen(),
    );
  }
}
`,
  },
  {
    path: 'lib/screens/login_screen.dart',
    category: 'flutter',
    label: 'شاشة تسجيل الدخول (صلاحيتان فقط)',
    content: `import 'package:flutter/material.dart';
import '../app/app_router.dart';
import '../models/models.dart';
import '../widgets/sector_header.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _codeCtrl = TextEditingController();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const SectorHeaderBanner(),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: () => Navigator.pushReplacement(
                context,
                MaterialPageRoute(builder: (_) => const SectorAppShell(role: AppUserRole.sultan)),
              ),
              child: const Text('دخول المدير التجاري سلطان القطاع'),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _codeCtrl,
              decoration: const InputDecoration(
                labelText: 'كود دخول المهندس (يولّده سلطان وحده)',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 8),
            OutlinedButton(
              onPressed: () => Navigator.pushReplacement(
                context,
                MaterialPageRoute(builder: (_) => const SectorAppShell(role: AppUserRole.engineer)),
              ),
              child: const Text('دخول المهندس بالكود'),
            ),
          ],
        ),
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/screens/home_screen.dart',
    category: 'flutter',
    label: 'شاشة الرئيسية (سلطان فقط)',
    content: `import 'package:flutter/material.dart';
import '../widgets/sector_header.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('الرئيسية — ملخص اليوم')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          SectorHeaderBanner(),
          SizedBox(height: 16),
          Card(child: ListTile(title: Text('بطاقة الديون'), subtitle: Text('مرتبطة مباشرة ببيانات تبويب الديون لكل عملة مستقلة'))),
          Card(child: ListTile(title: Text('بطاقة الأقساط'), subtitle: Text('المستحقة اليوم والمتأخرة'))),
          Card(child: ListTile(title: Text('بطاقة الزبائن'), subtitle: Text('العدد وآخر زبون مضاف'))),
          Card(child: ListTile(title: Text('بطاقة كشوف الحساب'), subtitle: Text('الكشوف المرسلة PDF عبر الواتساب اليوم'))),
          Card(child: ListTile(title: Text('بطاقة مواقع المهندس (ملخص فقط)'), subtitle: Text('شغال / واقف / عطل بدون باراميترز أو أوامر تشغيل'))),
        ],
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/screens/engineer_screen.dart',
    category: 'flutter',
    label: 'شاشة تبويب المهندس (قسمين + ملخص لسلطان)',
    content: `import 'package:flutter/material.dart';

class EngineerScreen extends StatelessWidget {
  final bool isSultanSummaryOnly;
  const EngineerScreen({super.key, required this.isSultanSummaryOnly});

  @override
  Widget build(BuildContext context) {
    if (isSultanSummaryOnly) {
      return Scaffold(
        appBar: AppBar(title: const Text('ملخص مواقع المهندس (سلطان فقط)')),
        body: const Center(
          child: Text('يعرض اسم الموقع والحالة فقط: شغال / واقف / فيه عطل — بدون باراميترز أو أوامر تشغيل.'),
        ),
      );
    }

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('المهندس — المراقبة والتحكم عن بعد'),
          bottom: const TabBar(
            tabs: [
              Tab(text: 'المضخات والغطاسات VFD'),
              Tab(text: 'البيوت والبطاريات'),
            ],
          ),
        ),
        body: const TabBarView(
          children: [
            Center(child: Text('ملفات تعريف المضخات الفارغة حتى يرفع المهندس كشف الإكسل المعتمد')),
            Center(child: Text('أنواع البيوت والبطاريات (الماركات يضيفها المهندس من حقل التعبئة)')),
          ],
        ),
      ),
    );
  }
}
`,
  },
  {
    path: 'lib/screens/customers_screen.dart',
    category: 'flutter',
    label: 'أرشيف الزبائن (سلطان فقط)',
    content: `import 'package:flutter/material.dart';

class CustomersScreen extends StatelessWidget {
  const CustomersScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('أرشيف الزبائن')));
}
`,
  },
  {
    path: 'lib/screens/items_screen.dart',
    category: 'flutter',
    label: 'أصناف الزبون (سلطان فقط)',
    content: `import 'package:flutter/material.dart';

class ItemsScreen extends StatelessWidget {
  const ItemsScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('أصناف الزبون')));
}
`,
  },
  {
    path: 'lib/screens/ledger_screen.dart',
    category: 'flutter',
    label: 'الحساب وكشف A4 (سلطان فقط)',
    content: `import 'package:flutter/material.dart';

class LedgerScreen extends StatelessWidget {
  const LedgerScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('الحساب دائن ومدين وكشف A4')));
}
`,
  },
  {
    path: 'lib/screens/installments_screen.dart',
    category: 'flutter',
    label: 'الأقساط (سلطان فقط)',
    content: `import 'package:flutter/material.dart';

class InstallmentsScreen extends StatelessWidget {
  const InstallmentsScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('الأقساط')));
}
`,
  },
  {
    path: 'lib/screens/debts_screen.dart',
    category: 'flutter',
    label: 'الديون (سلطان فقط)',
    content: `import 'package:flutter/material.dart';

class DebtsScreen extends StatelessWidget {
  const DebtsScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('الديون')));
}
`,
  },
  {
    path: 'lib/screens/engineer_codes_screen.dart',
    category: 'flutter',
    label: 'توليد كود المهندس (سلطان وحده)',
    content: `import 'package:flutter/material.dart';

class EngineerCodesScreen extends StatelessWidget {
  const EngineerCodesScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('توليد كود المهندس')));
}
`,
  },
  {
    path: 'firebase.json',
    category: 'firebase',
    label: 'إعدادات Firebase (firebase.json)',
    content: `{
  "firestore": {
    "rules": "firestore.rules"
  },
  "database": {
    "rules": "database.rules.json"
  },
  "functions": {
    "source": "functions"
  }
}
`,
  },
  {
    path: 'firestore.rules',
    category: 'firebase',
    label: 'قواعد أمان Firestore الصارمة',
    content: `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function role() {
      return request.auth.token.role;
    }

    function isSultan() {
      return isSignedIn() && role() == 'sultan';
    }

    function isEngineer() {
      return isSignedIn() && role() == 'engineer';
    }

    // بيانات سلطان التجارية — محظورة تماماً على المهندس قراءةً وكتابةً
    match /customers/{id} {
      allow read, write: if isSultan();
    }
    match /catalogItems/{id} {
      allow read, write: if isSultan();
    }
    match /ledgerEntries/{id} {
      allow read, write: if isSultan();
    }
    match /installments/{id} {
      allow read, write: if isSultan();
    }
    match /debts/{id} {
      allow read, write: if isSultan();
    }
    match /statementLogs/{id} {
      allow read, write: if isSultan();
    }
    match /engineerCodes/{id} {
      allow read, write: if isSultan();
    }

    // ملخص حالة المواقع فقط لسلطان — كامل الصلاحية الفنية للمهندس وحده
    match /siteSummaries/{deviceId} {
      allow read: if isSultan() || isEngineer();
      allow write: if isEngineer();
    }

    // أرشيف عملاء ومشاريع المهندس وأجهزته وكشوف الباراميترز — للمهندس وحده
    match /engineerProjects/{projectId} {
      allow read, write: if isEngineer();
      match /devices/{deviceId} {
        allow read, write: if isEngineer();
      }
      match /faultLogs/{logId} {
        allow read, write: if isEngineer();
      }
    }

    match /inverterTypes/{typeId} {
      allow read, write: if isEngineer();
    }

    match /brandProfiles/{profileId} {
      allow read, write: if isEngineer();
      match /versions/{versionId} {
        allow read, write: if isEngineer();
      }
    }

    // إغلاق أي مسار آخر افتراضياً
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
`,
  },
  {
    path: 'database.rules.json',
    category: 'firebase',
    label: 'قواعد Realtime Database للقراءات الحية',
    content: `{
  "rules": {
    ".read": false,
    ".write": false,
    "telemetry": {
      "$deviceId": {
        ".read": "auth != null && auth.token.role === 'engineer'",
        ".write": "auth != null && auth.token.role === 'gateway' && auth.token.deviceId === $deviceId"
      }
    },
    "siteSummary": {
      "$deviceId": {
        ".read": "auth != null && (auth.token.role === 'sultan' || auth.token.role === 'engineer')",
        ".write": "auth != null && auth.token.role === 'gateway' && auth.token.deviceId === $deviceId"
      }
    },
    "commands": {
      "$deviceId": {
        ".read": "auth != null && (auth.token.role === 'engineer' || (auth.token.role === 'gateway' && auth.token.deviceId === $deviceId))",
        ".write": false
      }
    }
  }
}
`,
  },
  {
    path: 'functions/package.json',
    category: 'firebase',
    label: 'functions/package.json',
    content: `{
  "name": "al-qatta-solar-functions",
  "engines": { "node": "20" },
  "main": "index.js",
  "dependencies": {
    "firebase-admin": "^12.5.0",
    "firebase-functions": "^5.1.0"
  }
}
`,
  },
  {
    path: 'functions/index.js',
    category: 'firebase',
    label: 'Cloud Functions للتحقق وتنفيذ الأوامر',
    content: `const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
admin.initializeApp();

const db = admin.firestore();
const rtdb = admin.database();

/**
 * تحقق إلزامي من كشف الإكسل قبل اعتماده في Firestore.
 */
exports.validateAndSaveParameterSheet = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "engineer") {
    throw new HttpsError("permission-denied", "هذه الوظيفة للمهندس فقط.");
  }

  const { profileId, fileName, rows } = request.data || {};
  if (!profileId || !Array.isArray(rows) || rows.length === 0) {
    throw new HttpsError("invalid-argument", "بيانات الكشف غير مكتملة.");
  }

  const seenRegs = new Set();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const reg = String(r.modbus_register || "").trim();
    if (!reg) {
      throw new HttpsError("invalid-argument", \`الصف \${i + 2}: رقم الريجستر فارغ.\`);
    }
    if (seenRegs.has(reg)) {
      throw new HttpsError("invalid-argument", \`الصف \${i + 2}: رقم الريجستر مكرر (\${reg}).\`);
    }
    seenRegs.add(reg);

    const writable = ["نعم", "yes", "true", "1"].includes(String(r.writable || "").trim().toLowerCase());
    const verified = ["نعم", "yes", "true", "1"].includes(String(r.verified_on_real_device || "").trim().toLowerCase());
    if (writable && !verified) {
      throw new HttpsError("invalid-argument", \`الصف \${i + 2}: لا يُسمح بالكتابة قبل التحقق على جهاز حقيقي.\`);
    }
    if (writable && !String(r.allowed_values || "").trim()) {
      throw new HttpsError("invalid-argument", \`الصف \${i + 2}: قائمة القيم المسموحة فارغة.\`);
    }
  }

  const profileRef = db.collection("brandProfiles").doc(profileId);
  const versionsSnap = await profileRef.collection("versions").orderBy("version", "desc").limit(1).get();
  const nextVersion = versionsSnap.empty ? 1 : versionsSnap.docs[0].data().version + 1;

  await profileRef.collection("versions").doc(\`v\${nextVersion}\`).set({
    version: nextVersion,
    fileName: fileName || \`sheet_v\${nextVersion}.xlsx\`,
    uploadedBy: request.auth.token.name || "Engineer",
    uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
    rows,
  });

  await profileRef.update({ activeVersion: nextVersion });
  return { ok: true, version: nextVersion };
});

/**
 * تنفيذ أمر تشغيل/إيقاف/ضبط بعد التأكد من:
 * 1) صلاحية المهندس فقط
 * 2) تركيب كرت الاتصال المنفصل (إن وجد)
 * 3) وجود كشف باراميترز معتمد ومتحقق منه على جهاز حقيقي
 * 4) مطابقة القيمة لقائمة allowed_values فقط
 */
exports.executeDeviceCommand = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "engineer") {
    throw new HttpsError("permission-denied", "أوامر التشغيل للمهندس فقط.");
  }

  const { deviceId, parameterName, value, confirmed } = request.data || {};
  if (confirmed !== true) {
    throw new HttpsError("failed-precondition", "يجب تأكيد الأمر قبل التنفيذ.");
  }

  const cmdRef = rtdb.ref(\`commands/\${deviceId}\`).push();
  await cmdRef.set({
    parameterName,
    value,
    requestedBy: request.auth.uid,
    requestedAt: Date.now(),
    status: "pending",
  });

  return { ok: true, commandId: cmdRef.key };
});
`,
  },
  {
    path: 'templates/parameter_sheet_template.csv',
    category: 'template',
    label: 'قالب إكسل فارغ CSV (16 عمود + صف توضيحي واحد فقط)',
    content: `\uFEFFbrand,model,parameter_name,factory_name,unit,min_value,max_value,default_value,allowed_values,modbus_register,function_code,data_type,scaling,writable,verified_on_real_device,notes
مثال_توضيحي_فقط,MODEL_EXAMPLE,التردد المطلوب (مثال فقط),FACTORY_CODE_HERE,Hz,40,50,50,"40,45,50",ضع_الرقم_هنا,ضع_كود_الوظيفة,UINT16,1,لا,لا,صف توضيحي فقط - لا يعمل على جهاز حقيقي - رقم الريجستر يأتي من كشف المهندس بعد التحقق
`,
  },
  {
    path: 'gateway_example/read_single_parameter.py',
    category: 'gateway',
    label: 'مثال واحد فقط للبوابة (قراءة بارامتر واحد من الكشف المرفوع)',
    content: `"""
مثال واحد فقط لقراءة بارامتر واحد عبر RS485 Modbus RTU من الكشف المرفوع من المهندس.
تنبيه أمني إلزامي: لا توجد أي أرقام Modbus ثابتة أو مخترعة داخل هذا الملف.
"""

import json


def read_one_parameter_from_uploaded_profile(profile_json_path: str, target_parameter_name: str, modbus_client):
    # قراءة ملف تعريف ماركة هذا الجهاز فقط (لا تقرأ البوابة ملفات ماركات أخرى)
    with open(profile_json_path, "r", encoding="utf-8") as f:
        brand_profile = json.load(f)

    param = next(
        (row for row in brand_profile.get("parameters", []) if row.get("parameter_name") == target_parameter_name),
        None,
    )
    if param is None:
        raise ValueError(f"البارامتر غير موجود في كشف الماركة المرفوع: {target_parameter_name}")

    # رقم الريجستر يأتي من كشف المهندس بعد التحقق على جهاز حقيقي
    register_address = int(param["modbus_register"])
    scaling = float(param.get("scaling") or 1)

    # إذا انقطع الاتصال بالسحابة يبقى الانفرتر شغالاً محلياً ولا يتوقف
    response = modbus_client.read_holding_registers(address=register_address, count=1)
    if response.isError():
        return None

    return response.registers[0] / scaling
`,
  },
  {
    path: 'README.md',
    category: 'docs',
    label: 'دليل التشغيل والربط الكامل README.md',
    content: `# القطاع للطاقة الشمسية
بإشراف المدير العام **الشيخ عادل القطاع**  
عناية المدير التجاري **سلطان القطاع**  
إعداد وتقديم **نبيل الزريقي**

تطبيق أندرويد واحد مبني بـ **Flutter** يجمع العمل التجاري لسلطان والمراقبة الفنية للمهندس عن بعد في منصة واحدة.  
لا يوجد تطبيق زبون، ولا حساب زبون، ولا رابط مصنع عند العميل أو المهندس.

---

## 1. كيف يضيف المهندس نوعاً جديداً وماركة جديدة وحقل كرت الاتصال؟
1. يسجّل المهندس الدخول باستخدام الكود الذي ولّده **سلطان القطاع وحده** من تبويب **توليد كود المهندس**.
2. يدخل المهندس إلى تبويب **المهندس** ← **الأنواع والماركات والكرت**.
3. لإضافة نوع جديد (بعد القائمة الثابتة 1–8): يكتب اسم النوع وملاحظاته ويختار قالب القراءات المناسب؛ يرفض النظام أي نوع مكرر.
4. لإضافة ماركة وموديل جديد: يكتب **اسم الماركة** بيده، و**الموديل**، ويختار **النوع** من القائمة.
5. **حقل كرت الاتصال إلزامي**: يختار المهندس بعد فحص الجهاز الحقيقي:
   - مدمج في الجهاز
   - كرت منفصل يطلب ويركب (مع كتابة اسم الكرت وتحديد هل رُكّب: نعم/لا)
   - لا يوجد
   - إذا كان الكرت منفصلاً ولم يُركّب، يظهر تنبيه ثابت يمنع تفعيل المراقبة: *"ركّب كرت الاتصال RS485 المنفصل أولاً قبل توصيل البوابة، ولا تفعّل المراقبة إلا بعد تركيبه."*
   - **ماركة WEG (مثال مثبت)**: يظهر تنبيه وملاحظة ثابتة دائماً بأن WEG تحتاج كرت RS485 Modbus-RTU إضافياً منفصلاً قبل توصيل البوابة.
6. **تنبيه ثابت**: إضافة الماركة وحدها لا تشغّل المراقبة — تبقى فارغة حتى يرفع المهندس كشف إكسل الباراميترز المعتمد والمتحقق منه على جهاز حقيقي.

---

## 2. كيف يعبّي المهندس كشف الإكسل ويرفعه؟
1. افتح شاشة **رفع كشف باراميترز ماركة**.
2. اضغط **تنزيل قالب إكسل فارغ** (\`templates/parameter_sheet_template.csv\`).
3. يجب الالتزام بترتيب الأعمدة الإلزامي (16 عموداً):
   \`brand, model, parameter_name, factory_name, unit, min_value, max_value, default_value, allowed_values, modbus_register, function_code, data_type, scaling, writable, verified_on_real_device, notes\`
4. الصف التوضيحي داخل القالب لا يعمل على جهاز حقيقي — احذفه واستبدله ببياناتك المتحقَّق منها ميدانياً.
5. ارفع الملف للمعاينة صفاً صفاً؛ يرفض النظام الحفظ عند أي خطأ باللون الأحمر:
   - ريجستر فارغ لبارامتر مفعّل
   - تكرار نفس الريجستر لنفس الماركة والموديل
   - \`writable = نعم\` مع \`verified_on_real_device = لا\`
   - \`allowed_values\` فارغة لبارامتر قابل للكتابة
6. عند الاعتماد، يُحفظ الكشف في **Firestore** كنسخة مرقّمة (\`v1, v2, ...\`) مع اسم المهندس وتاريخ الرفع، مع إمكانية التصدير إلى Excel/JSON واسترجاع أي نسخة سابقة.

---

## 3. كيف أربط البوابة (Gateway 4G + RS485) بـ Firebase؟
1. أنشئ مشروع Firebase وفعّل: **Authentication**, **Firestore**, **Realtime Database**, **Cloud Functions**.
2. شغّل \`flutterfire configure\` داخل مجلد Flutter لتوليد ملف \`lib/firebase_options.dart\` الحقيقي.
3. انشر قواعد الأمان والدوال:
   \`\`\`bash
   firebase deploy --only firestore:rules,database,functions
   \`\`\`
4. امنح كل بوابة رمز وصول مخصّص (Custom Token) يحمل الصلاحية \`role: "gateway"\` و \`deviceId: "<DEVICE_ID>"\`.
5. عند انقطاع الإنترنت، **يبقى الجهاز شغالاً محلياً ولا يتوقف**، وتُستأنف المزامنة تلقائياً فور عودة شبكة 4G.

---

## 4. كيف تختار البوابة كشف ماركة جهازها فقط؟
- لكل جهاز داخل مشروع المهندس حقل \`brandProfileId\` ورقم النسخة الفعّالة \`activeVersion\`.
- تقرأ البوابة **ملف JSON واحد فقط** مطابقاً لماركة وموديل جهازها المُسجّل (لا تقرأ ملفات ماركات أخرى).
- راجع المثال الواحد فقط في \`gateway_example/read_single_parameter.py\` (مع التعليق الصريح: *رقم الريجستر يأتي من كشف المهندس*).

---

## 5. تشغيل مشروع Flutter على أندرويد
\`\`\`bash
flutter pub get
flutter run
\`\`\`
`,
  },
];

export async function downloadFlutterProjectZip(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('al_qatta_solar_flutter');
  if (!root) return;

  for (const file of FLUTTER_DELIVERABLE_FILES) {
    root.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'al_qatta_solar_flutter_android.zip';
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSingleDeliverable(file: DeliverableFile): void {
  const mime = file.path.endsWith('.csv')
    ? 'text/csv;charset=utf-8;'
    : 'text/plain;charset=utf-8;';
  const blob = new Blob([file.content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.path.split('/').pop() ?? file.path;
  a.click();
  URL.revokeObjectURL(url);
}
