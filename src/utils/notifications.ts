import { AppNotification, AppState, NotificationSeverity } from '../types';
import { formatAmount, todayIsoDate } from './format';

const SEVERITY_ORDER: Record<NotificationSeverity, number> = {
  high: 0,
  medium: 1,
  normal: 2,
};

function tomorrowIsoDate(): string {
  const d = new Date(Date.now() + 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

/**
 * Sultan-ONLY Notifications (auto-derived live from state: ZERO duplicates, auto-resolves
 * when the root cause is fixed!). Never exposes Engineer's internal card/sheet/SOC alerts.
 */
export function computeSultanNotifications(state: AppState): AppNotification[] {
  const list: AppNotification[] = [];
  const today = todayIsoDate();
  const tomorrow = tomorrowIsoDate();
  const now = Date.now();
  const customerName = (id: string) =>
    state.customers.find((c) => c.id === id)?.name ?? 'زبون';

  // 1. Overdue, due today, and due tomorrow installments
  for (const inst of state.installments) {
    if (inst.status !== 'remaining') continue;
    if (inst.dueDate < today) {
      const lateDays = Math.max(1, daysBetween(inst.dueDate, today));
      list.push({
        id: `s-inst-overdue:${inst.id}`,
        audience: 'sultan',
        severity: 'high',
        badge: 'عاجل',
        title: 'قسط تأخر',
        description: `قسط العميل ${customerName(inst.customerId)} بقيمة ${formatAmount(
          inst.amount,
          inst.currency,
        )} متأخر منذ ${lateDays} ${lateDays === 1 ? 'يوم' : 'أيام'} يحتاج متابعة فورية.`,
        timeLabel: `استحقاق ${inst.dueDate}`,
        timestamp: now - 10 * 60000 + lateDays * 1000,
        iconKey: 'installment_overdue',
        targetRoute: 'installments',
        targetId: inst.id,
      });
    } else if (inst.dueDate === today) {
      list.push({
        id: `s-inst-today:${inst.id}`,
        audience: 'sultan',
        severity: 'medium',
        badge: 'اليوم',
        title: 'قسط مستحق اليوم',
        description: `قسط العميل ${customerName(inst.customerId)} بقيمة ${formatAmount(
          inst.amount,
          inst.currency,
        )} مستحق للتحصيل اليوم.`,
        timeLabel: 'اليوم',
        timestamp: now - 32 * 60000,
        iconKey: 'installment_due',
        targetRoute: 'installments',
        targetId: inst.id,
      });
    } else if (inst.dueDate === tomorrow) {
      list.push({
        id: `s-inst-tomorrow:${inst.id}`,
        audience: 'sultan',
        severity: 'normal',
        badge: 'غداً',
        title: 'قسط يستحق غداً',
        description: `تذكير: قسط العميل ${customerName(inst.customerId)} بقيمة ${formatAmount(
          inst.amount,
          inst.currency,
        )} يستحق غداً.`,
        timeLabel: `غداً ${inst.dueDate}`,
        timestamp: now - 90 * 60000,
        iconKey: 'installment_due',
        targetRoute: 'installments',
        targetId: inst.id,
      });
    }
  }

  // 2. Overdue credit invoice debts (older than 7 days with remaining balance)
  for (const inv of state.invoices) {
    if (inv.paymentType === 'credit' && inv.amount - inv.paidAmount > 0) {
      const age = daysBetween(inv.date, today);
      if (age >= 15) {
        list.push({
          id: `s-debt-late:${inv.id}`,
          audience: 'sultan',
          severity: 'high',
          badge: 'دين متأخر',
          title: 'دين تأخر سداده',
          description: `فاتورة آجلة #${inv.invoiceNumber} للعميل ${customerName(
            inv.customerId,
          )} — المتبقي ${formatAmount(inv.amount - inv.paidAmount, inv.currency)} منذ ${age} يوماً.`,
          timeLabel: inv.date,
          timestamp: now - 25 * 60000,
          iconKey: 'installment_overdue',
          targetRoute: 'customer_profile',
          targetId: inv.customerId,
          secondaryId: inv.id,
        });
      }
    }

    // 3. Manual invoice incomplete items
    if (inv.status === 'incomplete_items') {
      list.push({
        id: `s-inv-incomplete:${inv.id}`,
        audience: 'sultan',
        severity: 'normal',
        badge: 'يحتاج إكمال',
        title: 'فاتورة يدوية ناقصة الأصناف',
        description: `الفاتورة اليدوية رقم ${inv.invoiceNumber} للعميل ${customerName(
          inv.customerId,
        )} لم تُسجل أصنافها بعد ولم يُخصم المخزون.`,
        timeLabel: inv.date,
        timestamp: now - 60 * 60000,
        iconKey: 'invoice_incomplete',
        targetRoute: 'customer_profile',
        targetId: inv.customerId,
        secondaryId: inv.id,
      });
    }

    // 4. Mismatch between items total and invoice amount
    if (inv.items.length > 0) {
      const itemsTotal = inv.items.reduce(
        (sum, line) => sum + line.quantity * line.unitPrice,
        0,
      );
      if (Math.abs(itemsTotal - inv.amount) > 0.01) {
        list.push({
          id: `s-inv-mismatch:${inv.id}`,
          audience: 'sultan',
          severity: 'medium',
          badge: 'فرق مبلغ',
          title: 'فرق إجمالي الأصناف عن مبلغ الفاتورة',
          description: `فاتورة #${inv.invoiceNumber} (${customerName(
            inv.customerId,
          )}): مبلغ الفاتورة ${formatAmount(inv.amount, inv.currency)} ومجموع الأصناف ${formatAmount(
            itemsTotal,
            inv.currency,
          )}.`,
          timeLabel: inv.date,
          timestamp: now - 75 * 60000,
          iconKey: 'invoice_mismatch',
          targetRoute: 'customer_profile',
          targetId: inv.customerId,
          secondaryId: inv.id,
        });
      }
    }
  }

  // 5. Inventory low / out of stock alerts
  for (const item of state.items) {
    if (item.stockQty <= 0) {
      list.push({
        id: `s-stock-out:${item.id}`,
        audience: 'sultan',
        severity: 'high',
        badge: 'نفد',
        title: 'صنف نفد من المخزون',
        description: `${item.name} — الكمية المتوفرة 0 ${item.unit}. يلزم التوريد.`,
        timeLabel: 'المخزون',
        timestamp: now - 120 * 60000,
        iconKey: 'stock_out',
        targetRoute: 'items',
        targetId: item.id,
        metaProgress: { current: 0, max: Math.max(20, item.minStock * 4) },
      });
    } else if (item.stockQty <= item.minStock) {
      list.push({
        id: `s-stock-low:${item.id}`,
        audience: 'sultan',
        severity: 'medium',
        badge: 'تنبيه مخزون',
        title: 'صنف قارب ينفد من المخزون',
        description: `${item.name} — المتبقي ${item.stockQty} ${item.unit} فقط ويحتاج إعادة طلب.`,
        timeLabel: 'المخزون',
        timestamp: now - 130 * 60000,
        iconKey: 'stock_low',
        targetRoute: 'items',
        targetId: item.id,
        metaProgress: { current: item.stockQty, max: Math.max(item.stockQty * 2, item.minStock * 5) },
      });
    }
  }

  // 6. Site fault & offline summary ONLY (no technical parameters for Sultan!)
  for (const dev of state.devices) {
    if (dev.runState === 'fault') {
      list.push({
        id: `s-site-fault:${dev.id}`,
        audience: 'sultan',
        severity: 'high',
        badge: 'عطل فني',
        title: 'موقع فيه عطل',
        description: `${dev.siteName} يحتاج فحص فني من المهندس.`,
        timeLabel: dev.lastReadingAt ?? 'اليوم',
        timestamp: now - 180 * 60000,
        iconKey: 'fault',
        targetRoute: 'monitoring',
        targetId: dev.id,
      });
    } else if (!dev.connected) {
      list.push({
        id: `s-site-offline:${dev.id}`,
        audience: 'sultan',
        severity: 'medium',
        badge: 'انقطاع اتصال',
        title: 'جهاز انقطع اتصاله',
        description: `الموقع ${dev.siteName} غير متصل بالسحابة حالياً.`,
        timeLabel: dev.lastReadingAt ?? 'غير متصل',
        timestamp: now - 200 * 60000,
        iconKey: 'offline',
        targetRoute: 'monitoring',
        targetId: dev.id,
      });
    }
  }

  return list.sort((a, b) => {
    const sDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sDiff !== 0) return sDiff;
    return b.timestamp - a.timestamp;
  });
}

/**
 * Engineer-ONLY Notifications (strictly isolated from Sultan's commercial data!).
 */
export function computeEngineerNotifications(state: AppState): AppNotification[] {
  const list: AppNotification[] = [];
  const now = Date.now();

  for (const dev of state.devices) {
    const faultCode =
      dev.pumpReadings.faultCode ||
      dev.hybridReadings.faultCode ||
      dev.onGridReadings.faultCode ||
      dev.basicReadings.faultCode ||
      dev.mpptReadings.faultCode ||
      dev.lithiumReadings.faultCode;

    // 1. New fault + fault code
    if (dev.runState === 'fault' || faultCode) {
      list.push({
        id: `e-fault:${dev.id}:${faultCode || 'fault'}`,
        audience: 'engineer',
        severity: 'high',
        badge: faultCode ? `كود العطل: ${faultCode}` : 'عطل نشط',
        title: 'عطل جديد',
        description: `${dev.siteName} — يتطلب فحصاً فنياً فورياً.`,
        timeLabel: dev.lastReadingAt ?? 'قبل 5 دقائق',
        timestamp: now - 5 * 60000,
        iconKey: 'fault',
        targetRoute: 'engineer_device_detail',
        targetId: dev.id,
      });
    }

    // 2. Device stopped
    if (dev.runState === 'stopped') {
      list.push({
        id: `e-stopped:${dev.id}`,
        audience: 'engineer',
        severity: 'medium',
        badge: 'متوقف',
        title: 'جهاز توقف',
        description: `${dev.siteName} متوقف عن العمل حالياً.`,
        timeLabel: dev.lastReadingAt ?? 'قبل 22 دقيقة',
        timestamp: now - 22 * 60000,
        iconKey: 'stopped',
        targetRoute: 'engineer_device_detail',
        targetId: dev.id,
      });
    }

    // 3. Disconnected + last reading
    if (!dev.connected) {
      list.push({
        id: `e-offline:${dev.id}`,
        audience: 'engineer',
        severity: 'normal',
        badge: 'بوابة غير متصلة',
        title: 'جهاز انقطع اتصاله',
        description: `${dev.siteName} · آخر قراءة: ${dev.lastReadingAt ?? 'غير متوفرة'} · الجهاز مستمر بالعمل محلياً.`,
        timeLabel: dev.lastReadingAt ?? 'قبل 47 دقيقة',
        timestamp: now - 47 * 60000,
        iconKey: 'offline',
        targetRoute: 'engineer_device_detail',
        targetId: dev.id,
      });
    }

    // 4. Low lithium / hybrid battery SOC (< 25%)
    const soc =
      dev.lithiumReadings.socPercent ?? dev.hybridReadings.batterySocPercent;
    if (soc !== null && soc <= 25) {
      list.push({
        id: `e-low-soc:${dev.id}`,
        audience: 'engineer',
        severity: 'medium',
        badge: 'يحتاج شحن',
        title: 'بطارية ليثيوم شحنها منخفض',
        description: `${dev.siteName} — الشحن الحالي ${soc}% فقط.`,
        timeLabel: dev.lastReadingAt ?? 'قبل ساعة',
        timestamp: now - 60 * 60000,
        iconKey: 'battery_low',
        targetRoute: 'engineer_device_detail',
        targetId: dev.id,
      });
    }

    // 5. Separate communication card not installed
    if (dev.commCard.status === 'separate' && !dev.commCard.installed) {
      list.push({
        id: `e-card:${dev.id}`,
        audience: 'engineer',
        severity: 'high',
        badge: 'بانتظار التركيب',
        title: 'كرت اتصال منفصل لم يركب',
        description: `${dev.siteName} — ركّب كرت ${dev.commCard.cardName || 'RS485 Modbus-RTU'} أولاً قبل تفعيل المراقبة.`,
        timeLabel: 'إعداد البوابة',
        timestamp: now - 110 * 60000,
        iconKey: 'card_missing',
        targetRoute: 'engineer_device_detail',
        targetId: dev.id,
      });
    }
  }

  // 6. Brands without verified parameter Excel sheet (grouped succinctly)
  for (const b of state.brandProfiles) {
    if (!b.activeVersion) {
      list.push({
        id: `e-brand-sheet:${b.id}`,
        audience: 'engineer',
        severity: 'normal',
        badge: 'كشف فارغ',
        title: 'ماركة بلا كشف باراميترز متحقق',
        description: `${b.brand} (${b.model}) — لا تعمل المراقبة والتحكم إلا بعد رفع كشف الإكسل المعتمد.`,
        timeLabel: 'الإعدادات',
        timestamp: now - 160 * 60000,
        iconKey: 'brand_no_sheet',
        targetRoute: 'engineer_excel',
        targetId: b.id,
      });
    }
  }

  return list.sort((a, b) => {
    const sDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sDiff !== 0) return sDiff;
    return b.timestamp - a.timestamp;
  });
}
