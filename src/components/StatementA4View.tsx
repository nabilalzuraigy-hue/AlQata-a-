import { BRAND_INFO, CURRENCIES } from '../constants';
import { Currency, Customer, LedgerEntry } from '../types';
import {
  formatAmount,
  formatArabicDate,
  getBalanceDirectionLabel,
  todayIsoDate,
} from '../utils/format';
import { SectorLogo } from './SectorLogo';

interface StatementA4ViewProps {
  customer: Customer;
  entries: LedgerEntry[];
  statementId?: string;
  forceTableLayout?: boolean;
  fromDate?: string;
  toDate?: string;
}

/**
 * Bank-statement style A4 Statement of Account (كشف بنكي).
 * Order per independent currency (oldest -> newest):
 *   1) الرصيد الافتتاحي (opening balance — 0 or sum of prior entries if fromDate is set)
 *   2) Movements chronologically: مدين (قيمة الفاتورة) / دائن (سداد / قبض) / الرصيد المتبقي
 *   3) Closing summary row: إجمالي المدين / إجمالي الدائن / الرصيد المتبقي النهائي
 *
 * Header & footer display ONLY store name + General Manager per user request.
 */
export function StatementA4View({
  customer,
  entries,
  statementId,
  forceTableLayout = false,
  fromDate = '',
  toDate = '',
}: StatementA4ViewProps) {
  // Always strictly sorted from oldest to newest (من الأقدم إلى الأحدث)
  const customerEntries = entries
    .filter((e) => e.customerId === customer.id)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    );

  const currenciesWithEntries = CURRENCIES.filter((c) =>
    customerEntries.some((e) => e.currency === c.code),
  );

  const periodLabel =
    fromDate && toDate
      ? `من ${fromDate} إلى ${toDate}`
      : fromDate
        ? `من ${fromDate} حتى اليوم`
        : toDate
          ? `حتى ${toDate}`
          : 'كامل الحركة (من الأقدم إلى الأحدث)';

  return (
    <div
      id={statementId}
      dir="rtl"
      className="mx-auto w-full max-w-[210mm] rounded-xl border border-[#BFDBFE] bg-white p-3.5 text-[#0f172a] shadow-sm sm:p-6"
      style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
    >
      {/* Colored A4 Header — Store Name + General Manager ONLY */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#EAB308] px-4 py-3.5 text-white sm:px-5 sm:py-4"
        style={{ backgroundColor: '#0D47A1', color: '#ffffff' }}
      >
        <div className="flex items-center gap-3">
          <SectorLogo size={54} />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {BRAND_INFO.projectName}
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-[#FEF08A] sm:text-sm">
              {BRAND_INFO.supervisor}
            </p>
          </div>
        </div>
        <div className="text-right sm:text-left">
          <div className="text-base font-extrabold text-[#FACC15] sm:text-lg">
            كشف حساب عميل
          </div>
          <div className="mt-1 text-[11px] text-[#dbeafe] tabular-nums sm:text-xs">
            تاريخ الإصدار: {formatArabicDate(todayIsoDate())}
          </div>
          <div className="mt-0.5 text-[10px] font-semibold text-[#FEF08A] sm:text-[11px]">
            {periodLabel}
          </div>
        </div>
      </div>

      {/* Customer Info Block */}
      <div
        className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-3.5 sm:grid-cols-3"
        style={{ backgroundColor: '#F8FBFF', borderColor: '#BFDBFE' }}
      >
        <div>
          <div className="text-[11px] font-semibold text-[#0D47A1]">اسم العميل</div>
          <div className="mt-0.5 break-words text-sm font-extrabold text-[#0f172a] sm:text-base">
            {customer.name}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-[#0D47A1]">رقم الجوال</div>
          <div
            className="mt-0.5 font-mono text-sm font-semibold text-[#0f172a] tabular-nums"
            dir="ltr"
          >
            {customer.phone || 'غير مسجل'}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-[#0D47A1]">العنوان</div>
          <div className="mt-0.5 break-words text-xs font-semibold text-[#0f172a] sm:text-sm">
            {customer.address || '—'}
          </div>
        </div>
      </div>

      {/* Independent Currency Bank Statement Sections */}
      {currenciesWithEntries.length === 0 ? (
        <div className="mt-5 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-6 text-center text-sm font-semibold text-[#475569]">
          لا توجد حركات مالية مسجلة لهذا العميل حتى الآن.
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {currenciesWithEntries.map((cur) => {
            const allRows = customerEntries.filter((e) => e.currency === cur.code);

            // Compute opening balance from entries strictly before fromDate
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

            let running = openingBalance;
            let totalDebit = 0;
            let totalCredit = 0;
            const computedRows = periodRows.map((entry) => {
              totalDebit += entry.debit;
              totalCredit += entry.credit;
              running += entry.debit - entry.credit;
              return { entry, running };
            });

            const openingColor =
              openingBalance > 0.009
                ? '#B91C1C'
                : openingBalance < -0.009
                  ? '#15803D'
                  : '#0D47A1';
            const closingColor =
              running > 0.009
                ? '#B91C1C'
                : running < -0.009
                  ? '#15803D'
                  : '#0D47A1';

            return (
              <div
                key={cur.code}
                className="overflow-hidden rounded-xl border border-[#BFDBFE] bg-white"
                style={{ borderColor: '#BFDBFE', backgroundColor: '#ffffff' }}
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-white"
                  style={{ backgroundColor: '#1565C0', color: '#ffffff' }}
                >
                  <h2 className="text-xs font-extrabold sm:text-sm">
                    كشف بنكي — {cur.label} ({cur.symbol})
                  </h2>
                  <span className="text-[10px] text-[#FEF08A] sm:text-[11px]">
                    مرتب من الأقدم إلى الأحدث
                  </span>
                </div>

                {/* Mobile Clean Stacked Cards (ZERO overlap, ZERO clipping!) */}
                {!forceTableLayout && (
                  <div className="divide-y divide-[#E8F1FB] md:hidden print:hidden">
                    {/* Opening Balance Row (الرصيد الافتتاحي) */}
                    <div
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                      style={{ backgroundColor: '#EFF6FF' }}
                    >
                      <div>
                        <div className="text-[10px] font-bold text-[#475569]">البيان</div>
                        <div className="text-xs font-extrabold text-[#0D47A1]">
                          الرصيد الافتتاحي
                        </div>
                        <div className="text-[10px] font-semibold text-[#475569]">
                          {fromDate ? `ما قبل ${fromDate}` : 'بداية الحساب'}
                        </div>
                      </div>
                      <div className="text-left">
                        <div
                          dir="ltr"
                          className="font-mono text-xs font-extrabold tabular-nums"
                          style={{ color: openingColor }}
                        >
                          {Math.abs(openingBalance) <= 0.009
                            ? '0'
                            : formatAmount(Math.abs(openingBalance), cur.code as Currency)}
                        </div>
                        <div
                          className="text-[10px] font-extrabold"
                          style={{ color: openingColor }}
                        >
                          {getBalanceDirectionLabel(openingBalance)}
                        </div>
                      </div>
                    </div>

                    {computedRows.length === 0 ? (
                      <div className="p-4 text-center text-xs font-semibold text-[#64748b]">
                        لا توجد حركات ضمن الفترة المحددة.
                      </div>
                    ) : (
                      computedRows.map(({ entry, running: rowBal }) => {
                        const dirLabel = getBalanceDirectionLabel(rowBal);
                        const balColor =
                          rowBal > 0.009
                            ? '#B91C1C'
                            : rowBal < -0.009
                              ? '#15803D'
                              : '#0D47A1';
                        return (
                          <div key={entry.id} className="space-y-2 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 break-words text-xs font-bold leading-snug text-[#0f172a]">
                                <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-extrabold text-[#0D47A1]">
                                    البيان:
                                  </span>
                                  {entry.voucherNumber && (
                                    <span
                                      className="inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                                      style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}
                                    >
                                      سند #{entry.voucherNumber}
                                    </span>
                                  )}
                                  {!entry.voucherNumber && entry.debit > 0 && entry.credit === 0 && (
                                    <span
                                      className="inline-block rounded px-1.5 py-0.5 text-[9px] font-bold"
                                      style={{ backgroundColor: '#FEF2F2', color: '#B91C1C' }}
                                    >
                                      فاتورة
                                    </span>
                                  )}
                                  {!entry.voucherNumber && entry.credit > 0 && entry.debit === 0 && (
                                    <span
                                      className="inline-block rounded px-1.5 py-0.5 text-[9px] font-bold"
                                      style={{ backgroundColor: '#ECFDF5', color: '#15803D' }}
                                    >
                                      سداد / قبض
                                    </span>
                                  )}
                                </div>
                                <div>{entry.description}</div>
                              </div>
                              <span className="shrink-0 font-mono text-[10px] font-semibold text-[#64748b] tabular-nums">
                                {entry.date}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 text-center">
                              <div
                                className="rounded-lg px-1.5 py-1.5"
                                style={{ backgroundColor: '#FEF2F2' }}
                              >
                                <div className="text-[9px] font-bold text-[#B91C1C]">
                                  مدين (فاتورة)
                                </div>
                                <div
                                  dir="ltr"
                                  className="mt-0.5 break-all font-mono text-[11px] font-extrabold text-[#B91C1C] tabular-nums"
                                >
                                  {entry.debit > 0
                                    ? entry.debit.toLocaleString('en-US')
                                    : '—'}
                                </div>
                              </div>
                              <div
                                className="rounded-lg px-1.5 py-1.5"
                                style={{ backgroundColor: '#ECFDF5' }}
                              >
                                <div className="text-[9px] font-bold text-[#15803D]">
                                  دائن (سداد)
                                </div>
                                <div
                                  dir="ltr"
                                  className="mt-0.5 break-all font-mono text-[11px] font-extrabold text-[#15803D] tabular-nums"
                                >
                                  {entry.credit > 0
                                    ? entry.credit.toLocaleString('en-US')
                                    : '—'}
                                </div>
                              </div>
                              <div
                                className="rounded-lg px-1.5 py-1.5"
                                style={{ backgroundColor: '#F8FBFF' }}
                              >
                                <div className="text-[9px] font-bold text-[#475569]">
                                  الرصيد المتبقي
                                </div>
                                <div
                                  dir="ltr"
                                  className="mt-0.5 break-all font-mono text-[11px] font-extrabold tabular-nums"
                                  style={{ color: balColor }}
                                >
                                  {Math.abs(rowBal) <= 0.009
                                    ? '0'
                                    : Math.abs(rowBal).toLocaleString('en-US')}
                                </div>
                                <div
                                  className="mt-0.5 text-[9px] font-extrabold leading-tight"
                                  style={{ color: balColor }}
                                >
                                  {dirLabel}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* Mobile Closing Summary Footer */}
                    <div
                      className="space-y-2 border-t-2 border-[#EAB308] p-3"
                      style={{ backgroundColor: '#FEF9E7' }}
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-[#0D47A1]">
                        <span>الإجمالي والرصيد المتبقي ({cur.label})</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-lg bg-white/90 px-1.5 py-1.5">
                          <div className="text-[9px] font-bold text-[#B91C1C]">إجمالي المدين</div>
                          <div
                            dir="ltr"
                            className="mt-0.5 break-words font-mono text-[10px] font-extrabold text-[#B91C1C] tabular-nums"
                          >
                            {totalDebit.toLocaleString('en-US')}
                          </div>
                        </div>
                        <div className="rounded-lg bg-white/90 px-1.5 py-1.5">
                          <div className="text-[9px] font-bold text-[#15803D]">إجمالي الدائن</div>
                          <div
                            dir="ltr"
                            className="mt-0.5 break-words font-mono text-[10px] font-extrabold text-[#15803D] tabular-nums"
                          >
                            {totalCredit.toLocaleString('en-US')}
                          </div>
                        </div>
                        <div className="rounded-lg bg-white/90 px-1.5 py-1.5">
                          <div className="text-[9px] font-bold text-[#0D47A1]">المتبقي النهائي</div>
                          <div
                            dir="ltr"
                            className="mt-0.5 break-words font-mono text-[10px] font-extrabold tabular-nums"
                            style={{ color: closingColor }}
                          >
                            {Math.abs(running).toLocaleString('en-US')}
                          </div>
                          <div
                            className="mt-0.5 text-[9px] font-extrabold leading-tight"
                            style={{ color: closingColor }}
                          >
                            {getBalanceDirectionLabel(running)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Desktop / Print / A4 PDF Bank Statement Table */}
                <div className={forceTableLayout ? 'block' : 'hidden md:block print:block'}>
                  <table className="w-full table-fixed border-collapse text-right text-xs">
                    <thead>
                      <tr
                        className="border-b border-[#BFDBFE] text-[#0D47A1]"
                        style={{ backgroundColor: '#E8F1FB' }}
                      >
                        <th className="w-[14%] px-2.5 py-2.5 font-bold">التاريخ</th>
                        <th className="w-[32%] px-2.5 py-2.5 font-bold">البيان</th>
                        <th className="w-[17%] px-2.5 py-2.5 text-center font-bold text-[#B91C1C]">
                          مدين (فاتورة)
                        </th>
                        <th className="w-[17%] px-2.5 py-2.5 text-center font-bold text-[#15803D]">
                          دائن (سداد / قبض)
                        </th>
                        <th className="w-[20%] px-2.5 py-2.5 text-center font-bold">
                          الرصيد المتبقي
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Opening Balance Row (الرصيد الافتتاحي) */}
                      <tr
                        className="border-b border-[#BFDBFE] font-bold"
                        style={{ backgroundColor: '#EFF6FF' }}
                      >
                        <td className="px-2.5 py-2.5 font-mono text-[11px] text-[#0D47A1] tabular-nums">
                          {fromDate || '—'}
                        </td>
                        <td className="px-2.5 py-2.5 text-xs font-extrabold text-[#0D47A1]">
                          الرصيد الافتتاحي
                          {fromDate ? (
                            <span className="mr-1.5 text-[10px] font-semibold text-[#475569]">
                              (ما قبل {fromDate})
                            </span>
                          ) : (
                            <span className="mr-1.5 text-[10px] font-semibold text-[#475569]">
                              (بداية الحساب)
                            </span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono text-[11px] text-[#64748b]">
                          —
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-mono text-[11px] text-[#64748b]">
                          —
                        </td>
                        <td
                          className="px-2.5 py-2.5 text-center font-mono text-[11px] font-extrabold tabular-nums"
                          style={{ color: openingColor }}
                        >
                          <div dir="ltr">
                            {Math.abs(openingBalance) <= 0.009
                              ? '0'
                              : Math.abs(openingBalance).toLocaleString('en-US')}
                          </div>
                          <div className="font-sans text-[10px] font-bold">
                            {getBalanceDirectionLabel(openingBalance)}
                          </div>
                        </td>
                      </tr>

                      {/* Chronological Entries (Oldest -> Newest) */}
                      {computedRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-2.5 py-4 text-center text-xs font-semibold text-[#64748b]"
                          >
                            لا توجد حركات ضمن الفترة المحددة.
                          </td>
                        </tr>
                      ) : (
                        computedRows.map(({ entry, running: rowBal }) => {
                          const dirLabel = getBalanceDirectionLabel(rowBal);
                          const balColor =
                            rowBal > 0.009
                              ? '#B91C1C'
                              : rowBal < -0.009
                                ? '#15803D'
                                : '#0D47A1';
                          return (
                            <tr
                              key={entry.id}
                              className="border-b border-[#E8F1FB] last:border-b-0"
                            >
                              <td className="px-2.5 py-2.5 font-mono text-[11px] text-[#334155] tabular-nums">
                                {entry.date}
                              </td>
                              <td className="break-words px-2.5 py-2.5 text-[#0f172a]">
                                <div className="font-semibold">{entry.description}</div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                  {entry.voucherNumber && (
                                    <span
                                      className="inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                                      style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}
                                    >
                                      سند #{entry.voucherNumber}
                                    </span>
                                  )}
                                  {!entry.voucherNumber && entry.debit > 0 && entry.credit === 0 && (
                                    <span
                                      className="inline-block rounded px-1.5 py-0.5 text-[9px] font-bold"
                                      style={{ backgroundColor: '#FEF2F2', color: '#B91C1C' }}
                                    >
                                      فاتورة
                                    </span>
                                  )}
                                  {!entry.voucherNumber && entry.credit > 0 && entry.debit === 0 && (
                                    <span
                                      className="inline-block rounded px-1.5 py-0.5 text-[9px] font-bold"
                                      style={{ backgroundColor: '#ECFDF5', color: '#15803D' }}
                                    >
                                      سداد / قبض
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td
                                dir="ltr"
                                className="px-2.5 py-2.5 text-center font-mono text-[11px] font-bold text-[#B91C1C] tabular-nums"
                              >
                                {entry.debit > 0
                                  ? entry.debit.toLocaleString('en-US')
                                  : '—'}
                              </td>
                              <td
                                dir="ltr"
                                className="px-2.5 py-2.5 text-center font-mono text-[11px] font-bold text-[#15803D] tabular-nums"
                              >
                                {entry.credit > 0
                                  ? entry.credit.toLocaleString('en-US')
                                  : '—'}
                              </td>
                              <td
                                className="px-2.5 py-2.5 text-center font-mono text-[11px] font-bold tabular-nums"
                                style={{ color: balColor }}
                              >
                                <div dir="ltr">
                                  {Math.abs(rowBal) <= 0.009
                                    ? '0'
                                    : Math.abs(rowBal).toLocaleString('en-US')}
                                </div>
                                <div className="font-sans text-[10px] font-bold">
                                  {dirLabel}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr
                        className="border-t-2 border-[#EAB308] font-bold"
                        style={{ backgroundColor: '#FEF9E7' }}
                      >
                        <td
                          colSpan={2}
                          className="px-2.5 py-3 text-xs text-[#0D47A1]"
                        >
                          الإجمالي والرصيد المتبقي النهائي ({cur.label})
                        </td>
                        <td
                          dir="ltr"
                          className="px-2.5 py-3 text-center font-mono text-[11px] text-[#B91C1C] tabular-nums"
                        >
                          {formatAmount(totalDebit, cur.code as Currency)}
                        </td>
                        <td
                          dir="ltr"
                          className="px-2.5 py-3 text-center font-mono text-[11px] text-[#15803D] tabular-nums"
                        >
                          {formatAmount(totalCredit, cur.code as Currency)}
                        </td>
                        <td
                          className="px-2.5 py-3 text-center font-mono text-[11px] tabular-nums"
                          style={{ color: closingColor }}
                        >
                          <div dir="ltr">
                            {formatAmount(Math.abs(running), cur.code as Currency)}
                          </div>
                          <div className="font-sans text-[10px] font-extrabold">
                            {getBalanceDirectionLabel(running)}
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* A4 Footer — Store Name + General Manager ONLY */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-[#BFDBFE] pt-3 text-center text-[11px] text-[#475569] sm:text-xs">
        <span className="font-extrabold text-[#0D47A1]">{BRAND_INFO.projectName}</span>
        <span>·</span>
        <span className="font-semibold">{BRAND_INFO.supervisor}</span>
      </div>
    </div>
  );
}
