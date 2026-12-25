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
}

/**
 * Colored, formatted A4 Statement of Account matching Al-Qatta Solar colors.
 * Keeps every currency strictly separate (YER, SAR, USD).
 * Running balance & totals ALWAYS state explicit direction:
 *   مدين عليه | دائن له | مسدد كاملاً
 */
export function StatementA4View({
  customer,
  entries,
  statementId,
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
      className="mx-auto w-full max-w-[210mm] rounded-xl border border-[#BFDBFE] bg-white p-4 text-slate-900 shadow-sm sm:p-7"
      style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
    >
      {/* Colored A4 Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#EAB308] px-4 py-3.5 text-white sm:px-5 sm:py-4"
        style={{ backgroundColor: '#0D47A1' }}
      >
        <div className="flex items-center gap-3">
          <SectorLogo size={56} />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {BRAND_INFO.projectName}
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-[#FEF08A] sm:text-sm">
              {BRAND_INFO.supervisor}
            </p>
            <p className="text-xs text-blue-100 sm:text-sm">{BRAND_INFO.manager}</p>
          </div>
        </div>
        <div className="text-right sm:text-left">
          <div className="text-base font-extrabold text-[#FACC15] sm:text-lg">
            كشف حساب عميل
          </div>
          <div className="mt-1 text-[11px] text-blue-100 tabular-nums sm:text-xs">
            تاريخ الإصدار: {formatArabicDate(todayIsoDate())}
          </div>
          <div className="text-[11px] text-blue-100 sm:text-xs">
            {BRAND_INFO.author}
          </div>
        </div>
      </div>

      {/* Customer Info Block */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-3.5 sm:grid-cols-3">
        <div>
          <div className="text-[11px] font-semibold text-[#0D47A1]">اسم العميل</div>
          <div className="mt-0.5 break-words text-sm font-extrabold text-slate-900 sm:text-base">
            {customer.name}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-[#0D47A1]">رقم الجوال</div>
          <div
            className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums"
            dir="ltr"
          >
            {customer.phone || 'غير مسجل'}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold text-[#0D47A1]">العنوان</div>
          <div className="mt-0.5 break-words text-xs font-semibold text-slate-900 sm:text-sm">
            {customer.address || '—'}
          </div>
        </div>
      </div>

      {/* Independent Currency Tables */}
      {currenciesWithEntries.length === 0 ? (
        <div className="mt-5 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-6 text-center text-sm font-semibold text-slate-600">
          لا توجد حركات مالية مسجلة لهذا العميل حتى الآن.
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {currenciesWithEntries.map((cur) => {
            const rows = customerEntries.filter((e) => e.currency === cur.code);
            let running = 0;
            let totalCredit = 0;
            let totalDebit = 0;

            return (
              <div
                key={cur.code}
                className="overflow-hidden rounded-xl border border-[#BFDBFE]"
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-white"
                  style={{ backgroundColor: '#1565C0' }}
                >
                  <h2 className="text-xs font-extrabold sm:text-sm">
                    حساب العملة: {cur.label} ({cur.symbol})
                  </h2>
                  <span className="text-[11px] text-[#FEF08A]">
                    عملة مستقلة بالكامل
                  </span>
                </div>
                <table className="w-full table-fixed border-collapse text-right text-[11px] sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#BFDBFE] bg-[#E8F1FB] text-[#0D47A1]">
                      <th className="w-[18%] px-2 py-2 font-bold">التاريخ</th>
                      <th className="w-[34%] px-2 py-2 font-bold">البيان</th>
                      <th className="w-[15%] px-2 py-2 font-bold text-[#B91C1C]">
                        مدين
                      </th>
                      <th className="w-[15%] px-2 py-2 font-bold text-[#15803D]">
                        دائن
                      </th>
                      <th className="w-[18%] px-2 py-2 font-bold">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((entry) => {
                      totalCredit += entry.credit;
                      totalDebit += entry.debit;
                      running = totalDebit - totalCredit;
                      const dirLabel = getBalanceDirectionLabel(running);
                      return (
                        <tr
                          key={entry.id}
                          className="border-b border-[#E8F1FB] last:border-b-0"
                        >
                          <td className="px-2 py-2 font-mono text-[10px] text-slate-700 tabular-nums sm:text-xs">
                            {entry.date}
                          </td>
                          <td className="break-words px-2 py-2 text-slate-900">
                            <div>{entry.description}</div>
                            {entry.voucherNumber && (
                              <span className="inline-block rounded bg-[#DCFCE7] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#15803D]">
                                #{entry.voucherNumber}
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-2 font-mono text-[10px] font-semibold text-[#B91C1C] tabular-nums sm:text-xs">
                            {entry.debit > 0
                              ? entry.debit.toLocaleString('en-US')
                              : '—'}
                          </td>
                          <td className="px-2 py-2 font-mono text-[10px] font-semibold text-[#15803D] tabular-nums sm:text-xs">
                            {entry.credit > 0
                              ? entry.credit.toLocaleString('en-US')
                              : '—'}
                          </td>
                          <td
                            className={`px-2 py-2 font-mono text-[10px] font-bold tabular-nums sm:text-xs ${
                              running > 0.009
                                ? 'text-[#B91C1C]'
                                : running < -0.009
                                  ? 'text-[#15803D]'
                                  : 'text-slate-700'
                            }`}
                          >
                            {Math.abs(running) <= 0.009
                              ? '0'
                              : Math.abs(running).toLocaleString('en-US')}
                            <div className="font-sans text-[9px] font-bold sm:text-[10px]">
                              {dirLabel}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#EAB308] bg-[#FEF9E7] font-bold">
                      <td colSpan={2} className="px-2 py-2.5 text-xs text-[#0D47A1] sm:text-sm">
                        إجمالي الصافي ({cur.label})
                      </td>
                      <td className="px-2 py-2.5 font-mono text-[10px] text-[#B91C1C] tabular-nums sm:text-xs">
                        {formatAmount(totalDebit, cur.code as Currency)}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-[10px] text-[#15803D] tabular-nums sm:text-xs">
                        {formatAmount(totalCredit, cur.code as Currency)}
                      </td>
                      <td
                        className={`px-2 py-2.5 font-mono text-[10px] tabular-nums sm:text-xs ${
                          running > 0.009
                            ? 'text-[#B91C1C]'
                            : running < -0.009
                              ? 'text-[#15803D]'
                              : 'text-[#0D47A1]'
                        }`}
                      >
                        <div>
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
            );
          })}
        </div>
      )}

      {/* A4 Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#BFDBFE] pt-3 text-[11px] text-slate-600 sm:text-xs">
        <div>
          <span className="font-bold text-[#0D47A1]">{BRAND_INFO.projectName}</span>
          <span className="mx-2">·</span>
          <span>{BRAND_INFO.supervisor}</span>
          <span className="mx-2">·</span>
          <span>{BRAND_INFO.manager}</span>
        </div>
        <div className="font-semibold text-[#B47800]">{BRAND_INFO.author}</div>
      </div>
    </div>
  );
}
