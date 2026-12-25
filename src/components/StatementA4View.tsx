import { BRAND_INFO, CURRENCIES } from '../constants';
import { Currency, Customer, LedgerEntry } from '../types';
import { formatArabicDate, todayIsoDate } from '../utils/format';
import { SectorLogo } from './SectorLogo';

interface StatementA4ViewProps {
  customer: Customer;
  entries: LedgerEntry[];
  statementId?: string;
  forceTableLayout?: boolean;
  fromDate?: string;
  toDate?: string;
}

const CURRENCY_SHORT: Record<Currency, string> = {
  YER: 'يمني',
  SAR: 'سعودي',
  USD: 'دولار',
};

const formatNum = (val: number): string =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(val);

function formatDateTimeCell(dateStr: string, createdAt: string): string {
  try {
    const dt = new Date(createdAt);
    if (Number.isNaN(dt.getTime())) return dateStr;
    const h = dt.getHours();
    const m = String(dt.getMinutes()).padStart(2, '0');
    const period = h >= 12 ? 'م' : 'ص';
    const h12 = String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0');
    return `${dateStr} ${h12}:${m} ${period}`;
  } catch {
    return dateStr;
  }
}

function balanceShortLabel(net: number): string {
  if (net > 0.009) return `عليه ${formatNum(Math.abs(net))}`;
  if (net < -0.009) return `له ${formatNum(Math.abs(net))}`;
  return '0';
}

function buildDescriptionLine(entry: LedgerEntry): string {
  const base = entry.description;
  if (
    entry.originalCurrency &&
    entry.originalCurrency !== entry.currency &&
    entry.originalAmount &&
    entry.exchangeRate &&
    !base.includes('بسعر')
  ) {
    return `${base} - سداد ${formatNum(entry.originalAmount)} ${
      CURRENCY_SHORT[entry.originalCurrency]
    } (بسعر ${entry.exchangeRate}) = ${formatNum(entry.credit || entry.debit)} ${
      CURRENCY_SHORT[entry.currency]
    }`;
  }
  return base;
}

/**
 * Exact statement layout matching the user's attached reference image:
 * - Clean white header with store name & General Manager ONLY (zero Sultan/author names).
 * - Customer bar + report date.
 * - 3 top summary cards for YER, SAR, USD: له، عليه، الصافي.
 * - Separate table per currency with count badge:
 *   التاريخ والوقت | البيان ومرجع المستند | مدين عليه | دائن له | الرصيد المتبقي بعد العملية
 * - First row ALWAYS: رصيد افتتاحي سابق.
 * - Cross-currency payments show original amount, currency, and exchange rate in البيان.
 * - Final row: الرصيد الختامي النهائي.
 */
export function StatementA4View({
  customer,
  entries,
  statementId,
  forceTableLayout = false,
  fromDate = '',
  toDate = '',
}: StatementA4ViewProps) {
  const customerEntries = entries
    .filter((e) => e.customerId === customer.id)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    );

  // Per-currency summary totals for the 3 top cards (always ordered YER, SAR, USD)
  const currencySummaries = CURRENCIES.map((cur) => {
    const allRows = customerEntries.filter((e) => e.currency === cur.code);
    let openingBalance = 0;
    const periodRows: LedgerEntry[] = [];
    for (const entry of allRows) {
      if (fromDate && entry.date < fromDate) {
        openingBalance += entry.debit - entry.credit;
        continue;
      }
      if (toDate && entry.date > toDate) {
        continue;
      }
      periodRows.push(entry);
    }

    let totalDebit = 0;
    let totalCredit = 0;
    let running = openingBalance;
    const computedRows = periodRows.map((entry) => {
      totalDebit += entry.debit;
      totalCredit += entry.credit;
      running += entry.debit - entry.credit;
      return { entry, running };
    });

    const net = running;
    return {
      cur,
      allRowsCount: allRows.length,
      openingBalance,
      openingDateTime:
        periodRows.length > 0
          ? formatDateTimeCell(fromDate || periodRows[0].date, periodRows[0].createdAt)
          : allRows.length > 0
            ? formatDateTimeCell(fromDate || allRows[0].date, allRows[0].createdAt)
            : '—',
      computedRows,
      totalDebit,
      totalCredit,
      net,
    };
  });

  const activeCurrencyBlocks = currencySummaries.filter(
    (s) => s.computedRows.length > 0 || Math.abs(s.openingBalance) > 0.009,
  );

  return (
    <div
      id={statementId}
      dir="rtl"
      className="mx-auto w-full max-w-[210mm] rounded-xl border border-[#dbeafe] bg-white p-3.5 text-[#0f172a] shadow-sm sm:p-6"
      style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
    >
      {/* Clean Report Header — Store Name + General Manager ONLY */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#cbd5e1] bg-white px-4 py-3"
        style={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1' }}
      >
        <div className="flex items-center gap-2.5">
          <SectorLogo size={42} />
          <div>
            <h1 className="text-base font-extrabold text-[#071633] sm:text-lg">
              {BRAND_INFO.projectName}
            </h1>
            <p className="text-[11px] font-semibold text-[#0D47A1] sm:text-xs">
              {BRAND_INFO.supervisor}
            </p>
          </div>
        </div>
        <div className="text-right text-[11px] font-semibold text-[#475569] sm:text-left sm:text-xs">
          <div className="font-extrabold text-[#0D47A1]">كشف حساب مالي</div>
          <div>تاريخ التقرير: {formatArabicDate(todayIsoDate())}</div>
        </div>
      </div>

      {/* Customer Metadata Bar */}
      <div
        className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-xs"
        style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }}
      >
        <div>
          <span className="font-extrabold text-[#071633]">
            العميل: {customer.name}
          </span>
          <div className="mt-0.5 text-[11px] text-[#475569]">
            رقم الهاتف:{' '}
            <span className="font-mono font-bold tabular-nums" dir="ltr">
              {customer.phone || 'غير مسجل'}
            </span>
          </div>
        </div>
        <div className="text-right sm:text-left">
          <div className="text-[10px] font-semibold text-[#64748b]">
            {fromDate || toDate
              ? `الفترة: ${fromDate || 'البداية'} إلى ${toDate || 'اليوم'}`
              : 'كامل الحركة (من الأقدم إلى الأحدث)'}
          </div>
        </div>
      </div>

      {/* 3 Top Currency Summary Cards: له، عليه، والصافي */}
      <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2.5">
        {currencySummaries.map(({ cur, totalCredit, totalDebit, net }) => {
          const isOwedToUs = net > 0.009; // عليه
          const isWeOwe = net < -0.009; // له
          const borderColor = isOwedToUs
            ? '#f59e0b'
            : isWeOwe
              ? '#60a5fa'
              : '#cbd5e1';
          const bgTint = isOwedToUs
            ? '#fffbeb'
            : isWeOwe
              ? '#eff6ff'
              : '#f8fafc';
          const netColor = isOwedToUs
            ? '#b91c1c'
            : isWeOwe
              ? '#1d4ed8'
              : '#334155';

          return (
            <div
              key={cur.code}
              className="flex min-w-0 flex-col justify-between rounded-lg border px-1.5 py-2 text-center sm:px-3 sm:py-2.5"
              style={{ borderColor, backgroundColor: bgTint }}
            >
              <div className="text-[10px] font-extrabold text-[#071633] sm:text-xs">
                {cur.label} ({cur.code})
              </div>
              <div className="mt-1 space-y-0.5 text-[9px] font-bold sm:text-[11px]">
                <div className="text-[#1d4ed8]">
                  له:{' '}
                  <span className="font-mono tabular-nums">
                    {formatNum(totalCredit)} {cur.symbol}
                  </span>
                </div>
                <div className="text-[#b91c1c]">
                  عليه:{' '}
                  <span className="font-mono tabular-nums">
                    {formatNum(totalDebit)} {cur.symbol}
                  </span>
                </div>
              </div>
              <div
                className="mt-1.5 border-t pt-1 text-[9px] font-extrabold leading-tight sm:text-[11px]"
                style={{ borderColor: '#cbd5e1', color: netColor }}
              >
                {isOwedToUs
                  ? `الصافي: عليه ${formatNum(Math.abs(net))} ${cur.symbol}`
                  : isWeOwe
                    ? `الصافي: له ${formatNum(Math.abs(net))} ${cur.symbol}`
                    : 'الصافي: 0 - الحساب متساوي'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Separate Independent Statement Table per Currency */}
      {activeCurrencyBlocks.length === 0 ? (
        <div className="mt-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs font-bold text-[#64748b]">
          لا توجد حركات مالية مسجلة لهذا العميل في الفترة المحددة.
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {activeCurrencyBlocks.map(
            ({
              cur,
              openingBalance,
              openingDateTime,
              computedRows,
              totalDebit,
              totalCredit,
              net,
            }) => {
              const isFinalOwed = net > 0.009;
              const isFinalCredit = net < -0.009;
              const finalColor = isFinalOwed
                ? '#b91c1c'
                : isFinalCredit
                  ? '#1d4ed8'
                  : '#0f172a';
              const finalLabel = isFinalOwed
                ? `الصافي: عليه ${formatNum(Math.abs(net))}`
                : isFinalCredit
                  ? `الصافي: له ${formatNum(Math.abs(net))}`
                  : 'الحساب متساوي';

              return (
                <section key={cur.code} className="space-y-1.5">
                  {/* Section Title Bar */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#cbd5e1] pb-1">
                    <h2 className="text-xs font-extrabold text-[#071633] sm:text-sm">
                      كشف الحساب: {CURRENCY_SHORT[cur.code]} ({cur.code})
                    </h2>
                    <span className="text-[11px] font-bold text-[#475569]">
                      {computedRows.length} حركة
                    </span>
                  </div>

                  {/* Mobile Clean Cards View (ZERO overlap, ZERO clipping!) */}
                  {!forceTableLayout && (
                    <div className="space-y-2 md:hidden print:hidden">
                      {/* Opening Balance Card */}
                      <div
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] px-3 py-2"
                        style={{ backgroundColor: '#f8fafc' }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-extrabold text-[#071633]">
                            رصيد افتتاحي سابق
                          </div>
                          <div
                            className="font-mono text-[10px] text-[#64748b] tabular-nums"
                            dir="ltr"
                          >
                            {openingDateTime}
                          </div>
                        </div>
                        <div
                          className="shrink-0 font-mono text-xs font-extrabold tabular-nums"
                          style={{
                            color:
                              openingBalance > 0.009
                                ? '#b91c1c'
                                : openingBalance < -0.009
                                  ? '#1d4ed8'
                                  : '#334155',
                          }}
                        >
                          {balanceShortLabel(openingBalance)}
                        </div>
                      </div>

                      {computedRows.map(({ entry, running }) => {
                        const balColor =
                          running > 0.009
                            ? '#b91c1c'
                            : running < -0.009
                              ? '#1d4ed8'
                              : '#334155';
                        return (
                          <div
                            key={entry.id}
                            className="space-y-1.5 rounded-lg border border-[#e2e8f0] bg-white p-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 break-words text-[11px] font-bold leading-snug text-[#0f172a]">
                                <span className="ml-1 text-[10px] font-extrabold text-[#475569]">
                                  البيان:
                                </span>
                                {buildDescriptionLine(entry)}
                              </div>
                              <span
                                className="shrink-0 font-mono text-[9px] font-semibold text-[#64748b] tabular-nums"
                                dir="ltr"
                              >
                                {formatDateTimeCell(entry.date, entry.createdAt)}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                              <div
                                className="rounded px-1.5 py-1"
                                style={{ backgroundColor: '#fef2f2' }}
                              >
                                <div className="text-[9px] font-bold text-[#b91c1c]">
                                  مدين عليه
                                </div>
                                <div
                                  dir="ltr"
                                  className="font-mono font-extrabold text-[#b91c1c] tabular-nums"
                                >
                                  {entry.debit > 0 ? formatNum(entry.debit) : '—'}
                                </div>
                              </div>
                              <div
                                className="rounded px-1.5 py-1"
                                style={{ backgroundColor: '#eff6ff' }}
                              >
                                <div className="text-[9px] font-bold text-[#1d4ed8]">
                                  دائن له
                                </div>
                                <div
                                  dir="ltr"
                                  className="font-mono font-extrabold text-[#1d4ed8] tabular-nums"
                                >
                                  {entry.credit > 0 ? formatNum(entry.credit) : '—'}
                                </div>
                              </div>
                              <div
                                className="rounded px-1.5 py-1"
                                style={{ backgroundColor: '#f8fafc' }}
                              >
                                <div className="text-[9px] font-bold text-[#475569]">
                                  الرصيد المتبقي
                                </div>
                                <div
                                  className="font-mono font-extrabold tabular-nums"
                                  style={{ color: balColor }}
                                >
                                  {balanceShortLabel(running)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* Mobile Closing Row */}
                      <div
                        className="rounded-lg border border-[#cbd5e1] p-2.5"
                        style={{ backgroundColor: '#f1f5f9' }}
                      >
                        <div className="mb-1.5 text-[11px] font-extrabold text-[#071633]">
                          الرصيد الختامي النهائي ({cur.symbol})
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-extrabold">
                          <div className="rounded bg-white px-1.5 py-1 text-[#b91c1c]">
                            <div className="text-[9px]">مدين عليه</div>
                            <div dir="ltr" className="font-mono tabular-nums">
                              {formatNum(totalDebit)}
                            </div>
                          </div>
                          <div className="rounded bg-white px-1.5 py-1 text-[#1d4ed8]">
                            <div className="text-[9px]">دائن له</div>
                            <div dir="ltr" className="font-mono tabular-nums">
                              {formatNum(totalCredit)}
                            </div>
                          </div>
                          <div
                            className="rounded bg-white px-1.5 py-1"
                            style={{ color: finalColor }}
                          >
                            <div className="text-[9px]">الصافي</div>
                            <div className="font-mono tabular-nums">{finalLabel}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Desktop / Print / A4 PDF Exact 5-Column Table */}
                  <div
                    className={
                      forceTableLayout
                        ? 'block overflow-hidden rounded-lg border border-[#cbd5e1]'
                        : 'hidden overflow-hidden rounded-lg border border-[#cbd5e1] md:block print:block'
                    }
                  >
                    <table className="w-full table-fixed border-collapse text-center text-[11px]">
                      <thead>
                        <tr
                          className="border-b border-[#cbd5e1] font-extrabold text-[#0f172a]"
                          style={{ backgroundColor: '#e2e8f0' }}
                        >
                          <th className="w-[18%] border-l border-[#cbd5e1] px-2 py-2">
                            التاريخ والوقت
                          </th>
                          <th className="w-[36%] border-l border-[#cbd5e1] px-2 py-2 text-right">
                            البيان ومرجع المستند
                          </th>
                          <th className="w-[14%] border-l border-[#cbd5e1] px-2 py-2">
                            مدين عليه
                          </th>
                          <th className="w-[14%] border-l border-[#cbd5e1] px-2 py-2">
                            دائن له
                          </th>
                          <th className="w-[18%] px-2 py-2">
                            الرصيد المتبقي بعد العملية
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* First Row ALWAYS: رصيد افتتاحي سابق */}
                        <tr
                          className="border-b border-[#e2e8f0] font-bold"
                          style={{ backgroundColor: '#f8fafc' }}
                        >
                          <td
                            dir="ltr"
                            className="border-l border-[#e2e8f0] px-2 py-2 font-mono text-[10px] text-[#334155] tabular-nums"
                          >
                            {openingDateTime}
                          </td>
                          <td className="border-l border-[#e2e8f0] px-2 py-2 text-right font-extrabold text-[#0f172a]">
                            رصيد افتتاحي سابق
                          </td>
                          <td className="border-l border-[#e2e8f0] px-2 py-2 text-[#b91c1c]">
                            —
                          </td>
                          <td className="border-l border-[#e2e8f0] px-2 py-2 text-[#1d4ed8]">
                            —
                          </td>
                          <td
                            className="px-2 py-2 font-mono text-[11px] font-extrabold tabular-nums"
                            style={{
                              color:
                                openingBalance > 0.009
                                  ? '#b91c1c'
                                  : openingBalance < -0.009
                                    ? '#1d4ed8'
                                    : '#334155',
                            }}
                          >
                            {balanceShortLabel(openingBalance)}
                          </td>
                        </tr>

                        {/* Chronological Entries (oldest -> newest) */}
                        {computedRows.map(({ entry, running }) => {
                          const balColor =
                            running > 0.009
                              ? '#b91c1c'
                              : running < -0.009
                                ? '#1d4ed8'
                                : '#334155';
                          return (
                            <tr
                              key={entry.id}
                              className="border-b border-[#e2e8f0] last:border-b-0"
                            >
                              <td
                                dir="ltr"
                                className="border-l border-[#e2e8f0] px-2 py-2 font-mono text-[10px] text-[#475569] tabular-nums"
                              >
                                {formatDateTimeCell(entry.date, entry.createdAt)}
                              </td>
                              <td className="break-words border-l border-[#e2e8f0] px-2 py-2 text-right text-[#0f172a]">
                                {buildDescriptionLine(entry)}
                              </td>
                              <td
                                dir="ltr"
                                className="border-l border-[#e2e8f0] px-2 py-2 font-mono font-bold text-[#b91c1c] tabular-nums"
                              >
                                {entry.debit > 0 ? formatNum(entry.debit) : '—'}
                              </td>
                              <td
                                dir="ltr"
                                className="border-l border-[#e2e8f0] px-2 py-2 font-mono font-bold text-[#1d4ed8] tabular-nums"
                              >
                                {entry.credit > 0 ? formatNum(entry.credit) : '—'}
                              </td>
                              <td
                                className="px-2 py-2 font-mono font-extrabold tabular-nums"
                                style={{ color: balColor }}
                              >
                                {balanceShortLabel(running)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr
                          className="border-t-2 border-[#cbd5e1] font-extrabold"
                          style={{ backgroundColor: '#f1f5f9' }}
                        >
                          <td
                            colSpan={2}
                            className="border-l border-[#cbd5e1] px-2 py-2.5 text-right text-[#0f172a]"
                          >
                            الرصيد الختامي النهائي ({cur.symbol})
                          </td>
                          <td
                            dir="ltr"
                            className="border-l border-[#cbd5e1] px-2 py-2.5 font-mono text-[#b91c1c] tabular-nums"
                          >
                            {formatNum(totalDebit)}
                          </td>
                          <td
                            dir="ltr"
                            className="border-l border-[#cbd5e1] px-2 py-2.5 font-mono text-[#1d4ed8] tabular-nums"
                          >
                            {formatNum(totalCredit)}
                          </td>
                          <td
                            className="px-2 py-2.5 font-mono tabular-nums"
                            style={{ color: finalColor }}
                          >
                            {finalLabel}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </section>
              );
            },
          )}
        </div>
      )}

      {/* Minimal Footer — Store Name + General Manager ONLY */}
      <div className="mt-5 border-t border-[#e2e8f0] pt-2.5 text-center text-[10px] font-semibold text-[#475569] sm:text-[11px]">
        <span className="font-extrabold text-[#071633]">{BRAND_INFO.projectName}</span>
        <span className="mx-1.5">·</span>
        <span>{BRAND_INFO.supervisor}</span>
        <span className="mx-1.5">—</span>
        <span>تم الاستخراج: {formatArabicDate(todayIsoDate())}</span>
      </div>
    </div>
  );
}
