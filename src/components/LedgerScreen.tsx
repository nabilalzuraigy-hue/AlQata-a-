import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCIES } from '../constants';
import { getCurrencyTotals } from '../store';
import {
  CatalogItem,
  Currency,
  Customer,
  Invoice,
  LedgerEntry,
  ReceiptVoucher,
  StatementLog,
} from '../types';
import {
  formatAmount,
  formatDateTime,
  getBalanceDirectionLabel,
  normalizePhoneForWhatsapp,
  todayIsoDate,
  uid,
} from '../utils/format';
import { generateA4PdfFile, triggerBlobDownload } from '../utils/pdf';
import { SectorLogo } from './SectorLogo';
import { StatementA4View } from './StatementA4View';

interface LedgerScreenProps {
  customers: Customer[];
  items: CatalogItem[];
  invoices: Invoice[];
  receiptVouchers: ReceiptVoucher[];
  ledgerEntries: LedgerEntry[];
  statementLogs: StatementLog[];
  lastBackupAt: string | null;
  initialCustomerId?: string;
  onBack: () => void;
  onAddEntry: (entry: LedgerEntry) => void;
  onAddReceiptVoucher: (params: {
    customerId: string;
    invoiceId?: string;
    amount: number;
    currency: Currency;
    originalCurrency?: Currency;
    originalAmount?: number;
    exchangeRate?: number;
    date: string;
    notes: string;
  }) => void;
  onDeleteEntry: (id: string) => void;
  onLogStatementSent: (log: StatementLog) => void;
  onExportBackup: () => string;
  onImportBackupFile: (file: File) => Promise<{ ok: boolean; message: string }>;
}

const CURRENCY_SHORT_LABEL: Record<Currency, string> = {
  YER: 'يمني',
  SAR: 'سعودي',
  USD: 'دولار',
};

export function LedgerScreen({
  customers,
  invoices,
  ledgerEntries,
  lastBackupAt,
  initialCustomerId,
  onBack,
  onAddEntry,
  onAddReceiptVoucher,
  onDeleteEntry,
  onLogStatementSent,
  onExportBackup,
  onImportBackupFile,
}: LedgerScreenProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    initialCustomerId ?? 'all',
  );
  const [currencyFilter, setCurrencyFilter] = useState<'all' | Currency>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [voucherOpen, setVoucherOpen] = useState(false);

  // Unified Pre-Send / Pre-Print Preview Modal State
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'whatsapp' | 'print'>('whatsapp');
  const [sharePhone, setSharePhone] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [busyPdf, setBusyPdf] = useState(false);
  const [preparingPdf, setPreparingPdf] = useState(false);
  const [preparedPdf, setPreparedPdf] = useState<{
    blob: Blob;
    file: File;
    normalizedName: string;
    key: string;
  } | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [stmtFromDate, setStmtFromDate] = useState('');
  const [stmtToDate, setStmtToDate] = useState('');
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Return / Adjustment Form (linked strictly to an approved invoice)
  const [entryCustId, setEntryCustId] = useState(
    initialCustomerId ?? customers[0]?.id ?? '',
  );
  const [entryInvoiceId, setEntryInvoiceId] = useState<string>('');
  const [entryTypeKind, setEntryTypeKind] = useState<'return' | 'adjustment'>('return');
  const [entryDate, setEntryDate] = useState(todayIsoDate());
  const [entryDesc, setEntryDesc] = useState('');
  const [entryCur, setEntryCur] = useState<Currency>('YER');
  const [entryKind, setEntryKind] = useState<'debit' | 'credit'>('credit');
  const [entryAmount, setEntryAmount] = useState('');

  // Receipt Voucher Form (سند قبض)
  const [vCustId, setVCustId] = useState(
    initialCustomerId ?? customers[0]?.id ?? '',
  );
  const [vInvoiceId, setVInvoiceId] = useState<string>('');
  const [vCur, setVCur] = useState<Currency>('YER');
  const [vDate, setVDate] = useState(todayIsoDate());
  const [vAmount, setVAmount] = useState('');
  const [vNotes, setVNotes] = useState('');
  const [vCrossEnabled, setVCrossEnabled] = useState(false);
  const [vOrigCur, setVOrigCur] = useState<Currency>('SAR');
  const [vOrigAmount, setVOrigAmount] = useState('');
  const [vExchangeRate, setVExchangeRate] = useState('');

  const printRef = useRef<HTMLDivElement>(null);
  const pdfExportRef = useRef<HTMLDivElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const visibleEntries = useMemo(() => {
    return ledgerEntries
      .filter((e) => {
        if (selectedCustomerId !== 'all' && e.customerId !== selectedCustomerId) {
          return false;
        }
        if (currencyFilter !== 'all' && e.currency !== currencyFilter) return false;
        return true;
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
      );
  }, [currencyFilter, ledgerEntries, selectedCustomerId]);

  // Compute running balance per currency in chronological order
  const entriesWithRunning = useMemo(() => {
    const runningByCur: Record<Currency, number> = { YER: 0, SAR: 0, USD: 0 };
    const mapped = visibleEntries.map((entry) => {
      runningByCur[entry.currency] += entry.debit - entry.credit;
      return {
        entry,
        runningBalance: runningByCur[entry.currency],
      };
    });
    // Display newest first for quick scanning while preserving accurate running balance
    return mapped.reverse();
  }, [visibleEntries]);

  const totals = useMemo(() => getCurrencyTotals(visibleEntries), [visibleEntries]);

  const activeCustomer =
    selectedCustomerId !== 'all'
      ? customers.find((c) => c.id === selectedCustomerId) ?? customers[0]
      : customers[0];

  const statementEntries = useMemo(() => {
    if (!activeCustomer) return [];
    const base = ledgerEntries.filter((e) => e.customerId === activeCustomer.id);
    return currencyFilter === 'all'
      ? base
      : base.filter((e) => e.currency === currencyFilter);
  }, [activeCustomer, currencyFilter, ledgerEntries]);

  const openInvoicesForVoucher = useMemo(() => {
    return invoices.filter(
      (inv) =>
        inv.customerId === vCustId && inv.amount - inv.paidAmount > 0.009,
    );
  }, [invoices, vCustId]);

  const approvedInvoicesForAdjustment = useMemo(() => {
    return invoices.filter(
      (inv) => inv.customerId === entryCustId && inv.docStatus !== 'draft',
    );
  }, [entryCustId, invoices]);

  const handleOpenPreview = (mode: 'whatsapp' | 'print') => {
    if (!activeCustomer) return;
    setNotice(null);
    setPreviewMode(mode);
    setSharePhone(activeCustomer.phone || '');

    const custTotals = getCurrencyTotals(statementEntries);
    const summaryLines = (['YER', 'SAR', 'USD'] as Currency[])
      .filter((c) => statementEntries.some((e) => e.currency === c))
      .map(
        (c) =>
          `${CURRENCY_SHORT_LABEL[c]}: ${formatAmount(
            Math.abs(custTotals[c].net),
            c,
          )} (${getBalanceDirectionLabel(custTotals[c].net)})`,
      )
      .join('\n');

    setShareMessage(
      `السلام عليكم ${activeCustomer.name}\nمرفق كشف حسابكم من القطاع للطاقة الشمسية بتاريخ ${todayIsoDate()}${
        summaryLines ? `\n\nملخص الأرصدة:\n${summaryLines}` : ''
      }`,
    );
    setPreviewOpen(true);
  };

  const handleConfirmPrint = () => {
    if (!activeCustomer) return;
    window.print();
    onLogStatementSent({
      id: uid('stmt'),
      customerId: activeCustomer.id,
      customerName: activeCustomer.name,
      phone: activeCustomer.phone,
      sentAt: new Date().toISOString(),
      dateOnly: todayIsoDate(),
      method: 'print_a4',
      currenciesIncluded: (['YER', 'SAR', 'USD'] as Currency[]).filter((c) =>
        statementEntries.some((e) => e.currency === c),
      ),
    });
  };

  const normalizedSharePhone = normalizePhoneForWhatsapp(sharePhone.trim());
  const directWhatsappUrl = normalizedSharePhone
    ? `https://wa.me/${normalizedSharePhone}?text=${encodeURIComponent(shareMessage)}`
    : '';

  const openWhatsappExternally = (url: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const currentPdfKey = activeCustomer
    ? `${activeCustomer.id}|${stmtFromDate}|${stmtToDate}|${statementEntries.length}`
    : '';

  // Pre-generate the real A4 PDF as soon as the preview opens (or date filter changes)
  // so tapping "إرسال PDF بالواتساب" can invoke navigator.share({ files }) synchronously
  // inside the fresh user gesture (critical for Android/iOS WhatsApp attachment!).
  useEffect(() => {
    if (!previewOpen || !activeCustomer) {
      return;
    }
    let cancelled = false;
    setPdfError(null);
    setPreparingPdf(true);

    const timer = setTimeout(async () => {
      try {
        const targetNode = pdfExportRef.current ?? printRef.current;
        if (!targetNode) {
          throw new Error('لم يتم العثور على عنصر الكشف لتجهيز PDF.');
        }
        const fileName = `statement_${activeCustomer.code}_${todayIsoDate()}.pdf`;
        const result = await generateA4PdfFile(targetNode, fileName);
        if (!cancelled) {
          setPreparedPdf({ ...result, key: currentPdfKey });
          setPreparingPdf(false);
        }
      } catch (err) {
        if (!cancelled) {
          setPreparedPdf(null);
          setPdfError(
            err instanceof Error
              ? err.message
              : 'تعذر تجهيز ملف PDF حالياً.',
          );
          setPreparingPdf(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewOpen, currentPdfKey]);

  const handleDownloadPdfOnly = async () => {
    if (!activeCustomer) return;
    setBusyPdf(true);
    setNotice(null);
    try {
      let pdfData =
        preparedPdf && preparedPdf.key === currentPdfKey ? preparedPdf : null;
      if (!pdfData) {
        const targetNode = pdfExportRef.current ?? printRef.current;
        if (!targetNode) {
          throw new Error('لم يتم العثور على عنصر الكشف.');
        }
        const fileName = `statement_${activeCustomer.code}_${todayIsoDate()}.pdf`;
        const generated = await generateA4PdfFile(targetNode, fileName);
        pdfData = { ...generated, key: currentPdfKey };
        setPreparedPdf(pdfData);
      }
      triggerBlobDownload(pdfData.blob, pdfData.normalizedName);
      setNotice({
        kind: 'success',
        text: `تم تحميل ملف PDF بنجاح (${Math.max(1, Math.round(pdfData.blob.size / 1024))} KB): ${pdfData.normalizedName}`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: `تعذر إنشاء ملف PDF: ${err instanceof Error ? err.message : 'خطأ غير معروف'}`,
      });
    } finally {
      setBusyPdf(false);
    }
  };

  const handleConfirmSendWhatsApp = async () => {
    if (!activeCustomer) return;
    if (!normalizedSharePhone) {
      setNotice({
        kind: 'error',
        text: 'يرجى إدخال رقم جوال صحيح قبل الإرسال بالواتساب.',
      });
      return;
    }

    setBusyPdf(true);
    setNotice(null);

    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    // Fast path: if PDF is ALREADY prepared, call navigator.share synchronously inside user gesture!
    let pdfData =
      preparedPdf && preparedPdf.key === currentPdfKey ? preparedPdf : null;
    let sharedViaSystem = false;
    let pdfCreated = Boolean(pdfData);

    if (
      pdfData &&
      typeof nav.share === 'function' &&
      (typeof nav.canShare !== 'function' || nav.canShare({ files: [pdfData.file] }))
    ) {
      try {
        await nav.share({
          files: [pdfData.file],
          title: `كشف حساب - ${activeCustomer.name}`,
          text: shareMessage,
        });
        sharedViaSystem = true;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setBusyPdf(false);
          return;
        }
        sharedViaSystem = false;
      }
    }

    // Generate on-demand if not yet ready (e.g., user tapped immediately after opening modal)
    if (!sharedViaSystem && !pdfData) {
      try {
        const targetNode = pdfExportRef.current ?? printRef.current;
        if (!targetNode) {
          throw new Error('لم يتم العثور على عنصر الكشف.');
        }
        const fileName = `statement_${activeCustomer.code}_${todayIsoDate()}.pdf`;
        const generated = await generateA4PdfFile(targetNode, fileName);
        pdfData = { ...generated, key: currentPdfKey };
        setPreparedPdf(pdfData);
        setPdfError(null);
        pdfCreated = true;

        if (
          typeof nav.share === 'function' &&
          (typeof nav.canShare !== 'function' || nav.canShare({ files: [pdfData.file] }))
        ) {
          try {
            await nav.share({
              files: [pdfData.file],
              title: `كشف حساب - ${activeCustomer.name}`,
              text: shareMessage,
            });
            sharedViaSystem = true;
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
              setBusyPdf(false);
              return;
            }
            sharedViaSystem = false;
          }
        }
      } catch (err) {
        pdfCreated = false;
        const msg =
          err instanceof Error ? err.message : 'تعذر إنشاء ملف PDF.';
        setPdfError(msg);
        setNotice({
          kind: 'error',
          text: `تعذر تجهيز ملف PDF للإرفاق: ${msg}`,
        });
        setBusyPdf(false);
        return;
      }
    }

    // Fallback when Web Share API with files is unsupported (e.g., Desktop or iframe):
    // Always download the real PDF file first, then open WhatsApp clearly instructing to attach it.
    if (!sharedViaSystem && pdfData) {
      triggerBlobDownload(pdfData.blob, pdfData.normalizedName);
      openWhatsappExternally(directWhatsappUrl);
    }

    onLogStatementSent({
      id: uid('stmt'),
      customerId: activeCustomer.id,
      customerName: activeCustomer.name,
      phone: sharePhone.trim(),
      sentAt: new Date().toISOString(),
      dateOnly: todayIsoDate(),
      method: 'whatsapp_pdf',
      currenciesIncluded: (['YER', 'SAR', 'USD'] as Currency[]).filter((c) =>
        statementEntries.some((e) => e.currency === c),
      ),
    });

    setNotice({
      kind: 'success',
      text: sharedViaSystem
        ? 'تم فتح قائمة المشاركة مع إرفاق ملف PDF الحقيقي — اختر واتساب لإرساله.'
        : pdfCreated && pdfData
          ? `تم تحميل ملف PDF الحقيقي (${Math.max(1, Math.round(pdfData.blob.size / 1024))} KB) وفتح واتساب — أرفق الملف المحمّل داخل المحادثة (روابط wa.me لا تدعم الإرفاق التلقائي).`
          : 'تعذر تجهيز ملف PDF.',
    });
    setBusyPdf(false);
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const targetInv = approvedInvoicesForAdjustment.find(
      (i) => i.id === entryInvoiceId,
    );
    const amt = Number(entryAmount) || 0;
    if (!entryCustId || !targetInv || amt <= 0 || !entryDesc.trim()) return;
    const typeLabel = entryTypeKind === 'return' ? 'مرتجع' : 'تسوية';
    const isCreditSide = entryTypeKind === 'return' ? true : entryKind === 'credit';
    onAddEntry({
      id: uid('led'),
      customerId: targetInv.customerId,
      invoiceId: targetInv.id,
      entryType: entryTypeKind,
      date: entryDate || todayIsoDate(),
      description: `${typeLabel} على فاتورة #${targetInv.invoiceNumber} - ${entryDesc.trim()}`,
      currency: targetInv.currency,
      debit: isCreditSide ? 0 : amt,
      credit: isCreditSide ? amt : 0,
      createdAt: new Date().toISOString(),
    });
    setEntryInvoiceId('');
    setEntryAmount('');
    setEntryDesc('');
    setAddOpen(false);
    setNotice({
      kind: 'success',
      text: `تم تسجيل حركة ${typeLabel} مرتبطة بالفاتورة #${targetInv.invoiceNumber}.`,
    });
  };

  const handleSubmitVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const targetInv = openInvoicesForVoucher.find((i) => i.id === vInvoiceId);
    if (!targetInv) return;
    const targetCur: Currency = targetInv.currency;

    let appliedAmount = Number(vAmount) || 0;
    let origCur: Currency | undefined;
    let origAmt: number | undefined;
    let exRate: number | undefined;

    if (vCrossEnabled && vOrigCur !== targetCur) {
      const oAmt = Number(vOrigAmount) || 0;
      const rate = Number(vExchangeRate) || 0;
      if (oAmt <= 0 || rate <= 0) return;
      origCur = vOrigCur;
      origAmt = oAmt;
      exRate = rate;
      // Converting smaller -> larger (e.g. YER/SAR -> USD or YER -> SAR): divide by rate; larger -> smaller: multiply
      const rank: Record<Currency, number> = { YER: 1, SAR: 2, USD: 3 };
      appliedAmount =
        rank[vOrigCur] < rank[targetCur] ? oAmt / rate : oAmt * rate;
      appliedAmount = Math.round(appliedAmount * 100) / 100;
    }

    if (!vCustId || appliedAmount <= 0) return;
    onAddReceiptVoucher({
      customerId: targetInv.customerId,
      invoiceId: targetInv.id,
      amount: Math.min(appliedAmount, Math.max(0, targetInv.amount - targetInv.paidAmount)),
      currency: targetCur,
      originalCurrency: origCur,
      originalAmount: origAmt,
      exchangeRate: exRate,
      date: vDate || todayIsoDate(),
      notes: vNotes.trim(),
    });
    setVAmount('');
    setVNotes('');
    setVInvoiceId('');
    setVCrossEnabled(false);
    setVOrigAmount('');
    setVExchangeRate('');
    setVoucherOpen(false);
    setNotice({
      kind: 'success',
      text: `تم إصدار سند القبض وربطه بالفاتورة #${targetInv.invoiceNumber} وتحديث الأرصدة تلقائياً.`,
    });
  };

  const handleExport = () => {
    const fileName = onExportBackup();
    setNotice({
      kind: 'success',
      text: `تم تصدير النسخة الاحتياطية المحلية للبيانات التجارية: ${fileName}`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const result = await onImportBackupFile(file);
    setNotice({
      kind: result.ok ? 'success' : 'error',
      text: result.message,
    });
  };

  return (
    <div className="sultan-canvas min-h-screen w-full max-w-full overflow-x-hidden px-3 py-3.5 sm:px-6 sm:py-5">
      <div className="no-print mx-auto w-full max-w-4xl space-y-3.5 pb-28">
        {/* Header */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="m3-expressive-btn inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#0D47A1] shadow-sm sm:h-11 sm:w-11"
            aria-label="رجوع"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-lg font-extrabold text-[#071633] sm:text-2xl">
              الحساب (دائن ومدين)
            </h1>
            <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">
              كل عملة مستقلة بالكامل ولا تُجمع العملات أبداً
            </p>
          </div>

          <SectorLogo size={38} />
        </header>

        {/* 3 Currency Summary Cards — ALWAYS side-by-side horizontally in ONE row */}
        <section className="grid grid-cols-3 gap-2 sm:gap-3">
          {CURRENCIES.map((cur) => {
            const t = totals[cur.code];
            const active = currencyFilter === cur.code;
            const dirLabel = getBalanceDirectionLabel(t.net);
            const netColor =
              t.net > 0.009
                ? 'text-[#B91C1C]'
                : t.net < -0.009
                  ? 'text-[#15803D]'
                  : 'text-[#0D47A1]';

            return (
              <button
                key={cur.code}
                type="button"
                onClick={() => setCurrencyFilter(active ? 'all' : cur.code)}
                className={`flex min-w-0 flex-col justify-between rounded-2xl border p-2 text-right shadow-sm transition sm:rounded-3xl sm:p-3.5 ${
                  active
                    ? 'border-[#0D47A1] bg-[#EFF6FF] ring-1 ring-[#0D47A1]/30'
                    : 'border-[#DBEAFE] bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold text-[#071633] sm:text-sm">
                    {CURRENCY_SHORT_LABEL[cur.code]}
                  </span>
                  <span className="rounded bg-[#E8F1FB] px-1 py-0.5 font-mono text-[9px] font-bold text-[#0D47A1] sm:px-1.5 sm:text-[10px]">
                    {cur.code}
                  </span>
                </div>

                <div className="mt-1.5 space-y-1 sm:mt-2.5 sm:space-y-1.5">
                  <div className="flex items-center justify-between gap-0.5 text-[9px] sm:text-xs">
                    <span className="font-bold text-[#15803D]">دائن</span>
                    <span
                      dir="ltr"
                      className="truncate font-mono font-extrabold text-[#15803D] tabular-nums"
                    >
                      {t.totalCredit.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-0.5 text-[9px] sm:text-xs">
                    <span className="font-bold text-[#B91C1C]">مدين</span>
                    <span
                      dir="ltr"
                      className="truncate font-mono font-extrabold text-[#B91C1C] tabular-nums"
                    >
                      {t.totalDebit.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="border-t border-slate-100 pt-1">
                    <div className="flex items-center justify-between gap-0.5 text-[9px] sm:text-xs">
                      <span className="font-extrabold text-[#071633]">الصافي</span>
                      <span
                        dir="ltr"
                        className={`truncate font-mono font-extrabold tabular-nums ${netColor}`}
                      >
                        {Math.abs(t.net).toLocaleString('en-US')}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 text-[9px] font-extrabold leading-tight sm:text-[11px] ${netColor}`}
                    >
                      {dirLabel}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </section>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCustomerId}
            onChange={(e) => {
              setSelectedCustomerId(e.target.value);
              if (e.target.value !== 'all') {
                setEntryCustId(e.target.value);
                setVCustId(e.target.value);
              }
            }}
            className="min-h-[42px] min-w-[160px] flex-1 rounded-2xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold text-[#071633] outline-none sm:flex-none sm:min-w-[240px] sm:text-sm"
          >
            <option value="all">كل الزبائن</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.code}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setVCustId(
                selectedCustomerId !== 'all'
                  ? selectedCustomerId
                  : customers[0]?.id ?? '',
              );
              setVInvoiceId('');
              setVoucherOpen(true);
            }}
            className="m3-expressive-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#16A34A] px-3.5 text-xs font-extrabold text-white shadow-sm"
          >
            <Receipt className="h-4 w-4" />
            <span>سند قبض</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEntryCustId(
                selectedCustomerId !== 'all'
                  ? selectedCustomerId
                  : customers[0]?.id ?? '',
              );
              setEntryInvoiceId('');
              setAddOpen(true);
            }}
            className="m3-expressive-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#EAB308] px-3.5 text-xs font-extrabold text-[#071633] shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>مرتجع / تسوية</span>
          </button>
        </div>

        {/* Local Commercial Backup Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-white/90 px-3 py-2.5 text-[11px] shadow-sm">
          <div className="flex min-w-0 items-center gap-1.5 font-bold text-[#0D47A1]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span className="break-words">
              حفظ محلي تلقائي
              {lastBackupAt ? ` · آخر نسخة: ${formatDateTime(lastBackupAt)}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] px-2.5 font-extrabold text-[#0D47A1]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير نسخة</span>
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-300 bg-[#FEF9E7] px-2.5 font-extrabold text-[#92400E]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>استعادة نسخة</span>
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>

        {notice && (
          <div
            className={`break-words rounded-2xl border p-3 text-xs font-bold ${
              notice.kind === 'success'
                ? 'border-emerald-200 bg-[#ECFDF5] text-[#065F46]'
                : 'border-red-200 bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Mobile Movement Cards (ZERO horizontal scroll!) */}
        <div className="space-y-2.5 md:hidden">
          {entriesWithRunning.length === 0 ? (
            <div className="rounded-3xl border border-[#DBEAFE] bg-white p-6 text-center text-sm font-bold text-slate-400">
              لا توجد قيود محاسبية مطابقة.
            </div>
          ) : (
            entriesWithRunning.map(({ entry, runningBalance }) => {
              const cust = customers.find((c) => c.id === entry.customerId);
              const dirLabel = getBalanceDirectionLabel(runningBalance);
              const balColor =
                runningBalance > 0.009
                  ? 'text-[#B91C1C]'
                  : runningBalance < -0.009
                    ? 'text-[#15803D]'
                    : 'text-[#0D47A1]';

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[#DBEAFE] bg-white p-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="break-words text-sm font-extrabold text-[#071633]">
                          {cust?.name ?? 'زبون'}
                        </span>
                        <span className="rounded-md bg-[#E8F1FB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0D47A1]">
                          {CURRENCY_SHORT_LABEL[entry.currency]}
                        </span>
                        {entry.voucherNumber && (
                          <span className="rounded-md bg-[#DCFCE7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                            #{entry.voucherNumber}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 break-words text-xs text-slate-600">
                        {entry.description}
                      </p>
                      <div className="mt-1 font-mono text-[10px] font-semibold text-slate-400">
                        {entry.date}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="إلغاء وحذف القيد"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-2 text-center">
                    <div className="rounded-xl bg-[#FEF2F2] px-1.5 py-1">
                      <div className="text-[9px] font-bold text-[#B91C1C]">مدين</div>
                      <div
                        dir="ltr"
                        className="font-mono text-[11px] font-extrabold text-[#B91C1C] tabular-nums"
                      >
                        {entry.debit > 0 ? entry.debit.toLocaleString('en-US') : '—'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#ECFDF5] px-1.5 py-1">
                      <div className="text-[9px] font-bold text-[#15803D]">دائن</div>
                      <div
                        dir="ltr"
                        className="font-mono text-[11px] font-extrabold text-[#15803D] tabular-nums"
                      >
                        {entry.credit > 0 ? entry.credit.toLocaleString('en-US') : '—'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FBFF] px-1.5 py-1">
                      <div className="text-[9px] font-bold text-slate-500">الرصيد</div>
                      <div
                        dir="ltr"
                        className={`font-mono text-[11px] font-extrabold tabular-nums ${balColor}`}
                      >
                        {Math.abs(runningBalance) <= 0.009
                          ? '0'
                          : Math.abs(runningBalance).toLocaleString('en-US')}
                      </div>
                      <div className={`text-[9px] font-bold leading-tight ${balColor}`}>
                        {dirLabel}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Ledger Movements Table */}
        <div className="hidden overflow-hidden rounded-3xl border border-[#DBEAFE] bg-white shadow-sm md:block">
          <table className="w-full table-fixed text-right text-xs lg:text-sm">
            <thead className="bg-[#071E4A] text-white">
              <tr>
                <th className="w-[13%] p-3">التاريخ</th>
                <th className="w-[33%] p-3">الزبون / البيان</th>
                <th className="w-[10%] p-3">العملة</th>
                <th className="w-[12%] p-3">مدين</th>
                <th className="w-[12%] p-3">دائن</th>
                <th className="w-[14%] p-3">الرصيد</th>
                <th className="w-[6%] p-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entriesWithRunning.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center font-bold text-slate-400">
                    لا توجد قيود محاسبية مطابقة.
                  </td>
                </tr>
              ) : (
                entriesWithRunning.map(({ entry, runningBalance }) => {
                  const cust = customers.find((c) => c.id === entry.customerId);
                  const dirLabel = getBalanceDirectionLabel(runningBalance);
                  const balColor =
                    runningBalance > 0.009
                      ? 'text-[#B91C1C]'
                      : runningBalance < -0.009
                        ? 'text-[#15803D]'
                        : 'text-[#0D47A1]';
                  return (
                    <tr key={entry.id} className="hover:bg-[#F8FBFF]">
                      <td className="p-3 font-mono text-xs text-slate-600 tabular-nums">
                        {entry.date}
                      </td>
                      <td className="break-words p-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[#071633]">
                          <span>{cust?.name ?? 'زبون'}</span>
                          {entry.voucherNumber && (
                            <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                              #{entry.voucherNumber}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{entry.description}</div>
                      </td>
                      <td className="p-3">
                        <span className="rounded-lg bg-[#E8F1FB] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0D47A1]">
                          {CURRENCY_SHORT_LABEL[entry.currency]}
                        </span>
                      </td>
                      <td className="p-3 font-mono font-bold text-[#B91C1C] tabular-nums">
                        {entry.debit > 0 ? entry.debit.toLocaleString('en-US') : '—'}
                      </td>
                      <td className="p-3 font-mono font-bold text-[#15803D] tabular-nums">
                        {entry.credit > 0 ? entry.credit.toLocaleString('en-US') : '—'}
                      </td>
                      <td className={`p-3 font-mono text-xs font-extrabold tabular-nums ${balColor}`}>
                        <div>
                          {Math.abs(runningBalance) <= 0.009
                            ? '0'
                            : Math.abs(runningBalance).toLocaleString('en-US')}
                        </div>
                        <div className="font-sans text-[10px] font-bold">{dirLabel}</div>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="text-slate-400 hover:text-red-600"
                          aria-label="حذف"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Sticky Blue Print A4 + Green WhatsApp PDF (BOTH open unified preview first!) */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#DBEAFE] bg-white/95 px-3 py-3 backdrop-blur-md sm:px-4">
        <div className="mx-auto flex max-w-4xl gap-2.5 sm:gap-3">
          <button
            type="button"
            disabled={!activeCustomer}
            onClick={() => handleOpenPreview('print')}
            className="m3-expressive-btn flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#0D47A1] text-xs font-extrabold text-white shadow-md disabled:opacity-50 sm:min-h-[48px] sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة كشف A4</span>
          </button>
          <button
            type="button"
            disabled={!activeCustomer || busyPdf}
            onClick={() => handleOpenPreview('whatsapp')}
            className="m3-expressive-btn flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#16A34A] text-xs font-extrabold text-white shadow-md disabled:opacity-50 sm:min-h-[48px] sm:text-sm"
          >
            <MessageCircle className="h-4 w-4" />
            <span>إرسال واتساب PDF</span>
          </button>
        </div>
      </div>

      {/* Unified Pre-Send / Pre-Print A4 Preview Modal */}
      {previewOpen && activeCustomer && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 p-2.5 sm:p-4"
          onClick={() => !busyPdf && setPreviewOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto max-w-4xl space-y-3 rounded-3xl bg-white p-3.5 shadow-2xl sm:p-5"
          >
            <div className="no-print flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#071633] sm:text-base">
                  معاينة قبل {previewMode === 'whatsapp' ? 'الإرسال بالواتساب' : 'الطباعة A4'} —{' '}
                  {activeCustomer.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  هذه المعاينة مطابقة تماماً لما سيطبع ويُرسل بصيغة PDF
                </p>
              </div>
              <button
                type="button"
                disabled={busyPdf}
                onClick={() => setPreviewOpen(false)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Editable Phone & WhatsApp Message */}
            <div className="no-print grid grid-cols-1 gap-2.5 rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0D47A1]">
                  رقم جوال العميل (واتساب)
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={sharePhone}
                  onChange={(e) => setSharePhone(e.target.value)}
                  placeholder="777123456"
                  className="min-h-[40px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 font-mono text-sm font-bold outline-none focus:border-[#0D47A1]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-extrabold text-[#0D47A1]">
                  نص الرسالة
                </label>
                <textarea
                  rows={2}
                  value={shareMessage}
                  onChange={(e) => setShareMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#BFDBFE] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0D47A1]"
                />
              </div>
            </div>

            {/* Optional Bank Statement Period Filter (drives Opening Balance) */}
            <div className="no-print grid grid-cols-2 gap-2.5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-3 sm:grid-cols-3 sm:items-end">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0D47A1]">
                  من تاريخ (لحساب الافتتاحي)
                </label>
                <input
                  type="date"
                  value={stmtFromDate}
                  onChange={(e) => setStmtFromDate(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[#BFDBFE] bg-white px-2.5 font-mono text-xs outline-none focus:border-[#0D47A1]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0D47A1]">
                  إلى تاريخ
                </label>
                <input
                  type="date"
                  value={stmtToDate}
                  onChange={(e) => setStmtToDate(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[#BFDBFE] bg-white px-2.5 font-mono text-xs outline-none focus:border-[#0D47A1]"
                />
              </div>
              <div className="col-span-2 flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => {
                    setStmtFromDate('');
                    setStmtToDate('');
                  }}
                  className="min-h-[38px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-[11px] font-extrabold text-[#0D47A1] sm:w-auto"
                >
                  عرض كامل الحركة
                </button>
              </div>
            </div>

            {/* Exact A4 Preview (Responsive on phone, full table on desktop/print!) */}
            <div ref={printRef} className="overflow-hidden rounded-xl">
              <StatementA4View
                customer={activeCustomer}
                entries={statementEntries}
                statementId="statement-a4-print"
                fromDate={stmtFromDate}
                toDate={stmtToDate}
              />
            </div>

            {/* Zero-leak exact A4-width render node (full 794px layout, opacity 1, never visible on screen) */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed left-0 top-0 h-0 w-0 overflow-hidden"
            >
              <div className="w-[794px] bg-white">
                <div ref={pdfExportRef}>
                  <StatementA4View
                    customer={activeCustomer}
                    entries={statementEntries}
                    forceTableLayout
                    fromDate={stmtFromDate}
                    toDate={stmtToDate}
                  />
                </div>
              </div>
            </div>

            {/* Live PDF Readiness Indicator */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] px-3 py-2 text-[11px] font-bold">
              {preparingPdf ? (
                <span className="text-[#0D47A1]">جارٍ تجهيز ملف PDF عالي الدقة للإرفاق...</span>
              ) : preparedPdf && preparedPdf.key === currentPdfKey ? (
                <span className="text-[#15803D]">
                  ملف PDF جاهز للإرفاق ({Math.max(1, Math.round(preparedPdf.blob.size / 1024))} KB) — {preparedPdf.normalizedName}
                </span>
              ) : pdfError ? (
                <span className="text-[#B91C1C]">تعذر تجهيز ملف PDF: {pdfError}</span>
              ) : (
                <span className="text-slate-500">سيُجهَّز ملف PDF تلقائياً للإرفاق</span>
              )}
            </div>

            {/* Inline status / error notice visible INSIDE modal */}
            {notice && (
              <div
                className={`no-print break-words rounded-2xl border p-3 text-xs font-bold ${
                  notice.kind === 'success'
                    ? 'border-emerald-200 bg-[#ECFDF5] text-[#065F46]'
                    : 'border-red-200 bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {notice.text}
              </div>
            )}

            {/* Preview Action Buttons */}
            <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-[#DBEAFE] pt-3">
              <button
                type="button"
                disabled={busyPdf}
                onClick={() => setPreviewOpen(false)}
                className="min-h-[44px] rounded-2xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busyPdf || preparingPdf}
                onClick={handleDownloadPdfOnly}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#0D47A1] bg-[#EFF6FF] px-4 text-xs font-extrabold text-[#0D47A1] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>تحميل PDF</span>
              </button>
              <button
                type="button"
                disabled={busyPdf}
                onClick={handleConfirmPrint}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#0D47A1] px-4 text-xs font-extrabold text-white shadow"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة A4</span>
              </button>
              <button
                type="button"
                disabled={busyPdf}
                onClick={handleConfirmSendWhatsApp}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#16A34A] px-5 text-xs font-extrabold text-white shadow disabled:opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                <span>
                  {busyPdf
                    ? 'جارٍ التجهيز...'
                    : preparingPdf
                      ? 'جارٍ تجهيز PDF...'
                      : 'إرسال PDF بالواتساب'}
                </span>
              </button>
              {directWhatsappUrl && (
                <a
                  href={directWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#16A34A] bg-[#ECFDF5] px-4 text-xs font-extrabold text-[#15803D]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>فتح واتساب</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Issue Receipt Voucher Modal (سند قبض) */}
      {voucherOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setVoucherOpen(false)}
        >
          <form
            onSubmit={handleSubmitVoucher}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-md space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-[#16A34A]" />
                <h3 className="text-base font-extrabold text-[#071633]">
                  إصدار سند قبض (دائن له)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVoucherOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <select
              value={vCustId}
              onChange={(e) => {
                setVCustId(e.target.value);
                setVInvoiceId('');
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm font-bold outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              required
              value={vInvoiceId}
              onChange={(e) => {
                setVInvoiceId(e.target.value);
                const found = openInvoicesForVoucher.find(
                  (i) => i.id === e.target.value,
                );
                if (found) {
                  setVCur(found.currency);
                  setVAmount(String(found.amount - found.paidAmount));
                }
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none"
            >
              <option value="">— اختر الفاتورة المرتبطة (إلزامي) —</option>
              {openInvoicesForVoucher.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  فاتورة #{inv.invoiceNumber} — متبقي{' '}
                  {formatAmount(inv.amount - inv.paidAmount, inv.currency)}
                  {inv.docStatus === 'draft' ? ' (مسودة — ستُعتمد وتُقفل)' : ''}
                </option>
              ))}
            </select>
            {openInvoicesForVoucher.length === 0 && (
              <p className="text-[11px] font-bold text-[#B91C1C]">
                لا توجد فواتير مفتوحة لهذا الزبون — يجب اختيار فاتورة لإصدار سند قبض.
              </p>
            )}

            {/* Cross-currency toggle */}
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#F8FBFF] px-3 py-2 text-xs font-bold text-[#0D47A1]">
              <input
                type="checkbox"
                checked={vCrossEnabled}
                onChange={(e) => setVCrossEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#0D47A1]"
              />
              <span>السداد بعملة مختلفة (مع سعر الصرف)</span>
            </label>

            {vCrossEnabled ? (
              <div className="space-y-2 rounded-2xl border border-amber-200 bg-[#FFFBEB] p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#92400E]">
                      عملة السداد المستلمة
                    </label>
                    <select
                      value={vOrigCur}
                      onChange={(e) => setVOrigCur(e.target.value as Currency)}
                      className="min-h-[38px] w-full rounded-xl border border-amber-300 bg-white px-2 text-xs font-bold outline-none"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#92400E]">
                      عملة الحساب / الفاتورة
                    </label>
                    <select
                      value={vCur}
                      disabled={Boolean(vInvoiceId)}
                      onChange={(e) => setVCur(e.target.value as Currency)}
                      className="min-h-[38px] w-full rounded-xl border border-amber-300 bg-white px-2 text-xs font-bold outline-none disabled:bg-slate-100"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="any"
                    value={vOrigAmount}
                    onChange={(e) => setVOrigAmount(e.target.value)}
                    dir="ltr"
                    min={0.01}
                    placeholder="المبلغ الأصلي المستلم"
                    className="min-h-[40px] rounded-xl border border-amber-300 bg-white px-3 font-mono text-xs font-bold outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    value={vExchangeRate}
                    onChange={(e) => setVExchangeRate(e.target.value)}
                    dir="ltr"
                    min={0.0001}
                    placeholder="سعر الصرف (مثال 530)"
                    className="min-h-[40px] rounded-xl border border-amber-300 bg-white px-3 font-mono text-xs font-bold outline-none"
                  />
                </div>
                {Number(vOrigAmount) > 0 && Number(vExchangeRate) > 0 && (
                  <div className="rounded-lg bg-white px-2.5 py-1.5 text-center text-[11px] font-extrabold text-[#0D47A1]">
                    المعادل المخصوم:{' '}
                    <span dir="ltr" className="font-mono">
                      {(() => {
                        const rank: Record<Currency, number> = {
                          YER: 1,
                          SAR: 2,
                          USD: 3,
                        };
                        const o = Number(vOrigAmount);
                        const r = Number(vExchangeRate);
                        const val =
                          vOrigCur === vCur
                            ? o
                            : rank[vOrigCur] < rank[vCur]
                              ? o / r
                              : o * r;
                        return `${(Math.round(val * 100) / 100).toLocaleString(
                          'en-US',
                        )} ${CURRENCY_SHORT_LABEL[vCur]}`;
                      })()}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="any"
                  value={vAmount}
                  onChange={(e) => setVAmount(e.target.value)}
                  dir="ltr"
                  min={0.01}
                  placeholder="المبلغ المقبوض"
                  className="min-h-[42px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm font-bold outline-none"
                />
                <select
                  value={vCur}
                  disabled={Boolean(vInvoiceId)}
                  onChange={(e) => setVCur(e.target.value as Currency)}
                  className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none disabled:bg-slate-100"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              type="date"
              value={vDate}
              onChange={(e) => setVDate(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
            />
            <input
              type="text"
              value={vNotes}
              onChange={(e) => setVNotes(e.target.value)}
              placeholder="ملاحظات / طريقة القبض (نقد / حوالة)"
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={!vInvoiceId}
              className="min-h-[46px] w-full rounded-2xl bg-[#16A34A] text-sm font-extrabold text-white disabled:opacity-50"
            >
              اعتماد وإصدار سند القبض
            </button>
          </form>
        </div>
      )}

      {/* Add Manual Entry Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAddManual}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-md space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h3 className="text-lg font-extrabold text-[#071633]">
                مرتجع / تسوية مرتبطة بفاتورة
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <select
              value={entryCustId}
              onChange={(e) => {
                setEntryCustId(e.target.value);
                setEntryInvoiceId('');
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm font-bold outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              required
              value={entryInvoiceId}
              onChange={(e) => {
                setEntryInvoiceId(e.target.value);
                const found = approvedInvoicesForAdjustment.find(
                  (i) => i.id === e.target.value,
                );
                if (found) setEntryCur(found.currency);
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none"
            >
              <option value="">— اختر الفاتورة المعتمدة (إلزامي) —</option>
              {approvedInvoicesForAdjustment.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  فاتورة #{inv.invoiceNumber} — {formatAmount(inv.amount, inv.currency)}
                </option>
              ))}
            </select>
            {approvedInvoicesForAdjustment.length === 0 && (
              <p className="text-[11px] font-bold text-[#B91C1C]">
                لا توجد فواتير معتمدة لهذا الزبون لربط المرتجع أو التسوية بها.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEntryTypeKind('return');
                  setEntryKind('credit');
                }}
                className={`min-h-[40px] rounded-xl text-xs font-extrabold ${
                  entryTypeKind === 'return'
                    ? 'bg-[#BE123C] text-white'
                    : 'border border-[#DBEAFE] bg-white text-slate-600'
                }`}
              >
                مرتجع (دائن له)
              </button>
              <button
                type="button"
                onClick={() => setEntryTypeKind('adjustment')}
                className={`min-h-[40px] rounded-xl text-xs font-extrabold ${
                  entryTypeKind === 'adjustment'
                    ? 'bg-[#0D47A1] text-white'
                    : 'border border-[#DBEAFE] bg-white text-slate-600'
                }`}
              >
                تسوية حساب
              </button>
            </div>
            {entryTypeKind === 'adjustment' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEntryKind('credit')}
                  className={`min-h-[38px] rounded-xl text-xs font-extrabold ${
                    entryKind === 'credit'
                      ? 'bg-[#16A34A] text-white'
                      : 'border border-[#DBEAFE] bg-white text-slate-600'
                  }`}
                >
                  دائن (له)
                </button>
                <button
                  type="button"
                  onClick={() => setEntryKind('debit')}
                  className={`min-h-[38px] rounded-xl text-xs font-extrabold ${
                    entryKind === 'debit'
                      ? 'bg-[#DC2626] text-white'
                      : 'border border-[#DBEAFE] bg-white text-slate-600'
                  }`}
                >
                  مدين (عليه)
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                required
                min={0.01}
                step="any"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                dir="ltr"
                placeholder="المبلغ"
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm font-bold outline-none"
              />
              <select
                value={entryCur}
                disabled={Boolean(entryInvoiceId)}
                onChange={(e) => setEntryCur(e.target.value as Currency)}
                className="min-h-[42px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-bold outline-none disabled:bg-slate-100"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm outline-none"
            />
            <input
              type="text"
              required
              value={entryDesc}
              onChange={(e) => setEntryDesc(e.target.value)}
              placeholder="سبب المرتجع أو التسوية *"
              className="min-h-[42px] w-full rounded-xl border border-[#BFDBFE] px-3 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={!entryInvoiceId || Number(entryAmount) <= 0 || !entryDesc.trim()}
              className="min-h-[46px] w-full rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white disabled:opacity-50"
            >
              ترحيل الحركة المرتبطة بالفاتورة
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
