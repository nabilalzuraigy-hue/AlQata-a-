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
}

/**
 * Colored, formatted A4 Statement of Account matching Al-Qatta Solar colors.
 * Header & footer display ONLY store name + General Manager per user request.
 * On narrow mobile screens renders clean non-overlapping movement cards;
 * on desktop/print/A4 PDF renders a crisp fixed-width 5-column table.
 */
export function StatementA4View({
  customer,
  entries,
  statementId,
  forceTableLayout = false,
}: StatementA4ViewProps) {
  const customerEntries = entries
    .filter((e) => e.customerId === customer.id)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    );

  const currenciesWithEntries = CURRENCIES.filter((c) =>
    customerEntries.some((e) => e.currency === c.code),
  );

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

      {/* Independent Currency Blocks */}
      {currenciesWithEntries.length === 0 ? (
        <div className="mt-5 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-6 text-center text-sm font-semibold text-[#475569]">
          لا توجد حركات مالية مسجلة لهذا العميل حتى الآن.
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {currenciesWithEntries.map((cur) => {
            const rows = customerEntries.filter((e) => e.currency === cur.code);
            let totalCredit = 0;
            let totalDebit = 0;
            const computedRows = rows.map((entry) => {
              totalCredit += entry.credit;
              totalDebit += entry.debit;
              const running = totalDebit - totalCredit;
              return { entry, running };
            });
            const finalNet = totalDebit - totalCredit;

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
                    حساب العملة: {cur.label} ({cur.symbol})
                  </h2>
                  <span className="text-[11px] text-[#FEF08A]">
                    عملة مستقلة بالكامل
                  </span>
                </div>

                {/* Mobile Clean Stacked Cards (ZERO overlap, ZERO clipping!) */}
                {!forceTableLayout && (
                  <div className="divide-y divide-[#E8F1FB] md:hidden print:hidden">
                    {computedRows.map(({ entry, running }) => {
                      const dirLabel = getBalanceDirectionLabel(running);
                      const balColor =
                        running > 0.009
                          ? '#B91C1C'
                          : running < -0.009
                            ? '#15803D'
                            : '#0D47A1';
                      return (
                        <div key={entry.id} className="space-y-2 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 break-words text-xs font-bold leading-snug text-[#0f172a]">
                              {entry.description}
                              {entry.voucherNumber && (
                                <span
                                  className="mr-1.5 inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                                  style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}
                                >
                                  #{entry.voucherNumber}
                                </span>
                              )}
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
                              <div className="text-[9px] font-bold text-[#B91C1C]">مدين</div>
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
                              <div className="text-[9px] font-bold text-[#15803D]">دائن</div>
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
                              <div className="text-[9px] font-bold text-[#475569]">الرصيد</div>
                              <div
                                dir="ltr"
                                className="mt-0.5 break-all font-mono text-[11px] font-extrabold tabular-nums"
                                style={{ color: balColor }}
                              >
                                {Math.abs(running) <= 0.009
                                  ? '0'
                                  : Math.abs(running).toLocaleString('en-US')}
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
                    })}

                    {/* Mobile Totals Summary Footer */}
                    <div
                      className="space-y-2 border-t-2 border-[#EAB308] p-3"
                      style={{ backgroundColor: '#FEF9E7' }}
                    >
                      <div className="text-xs font-extrabold text-[#0D47A1]">
                        إجمالي الصافي ({cur.label})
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
                          <div className="text-[9px] font-bold text-[#0D47A1]">الصافي</div>
                          <div
                            dir="ltr"
                            className="mt-0.5 break-words font-mono text-[10px] font-extrabold tabular-nums"
                            style={{
                              color:
                                finalNet > 0.009
                                  ? '#B91C1C'
                                  : finalNet < -0.009
                                    ? '#15803D'
                                    : '#0D47A1',
                            }}
                          >
                            {Math.abs(finalNet).toLocaleString('en-US')}
                          </div>
                          <div
                            className="mt-0.5 text-[9px] font-extrabold leading-tight"
                            style={{
                              color:
                                finalNet > 0.009
                                  ? '#B91C1C'
                                  : finalNet < -0.009
                                    ? '#15803D'
                                    : '#0D47A1',
                            }}
                          >
                            {getBalanceDirectionLabel(finalNet)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Desktop / Print / A4 PDF Clean Non-Overlapping Table */}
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
                          مدين
                        </th>
                        <th className="w-[17%] px-2.5 py-2.5 text-center font-bold text-[#15803D]">
                          دائن
                        </th>
                        <th className="w-[20%] px-2.5 py-2.5 text-center font-bold">
                          الرصيد
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {computedRows.map(({ entry, running }) => {
                        const dirLabel = getBalanceDirectionLabel(running);
                        const balColor =
                          running > 0.009
                            ? '#B91C1C'
                            : running < -0.009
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
                              <div>{entry.description}</div>
                              {entry.voucherNumber && (
                                <span
                                  className="mt-0.5 inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                                  style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}
                                >
                                  #{entry.voucherNumber}
                                </span>
                              )}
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
                                {Math.abs(running) <= 0.009
                                  ? '0'
                                  : Math.abs(running).toLocaleString('en-US')}
                              </div>
                              <div className="font-sans text-[10px] font-bold">
                                {dirLabel}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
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
                          إجمالي الصافي ({cur.label})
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
                          style={{
                            color:
                              finalNet > 0.009
                                ? '#B91C1C'
                                : finalNet < -0.009
                                  ? '#15803D'
                                  : '#0D47A1',
                          }}
                        >
                          <div dir="ltr">
                            {formatAmount(Math.abs(finalNet), cur.code as Currency)}
                          </div>
                          <div className="font-sans text-[10px] font-extrabold">
                            {getBalanceDirectionLabel(finalNet)}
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
