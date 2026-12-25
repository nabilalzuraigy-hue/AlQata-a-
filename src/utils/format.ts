import { CURRENCIES } from '../constants';
import { Currency } from '../types';

export function formatAmount(amount: number, currency: Currency): string {
  const meta = CURRENCIES.find((c) => c.code === currency);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted} ${meta ? meta.symbol : currency}`;
}

export function getCurrencyLabel(currency: Currency): string {
  return CURRENCIES.find((c) => c.code === currency)?.label ?? currency;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatArabicDate(isoOrDate: string): string {
  try {
    const dt = isoOrDate.includes('T') ? new Date(isoOrDate) : new Date(`${isoOrDate}T00:00:00`);
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(dt);
  } catch {
    return isoOrDate;
  }
}

export function formatDateTime(iso: string): string {
  try {
    const dt = new Date(iso);
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return iso;
  }
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function generateEngineerCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `QT-${digits}`;
}

export function normalizePhoneForWhatsapp(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (digits.startsWith('967')) return digits;
  if (digits.startsWith('00967')) return digits.slice(2);
  if (digits.length === 9 && digits.startsWith('7')) return `967${digits}`;
  return digits;
}

export function getBalanceDirectionLabel(net: number): string {
  if (net > 0.009) return 'مدين عليه';
  if (net < -0.009) return 'دائن له';
  return 'مسدد كاملاً';
}

export function formatNetWithDirection(net: number, currency: Currency): string {
  const label = getBalanceDirectionLabel(net);
  if (Math.abs(net) <= 0.009) return label;
  return `${formatAmount(Math.abs(net), currency)} ${label}`;
}

export function generateNextVoucherNumber(existingNumbers: string[]): string {
  let maxNum = 1000;
  for (const num of existingNumbers) {
    const match = /(\d+)$/.exec(num);
    if (match) {
      const parsed = Number(match[1]);
      if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
    }
  }
  return `RV-${maxNum + 1}`;
}

export function generateNextInvoiceNumber(existingNumbers: string[]): string {
  let maxNum = 2092;
  for (const num of existingNumbers) {
    const match = /(\d+)$/.exec(num);
    if (match) {
      const parsed = Number(match[1]);
      if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
    }
  }
  return `INV-${maxNum + 1}`;
}
