import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { KeyRound, X } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  pushBrandProfileToFirestore,
  pushDeviceToFirestore,
  pushFaultLogToFirestore,
  pushInverterTypeToFirestore,
  pushProjectToFirestore,
  subscribeToTechnicalCollections,
  uploadInitialTechnicalDataToFirestore,
} from './services/engineerSync';
import {
  connectIiotWebSocket,
  fetchIiotHealth,
  IiotBrokerState,
  pushGatewayConfig,
  sendIiotWriteCommand,
  syncDeviceToBackend,
  syncProfileToBackend,
} from './services/iiotClient';
import { CustomerProfilePage } from './components/CustomerProfilePage';
import { CustomersScreen } from './components/CustomersScreen';
import { DebtsScreen } from './components/DebtsScreen';
import { DeliverablesModal } from './components/DeliverablesModal';
import { EngineerCodesScreen } from './components/EngineerCodesScreen';
import { EngineerNightDashboard } from './components/engineer/EngineerNightDashboard';
import { EngineerOneScreenHome } from './components/engineer/EngineerOneScreenHome';
import { EngineerSubPages } from './components/engineer/EngineerSubPages';
import { InstallmentsScreen } from './components/InstallmentsScreen';
import { ItemsScreen } from './components/ItemsScreen';
import { LedgerScreen } from './components/LedgerScreen';
import { LoginScreen } from './components/LoginScreen';
import { ManualInvoiceModal } from './components/ManualInvoiceModal';
import { NotificationsPage } from './components/NotificationsPage';
import { SultanMonitoringPage } from './components/SultanMonitoringPage';
import { SultanOneScreenHome } from './components/SultanOneScreenHome';
import {
  exportCommercialBackupFile,
  loadAppStateWithMeta,
  parseCommercialBackupJson,
  recomputeInvoicesFromVouchers,
  saveCommercialStateLocal,
  saveTechnicalStateLocal,
} from './store';
import {
  AppNotification,
  AppRoute,
  AppState,
  BrandProfile,
  CatalogItem,
  Currency,
  Customer,
  DeviceRecord,
  EngineerAccessCode,
  EngineerProject,
  Installment,
  InverterType,
  Invoice,
  LedgerEntry,
  ParameterSheetVersion,
  ReceiptVoucher,
  StatementLog,
  UserRole,
} from './types';
import {
  generateNextInvoiceNumber,
  generateNextVoucherNumber,
  todayIsoDate,
  uid,
} from './utils/format';
import {
  computeEngineerNotifications,
  computeSultanNotifications,
} from './utils/notifications';

/**
 * Computes exact per-catalog-item quantity delta when completing or editing an invoice.
 * Stock is deducted ONCE on completion and adjusted purely by delta on subsequent edits!
 */
function applyStockDeltaForInvoice(
  items: CatalogItem[],
  prevMap: Record<string, number>,
  nextLines: Invoice['items'],
): { updatedItems: CatalogItem[]; nextMap: Record<string, number> } {
  const nextMap: Record<string, number> = {};
  for (const line of nextLines) {
    if (!line.catalogItemId) continue;
    nextMap[line.catalogItemId] = (nextMap[line.catalogItemId] ?? 0) + line.quantity;
  }

  const allItemIds = new Set([...Object.keys(prevMap), ...Object.keys(nextMap)]);
  if (allItemIds.size === 0) {
    return { updatedItems: items, nextMap };
  }

  const updatedItems = items.map((item) => {
    if (!allItemIds.has(item.id)) return item;
    const prevDeducted = prevMap[item.id] ?? 0;
    const desiredDeducted = nextMap[item.id] ?? 0;
    const delta = desiredDeducted - prevDeducted;
    if (delta === 0) return item;
    return {
      ...item,
      stockQty: Math.max(0, item.stockQty - delta),
    };
  });

  return { updatedItems, nextMap };
}

const SESSION_KEY = 'al_qatta_session_v1';

interface StoredSession {
  role: UserRole;
  engineerCodeId?: string;
}

function readStoredSession(currentState: AppState): UserRole | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed.role === 'sultan' && currentState.sultanAccessCode?.trim()) {
      return 'sultan';
    }
    if (parsed.role === 'engineer' && parsed.engineerCodeId) {
      const stillActive = currentState.engineerCodes.some(
        (c) => c.id === parsed.engineerCodeId && c.active,
      );
      if (stillActive) return 'engineer';
    }
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [bootMeta] = useState(() => loadAppStateWithMeta());
  const [state, setState] = useState<AppState>(bootMeta.state);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(
    bootMeta.lastBackupAt,
  );
  const [role, setRole] = useState<UserRole | null>(() => readStoredSession(state));
  const [route, setRoute] = useState<AppRoute>(() =>
    role === 'engineer' ? 'engineer_home' : 'home',
  );

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [focusInvoiceId, setFocusInvoiceId] = useState<string | undefined>(undefined);
  const [ledgerInitialCustomerId, setLedgerInitialCustomerId] = useState<
    string | undefined
  >(undefined);
  const [engineerInitialDeviceId, setEngineerInitialDeviceId] = useState<
    string | undefined
  >(undefined);
  const [engineerInitialProjectId, setEngineerInitialProjectId] = useState<
    string | undefined
  >(undefined);
  const [engineerBackRoute, setEngineerBackRoute] =
    useState<AppRoute>('engineer_home');

  const [deliverablesOpen, setDeliverablesOpen] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [sultanCodeModalOpen, setSultanCodeModalOpen] = useState(false);
  const [oldSultanCode, setOldSultanCode] = useState('');
  const [newSultanCode, setNewSultanCode] = useState('');
  const [confirmNewSultanCode, setConfirmNewSultanCode] = useState('');
  const [sultanCodeError, setSultanCodeError] = useState('');
  const [sultanCodeSuccess, setSultanCodeSuccess] = useState('');
  const [manualInvoiceOpen, setManualInvoiceOpen] = useState(false);
  const [manualInvoiceCustomerId, setManualInvoiceCustomerId] = useState<
    string | undefined
  >(undefined);
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string>('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [iiotBroker, setIiotBroker] = useState<IiotBrokerState>({
    wsConnected: false,
    brokerConfigured: false,
    brokerConnected: false,
    brokerHost: '',
  });
  const [lastCmdFeedback, setLastCmdFeedback] = useState<string>('');

  // Firebase Auth readiness gate (strictly for Engineer/Technical cloud sync ONLY)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setCloudAuthReady(true);
      if (!user) setCloudSyncStatus('');
    });
    return unsub;
  }, []);

  // Real-time IIoT WebSocket stream strictly for Engineer monitoring (zero fake telemetry!)
  useEffect(() => {
    if (role !== 'engineer') return;

    void fetchIiotHealth().then((h) => {
      if (!h.ok) return;
      setIiotBroker((prev) => ({
        ...prev,
        brokerConfigured: h.brokerConfigured,
        brokerConnected: h.brokerConnected,
        brokerHost: h.brokerHost,
      }));
    });

    // Hydrate backend in-memory registry with current active verified profiles and bound devices
    for (const bp of state.brandProfiles) {
      if (!bp.activeVersion) continue;
      const ver = bp.versions.find((v) => v.version === bp.activeVersion);
      if (ver) {
        void syncProfileToBackend(bp, ver);
      }
    }
    for (const dev of state.devices) {
      if (dev.gatewayId && dev.slaveId && dev.brandProfileId) {
        void syncDeviceToBackend(dev);
      }
    }

    const cleanup = connectIiotWebSocket(
      (evt) => {
        if (evt.type === 'snapshot') {
          setIiotBroker((prev) => ({
            ...prev,
            brokerConfigured: evt.configured,
            brokerConnected: evt.connected,
            brokerHost: evt.brokerHost,
          }));
          setState((prev) => ({
            ...prev,
            devices: prev.devices.map((d) => {
              const gw = evt.gateways.find((g) => g.gatewayId === d.gatewayId);
              const tel = evt.latestTelemetry.find((t) => t.deviceId === d.id);
              if (!gw && !tel) return d;
              return {
                ...d,
                gatewayOnline: gw ? gw.online : d.gatewayOnline,
                connected: gw ? gw.online : d.connected,
                liveParams: tel ? tel.params : d.liveParams,
                lastReadingAt: tel ? tel.timestamp : d.lastReadingAt,
              };
            }),
          }));
          return;
        }
        if (evt.type === 'broker_status') {
          setIiotBroker((prev) => ({
            ...prev,
            brokerConfigured: evt.configured,
            brokerConnected: evt.connected,
            brokerHost: evt.brokerHost,
          }));
          return;
        }
        if (evt.type === 'gateway_status') {
          setState((prev) => ({
            ...prev,
            devices: prev.devices.map((d) =>
              d.gatewayId === evt.gatewayId
                ? { ...d, gatewayOnline: evt.online, connected: evt.online }
                : d,
            ),
          }));
          return;
        }
        if (evt.type === 'telemetry') {
          setState((prev) => ({
            ...prev,
            devices: prev.devices.map((d) => {
              if (d.id !== evt.deviceId) return d;
              // Opportunistically reflect standard pump fields when parameter names match
              const freqEntry = Object.entries(evt.params).find(([k]) => k.includes('تردد') && !k.includes('مطلوب'));
              const ampEntry = Object.entries(evt.params).find(([k]) => k.includes('تيار'));
              const voltEntry = Object.entries(evt.params).find(([k]) => k.includes('جهد'));
              const faultEntry = Object.entries(evt.params).find(([k]) => k.includes('عطل'));
              return {
                ...d,
                gatewayOnline: true,
                connected: true,
                lastReadingAt: evt.timestamp,
                liveParams: { ...(d.liveParams ?? {}), ...evt.params },
                pumpReadings: {
                  ...d.pumpReadings,
                  currentFrequencyHz:
                    freqEntry && typeof freqEntry[1].value === 'number'
                      ? freqEntry[1].value
                      : d.pumpReadings.currentFrequencyHz,
                  currentAmp:
                    ampEntry && typeof ampEntry[1].value === 'number'
                      ? ampEntry[1].value
                      : d.pumpReadings.currentAmp,
                  voltageV:
                    voltEntry && typeof voltEntry[1].value === 'number'
                      ? voltEntry[1].value
                      : d.pumpReadings.voltageV,
                  faultCode:
                    faultEntry && Number(faultEntry[1].value) > 0
                      ? String(faultEntry[1].value)
                      : d.pumpReadings.faultCode,
                },
              };
            }),
          }));
          return;
        }
        if (evt.type === 'ack') {
          setLastCmdFeedback(evt.message);
          setState((prev) => ({
            ...prev,
            devices: prev.devices.map((d) =>
              d.id === evt.deviceId
                ? {
                    ...d,
                    lastAck: {
                      cmdId: evt.cmdId,
                      ok: evt.ok,
                      message: evt.message,
                      param: evt.param,
                      timestamp: evt.timestamp,
                    },
                  }
                : d,
            ),
          }));
        }
      },
      (wsConnected) => {
        setIiotBroker((prev) => ({ ...prev, wsConnected }));
      },
    );

    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  // Real-time Firestore sync ONLY for Engineer projects/devices/fault logs/brands/types
  // Commercial data is NEVER queried, read, or written to Firestore!
  useEffect(() => {
    if (!cloudAuthReady || !cloudUser) return;
    setCloudSyncStatus('جارٍ مزامنة المشاريع والمراقبة...');
    const unsubscribe = subscribeToTechnicalCollections({
      onProjects: (projects) => {
        setState((prev) => ({ ...prev, engineerProjects: projects }));
        setCloudSyncStatus('متزامن لحظياً مع السحابة');
      },
      onDevices: (devices) => {
        setState((prev) => ({ ...prev, devices }));
        setCloudSyncStatus('متزامن لحظياً مع السحابة');
      },
      onFaultLogs: (logs) => {
        setState((prev) => ({ ...prev, faultLogs: logs }));
      },
      onInverterTypes: (types) => {
        setState((prev) => ({ ...prev, inverterTypes: types }));
      },
      onBrandProfiles: (brands) => {
        setState((prev) => ({ ...prev, brandProfiles: brands }));
      },
      onError: (msg) => {
        setCloudSyncStatus(msg);
      },
    });
    return unsubscribe;
  }, [cloudAuthReady, cloudUser?.uid]);

  const handleConnectCloudSync = async () => {
    setCloudBusy(true);
    setCloudSyncStatus('');
    try {
      await signInWithPopup(auth, googleProvider);
      setCloudSyncStatus('تم ربط المزامنة السحابية للمشاريع والمراقبة بنجاح.');
    } catch {
      setCloudSyncStatus('لم يتم إكمال الربط السحابي. يمكنك المتابعة بالوضع المحلي.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDisconnectCloudSync = async () => {
    setCloudBusy(true);
    try {
      await signOut(auth);
      setCloudSyncStatus('');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleUploadCurrentTechnicalData = async () => {
    if (!cloudUser) return;
    setCloudBusy(true);
    try {
      await uploadInitialTechnicalDataToFirestore({
        projects: state.engineerProjects,
        devices: state.devices,
        faultLogs: state.faultLogs,
        inverterTypes: state.inverterTypes,
        brandProfiles: state.brandProfiles,
      });
      setCloudSyncStatus('تم رفع المشاريع والأجهزة الحالية للسحابة بنجاح.');
    } catch {
      setCloudSyncStatus('تعذر رفع المشاريع للسحابة. تحقق من صلاحية الحساب.');
    } finally {
      setCloudBusy(false);
    }
  };

  // Automatic isolated local commercial save + backup on EVERY commercial change
  useEffect(() => {
    const savedAt = saveCommercialStateLocal(state);
    setLastBackupAt(savedAt);
  }, [
    state.customers,
    state.items,
    state.invoices,
    state.receiptVouchers,
    state.ledgerEntries,
    state.statementLogs,
    state.installments,
    state.engineerCodes,
    state.sultanAccessCode,
    state.sultanReadNotifIds,
  ]);

  // Separate technical persistence (never mixed with commercial backup!)
  useEffect(() => {
    saveTechnicalStateLocal(state);
  }, [
    state.inverterTypes,
    state.brandProfiles,
    state.engineerProjects,
    state.devices,
    state.faultLogs,
    state.activeEngineerName,
    state.engineerReadNotifIds,
  ]);

  // Strict guard: prevent browser back navigation from ever switching roles or exposing Sultan screens to Engineer
  useEffect(() => {
    const handlePop = () => {
      if (role === 'engineer') {
        setRoute('engineer_home');
      }
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [role]);

  // Isolated Live Notifications (ZERO duplicates, auto-resolved when fixed!)
  const sultanNotifications = useMemo(
    () => computeSultanNotifications(state),
    [state],
  );
  const engineerNotifications = useMemo(
    () => computeEngineerNotifications(state),
    [state],
  );

  const sultanUnreadCount = useMemo(() => {
    const read = new Set(state.sultanReadNotifIds);
    return sultanNotifications.filter((n) => !read.has(n.id)).length;
  }, [sultanNotifications, state.sultanReadNotifIds]);

  const engineerUnreadCount = useMemo(() => {
    const read = new Set(state.engineerReadNotifIds);
    return engineerNotifications.filter((n) => !read.has(n.id)).length;
  }, [engineerNotifications, state.engineerReadNotifIds]);

  const handleSetFirstSultanCode = (newCode: string) => {
    setState((prev) => ({
      ...prev,
      sultanAccessCode: newCode.trim(),
    }));
  };

  const handleLoginSultan = () => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ role: 'sultan' }));
    } catch {
      // ignore storage restrictions
    }
    setRole('sultan');
    setRoute('home');
  };

  const handleLoginEngineer = (codeObj: EngineerAccessCode) => {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ role: 'engineer', engineerCodeId: codeObj.id }),
      );
    } catch {
      // ignore storage restrictions
    }
    setState((prev) => ({
      ...prev,
      activeEngineerName: codeObj.engineerName,
      engineerCodes: prev.engineerCodes.map((c) =>
        c.id === codeObj.id ? { ...c, lastUsedAt: new Date().toISOString() } : c,
      ),
    }));
    setRole('engineer');
    setRoute('engineer_home');
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setRole(null);
    setRoute('home');
    setCodeModalOpen(false);
    setSultanCodeModalOpen(false);
    setManualInvoiceOpen(false);
  };

  const handleChangeSultanCode = (e: React.FormEvent) => {
    e.preventDefault();
    setSultanCodeSuccess('');
    const current = (state.sultanAccessCode ?? '').trim();
    if (oldSultanCode.trim() !== current) {
      setSultanCodeError('الكود الحالي غير صحيح');
      return;
    }
    const next = newSultanCode.trim();
    if (next.length < 4) {
      setSultanCodeError('الكود الجديد قصير، أدخل 4 أحرف أو أرقام على الأقل.');
      return;
    }
    if (next !== confirmNewSultanCode.trim()) {
      setSultanCodeError('تأكيد الكود الجديد غير متطابق.');
      return;
    }
    if (
      state.engineerCodes.some((c) => c.code.toUpperCase() === next.toUpperCase())
    ) {
      setSultanCodeError('هذا الكود مستخدم للمهندس، اختر كوداً خاصاً بك.');
      return;
    }
    setState((prev) => ({ ...prev, sultanAccessCode: next }));
    setOldSultanCode('');
    setNewSultanCode('');
    setConfirmNewSultanCode('');
    setSultanCodeError('');
    setSultanCodeSuccess('تم تحديث كود سلطان الخاص بنجاح.');
  };

  // Commercial CRUD (Sultan ONLY)
  const upsertCustomer = (customer: Customer) => {
    setState((prev) => {
      const exists = prev.customers.some((c) => c.id === customer.id);
      return {
        ...prev,
        customers: exists
          ? prev.customers.map((c) => (c.id === customer.id ? customer : c))
          : [customer, ...prev.customers],
      };
    });
  };

  const upsertItem = (item: CatalogItem) => {
    setState((prev) => {
      const exists = prev.items.some((i) => i.id === item.id);
      return {
        ...prev,
        items: exists
          ? prev.items.map((i) => (i.id === item.id ? item : i))
          : [item, ...prev.items],
      };
    });
  };

  const bulkImportItems = (newItems: CatalogItem[]) => {
    setState((prev) => ({
      ...prev,
      items: [...newItems, ...prev.items],
    }));
  };

  const deleteItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
    }));
  };

  const addLedgerEntry = (entry: LedgerEntry) => {
    setState((prev) => ({
      ...prev,
      ledgerEntries: [...prev.ledgerEntries, { ...entry, entryType: entry.entryType ?? 'manual' }],
    }));
  };

  /**
   * Canceling/deleting a ledger entry cleanly recalculates dependent balances:
   * - If linked to a receipt voucher -> removes voucher & recomputes invoice paidAmount & guarantee.active.
   * - If linked to a credit/cash invoice initial row -> cancels the entire invoice & restores stock.
   */
  const deleteLedgerEntry = (id: string) => {
    setState((prev) => {
      const target = prev.ledgerEntries.find((e) => e.id === id);
      if (!target) return prev;

      if (target.voucherId) {
        const nextVouchers = prev.receiptVouchers.filter(
          (v) => v.id !== target.voucherId,
        );
        const nextInvoices = recomputeInvoicesFromVouchers(
          prev.invoices,
          nextVouchers,
        );
        return {
          ...prev,
          receiptVouchers: nextVouchers,
          invoices: nextInvoices,
          ledgerEntries: prev.ledgerEntries.filter(
            (e) => e.id !== id && e.voucherId !== target.voucherId,
          ),
        };
      }

      if (
        target.invoiceId &&
        (target.entryType === 'invoice_debit' ||
          target.entryType === 'credit_remaining' ||
          target.entryType === 'cash_sale')
      ) {
        const inv = prev.invoices.find((i) => i.id === target.invoiceId);
        const restoredItems = inv
          ? prev.items.map((item) => {
              const deducted = inv.stockDeductedMap?.[item.id] ?? 0;
              return deducted > 0
                ? { ...item, stockQty: item.stockQty + deducted }
                : item;
            })
          : prev.items;
        return {
          ...prev,
          items: restoredItems,
          invoices: prev.invoices.filter((i) => i.id !== target.invoiceId),
          receiptVouchers: prev.receiptVouchers.filter(
            (v) => v.invoiceId !== target.invoiceId,
          ),
          installments: prev.installments.filter(
            (inst) => inst.invoiceId !== target.invoiceId,
          ),
          ledgerEntries: prev.ledgerEntries.filter(
            (e) => e.invoiceId !== target.invoiceId,
          ),
        };
      }

      return {
        ...prev,
        ledgerEntries: prev.ledgerEntries.filter((e) => e.id !== id),
      };
    });
  };

  const cancelInvoice = (invoiceId: string) => {
    setState((prev) => {
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv) return prev;
      const restoredItems = prev.items.map((item) => {
        const deducted = inv.stockDeductedMap?.[item.id] ?? 0;
        return deducted > 0
          ? { ...item, stockQty: item.stockQty + deducted }
          : item;
      });
      return {
        ...prev,
        items: restoredItems,
        invoices: prev.invoices.filter((i) => i.id !== invoiceId),
        receiptVouchers: prev.receiptVouchers.filter((v) => v.invoiceId !== invoiceId),
        installments: prev.installments.filter((inst) => inst.invoiceId !== invoiceId),
        ledgerEntries: prev.ledgerEntries.filter((e) => e.invoiceId !== invoiceId),
      };
    });
  };

  const addReceiptVoucher = (params: {
    customerId: string;
    invoiceId?: string;
    amount: number;
    currency: Currency;
    originalCurrency?: Currency;
    originalAmount?: number;
    exchangeRate?: number;
    date: string;
    notes: string;
  }) => {
    if (params.amount <= 0) return;
    setState((prev) => {
      const targetInv = params.invoiceId
        ? prev.invoices.find((i) => i.id === params.invoiceId)
        : undefined;
      if (!targetInv) return prev; // Enforce strict invoice linkage for every payment

      let workingItems = prev.items;
      let workingInvoices = prev.invoices;
      const addedEntries: LedgerEntry[] = [];
      const nowIso = new Date().toISOString();

      // Recording a payment on a draft invoice auto-approves, deducts stock, posts full invoice debit, and locks it
      if (targetInv.docStatus === 'draft') {
        const { updatedItems, nextMap } = applyStockDeltaForInvoice(
          workingItems,
          targetInv.stockDeductedMap ?? {},
          targetInv.items,
        );
        workingItems = updatedItems;
        const approvedInv: Invoice = {
          ...targetInv,
          docStatus: 'approved',
          approvedAt: nowIso,
          stockDeductedMap: nextMap,
        };
        workingInvoices = workingInvoices.map((i) =>
          i.id === targetInv.id ? approvedInv : i,
        );
        addedEntries.push({
          id: uid('led'),
          customerId: approvedInv.customerId,
          invoiceId: approvedInv.id,
          entryType: 'invoice_debit',
          date: approvedInv.date,
          description: `فاتورة مبيعات رقم #${approvedInv.invoiceNumber}${
            approvedInv.status === 'incomplete_items' ? ' (يدوية ناقصة الأصناف)' : ''
          }`,
          currency: approvedInv.currency,
          debit: approvedInv.amount,
          credit: 0,
          createdAt: nowIso,
        });
      }

      const appliedCurrency: Currency = targetInv.currency;
      const alreadyPaid = prev.receiptVouchers
        .filter((v) => v.invoiceId === targetInv.id)
        .reduce((s, v) => s + v.amount, 0);
      const amountToApply = Math.min(
        params.amount,
        Math.max(0, targetInv.amount - alreadyPaid),
      );
      if (amountToApply <= 0) return prev;

      const voucherNumber = generateNextVoucherNumber(
        prev.receiptVouchers.map((v) => v.voucherNumber),
      );

      const isCrossCurrency =
        Boolean(params.originalCurrency) &&
        params.originalCurrency !== appliedCurrency &&
        Boolean(params.originalAmount && params.originalAmount > 0) &&
        Boolean(params.exchangeRate && params.exchangeRate > 0);

      const voucherCreatedAt = new Date(Date.now() + 1000).toISOString();
      const voucher: ReceiptVoucher = {
        id: uid('rv'),
        voucherNumber,
        customerId: targetInv.customerId,
        invoiceId: targetInv.id,
        date: params.date || todayIsoDate(),
        amount: Math.round(amountToApply * 100) / 100,
        currency: appliedCurrency,
        ...(isCrossCurrency
          ? {
              originalCurrency: params.originalCurrency,
              originalAmount: params.originalAmount,
              exchangeRate: params.exchangeRate,
            }
          : {}),
        notes: params.notes,
        createdAt: voucherCreatedAt,
      };

      const curShort = (c: Currency) =>
        c === 'YER' ? 'يمني' : c === 'SAR' ? 'سعودي' : 'دولار';

      const crossDesc = isCrossCurrency
        ? ` - سداد ${params.originalAmount!.toLocaleString('en-US')} ${curShort(
            params.originalCurrency!,
          )} (بسعر ${params.exchangeRate}) = ${voucher.amount.toLocaleString(
            'en-US',
          )} ${curShort(appliedCurrency)}`
        : '';

      const nextVouchers = [...prev.receiptVouchers, voucher];
      const nextInvoices = recomputeInvoicesFromVouchers(workingInvoices, nextVouchers);
      addedEntries.push({
        id: uid('led'),
        customerId: voucher.customerId,
        invoiceId: voucher.invoiceId,
        voucherId: voucher.id,
        voucherNumber: voucher.voucherNumber,
        entryType: 'receipt_voucher',
        date: voucher.date,
        description: `سند قبض رقم ${voucher.voucherNumber}${
          voucher.notes ? ` (${voucher.notes})` : ''
        } - فاتورة #${targetInv.invoiceNumber}${crossDesc}`,
        currency: voucher.currency,
        ...(isCrossCurrency
          ? {
              originalCurrency: params.originalCurrency,
              originalAmount: params.originalAmount,
              exchangeRate: params.exchangeRate,
            }
          : {}),
        debit: 0,
        credit: voucher.amount,
        createdAt: voucher.createdAt,
      });

      return {
        ...prev,
        items: workingItems,
        receiptVouchers: nextVouchers,
        invoices: nextInvoices,
        ledgerEntries: [...prev.ledgerEntries, ...addedEntries],
      };
    });
  };

  const logStatementSent = (log: StatementLog) => {
    setState((prev) => ({
      ...prev,
      statementLogs: [log, ...prev.statementLogs],
    }));
  };

  const upsertInstallment = (inst: Installment) => {
    setState((prev) => {
      const exists = prev.installments.some((i) => i.id === inst.id);
      return {
        ...prev,
        installments: exists
          ? prev.installments.map((i) => (i.id === inst.id ? inst : i))
          : [...prev.installments, inst],
      };
    });
  };

  const markInstallmentPaid = (instId: string) => {
    setState((prev) => {
      const target = prev.installments.find((i) => i.id === instId);
      if (!target || target.status === 'paid') return prev;
      const targetInv = target.invoiceId
        ? prev.invoices.find((i) => i.id === target.invoiceId)
        : undefined;

      let workingItems = prev.items;
      let workingInvoices = prev.invoices;
      const addedEntries: LedgerEntry[] = [];
      const nowIso = new Date().toISOString();

      if (targetInv && targetInv.docStatus === 'draft') {
        const { updatedItems, nextMap } = applyStockDeltaForInvoice(
          workingItems,
          targetInv.stockDeductedMap ?? {},
          targetInv.items,
        );
        workingItems = updatedItems;
        workingInvoices = workingInvoices.map((i) =>
          i.id === targetInv.id
            ? { ...i, docStatus: 'approved', approvedAt: nowIso, stockDeductedMap: nextMap }
            : i,
        );
        addedEntries.push({
          id: uid('led'),
          customerId: targetInv.customerId,
          invoiceId: targetInv.id,
          entryType: 'invoice_debit',
          date: targetInv.date,
          description: `فاتورة مبيعات رقم #${targetInv.invoiceNumber}${
            targetInv.status === 'incomplete_items' ? ' (يدوية ناقصة الأصناف)' : ''
          }`,
          currency: targetInv.currency,
          debit: targetInv.amount,
          credit: 0,
          createdAt: nowIso,
        });
      }

      const voucherNumber = generateNextVoucherNumber(
        prev.receiptVouchers.map((v) => v.voucherNumber),
      );
      const voucherCreatedAt = new Date(Date.now() + 1000).toISOString();
      const voucher: ReceiptVoucher = {
        id: uid('rv'),
        voucherNumber,
        customerId: target.customerId,
        invoiceId: target.invoiceId,
        date: todayIsoDate(),
        amount: target.amount,
        currency: target.currency,
        notes: `تحصيل قسط (${target.notes || target.dueDate})`,
        createdAt: voucherCreatedAt,
      };
      const nextVouchers = [...prev.receiptVouchers, voucher];
      const nextInvoices = recomputeInvoicesFromVouchers(workingInvoices, nextVouchers);
      addedEntries.push({
        id: uid('led'),
        customerId: target.customerId,
        invoiceId: target.invoiceId,
        voucherId: voucher.id,
        voucherNumber,
        entryType: 'receipt_voucher',
        date: voucher.date,
        description: `سند قبض رقم ${voucherNumber} - تحصيل قسط (${
          target.notes || target.dueDate
        })${targetInv ? ` - فاتورة #${targetInv.invoiceNumber}` : ''}`,
        currency: target.currency,
        debit: 0,
        credit: target.amount,
        createdAt: voucher.createdAt,
      });
      return {
        ...prev,
        items: workingItems,
        installments: prev.installments.map((i) =>
          i.id === instId ? { ...i, status: 'paid', paidAt: todayIsoDate() } : i,
        ),
        receiptVouchers: nextVouchers,
        invoices: nextInvoices,
        ledgerEntries: [...prev.ledgerEntries, ...addedEntries],
      };
    });
  };

  /**
   * Strict Movement-Based Accounting Rule:
   * - Draft invoice (`asDraft = true`): editable items & amount; NO stock deduction, NO ledger entry, NO voucher.
   * - Approved invoice (`asDraft = false`): deducts stock once, posts ONE full-value DEBIT entry (`invoice_debit`),
   *   and if cash or initial down payment > 0, creates an independent numbered ReceiptVoucher CREDIT entry.
   * - Installment due date is a pure reminder and NEVER writes a ledger movement until actually paid.
   */
  const saveNewInvoice = (
    invoice: Invoice,
    createInstallmentDueDate?: string,
    asDraft = false,
  ) => {
    setState((prev) => {
      const nextNumber =
        invoice.invoiceNumber?.trim() ||
        generateNextInvoiceNumber(prev.invoices.map((i) => i.invoiceNumber));
      const isCash = invoice.paymentType === 'cash';
      const nowIso = new Date().toISOString();

      if (asDraft) {
        const draftInvoice: Invoice = {
          ...invoice,
          invoiceNumber: nextNumber,
          docStatus: 'draft',
          paidAmount: 0,
          initialPaidAmount: 0,
          stockDeductedMap: {},
          guarantee: invoice.guarantee
            ? { ...invoice.guarantee, active: false }
            : undefined,
        };
        return {
          ...prev,
          invoices: [draftInvoice, ...prev.invoices],
        };
      }

      const { updatedItems, nextMap } = applyStockDeltaForInvoice(
        prev.items,
        {},
        invoice.items,
      );
      const initialPaid = isCash
        ? invoice.amount
        : Math.max(0, Math.min(invoice.amount, invoice.paidAmount));
      const remaining = Math.max(0, invoice.amount - initialPaid);

      const newVouchers: ReceiptVoucher[] = [...prev.receiptVouchers];
      const newLedgerEntries: LedgerEntry[] = [
        {
          id: uid('led'),
          customerId: invoice.customerId,
          invoiceId: invoice.id,
          entryType: 'invoice_debit',
          date: invoice.date,
          description: `فاتورة مبيعات رقم #${nextNumber}${
            invoice.status === 'incomplete_items' ? ' (يدوية ناقصة الأصناف)' : ''
          }`,
          currency: invoice.currency,
          debit: invoice.amount,
          credit: 0,
          createdAt: nowIso,
        },
      ];

      if (initialPaid > 0) {
        const voucherNumber = generateNextVoucherNumber(
          newVouchers.map((v) => v.voucherNumber),
        );
        const voucherCreatedAt = new Date(Date.now() + 1000).toISOString();
        const voucher: ReceiptVoucher = {
          id: uid('rv'),
          voucherNumber,
          customerId: invoice.customerId,
          invoiceId: invoice.id,
          date: invoice.date,
          amount: Math.round(initialPaid * 100) / 100,
          currency: invoice.currency,
          notes: isCash
            ? `سداد فاتورة نقدية #${nextNumber}`
            : `دفعة مقدمة لفاتورة #${nextNumber}`,
          createdAt: voucherCreatedAt,
        };
        newVouchers.push(voucher);
        newLedgerEntries.push({
          id: uid('led'),
          customerId: invoice.customerId,
          invoiceId: invoice.id,
          voucherId: voucher.id,
          voucherNumber,
          entryType: 'receipt_voucher',
          date: invoice.date,
          description: `سند قبض رقم ${voucherNumber} - ${
            isCash
              ? `سداد فاتورة نقدية #${nextNumber}`
              : `دفعة مقدمة لفاتورة #${nextNumber}`
          }`,
          currency: invoice.currency,
          debit: 0,
          credit: voucher.amount,
          createdAt: voucherCreatedAt,
        });
      }

      const savedInvoice: Invoice = {
        ...invoice,
        invoiceNumber: nextNumber,
        docStatus: 'approved',
        approvedAt: nowIso,
        initialPaidAmount: initialPaid,
        paidAmount: initialPaid,
        stockDeductedMap: nextMap,
        guarantee: invoice.guarantee
          ? { ...invoice.guarantee, active: !isCash && remaining > 0 }
          : undefined,
      };

      const newInstallment: Installment | null =
        createInstallmentDueDate && !isCash && remaining > 0
          ? {
              id: uid('inst'),
              customerId: invoice.customerId,
              invoiceId: invoice.id,
              amount: remaining,
              currency: invoice.currency,
              dueDate: createInstallmentDueDate,
              status: 'remaining',
              notes: `قسط فاتورة #${nextNumber}`,
            }
          : null;

      return {
        ...prev,
        items: updatedItems,
        invoices: recomputeInvoicesFromVouchers(
          [savedInvoice, ...prev.invoices],
          newVouchers,
        ),
        receiptVouchers: newVouchers,
        ledgerEntries: [...prev.ledgerEntries, ...newLedgerEntries],
        installments: newInstallment
          ? [...prev.installments, newInstallment]
          : prev.installments,
      };
    });
  };

  const approveInvoice = (invoiceId: string) => {
    setState((prev) => {
      const target = prev.invoices.find((i) => i.id === invoiceId);
      if (!target || target.docStatus !== 'draft') return prev;
      const nowIso = new Date().toISOString();
      const { updatedItems, nextMap } = applyStockDeltaForInvoice(
        prev.items,
        target.stockDeductedMap ?? {},
        target.items,
      );
      const approvedInv: Invoice = {
        ...target,
        docStatus: 'approved',
        approvedAt: nowIso,
        stockDeductedMap: nextMap,
        guarantee: target.guarantee
          ? { ...target.guarantee, active: target.paymentType === 'credit' && target.amount > 0 }
          : undefined,
      };
      const debitEntry: LedgerEntry = {
        id: uid('led'),
        customerId: approvedInv.customerId,
        invoiceId: approvedInv.id,
        entryType: 'invoice_debit',
        date: approvedInv.date,
        description: `فاتورة مبيعات رقم #${approvedInv.invoiceNumber}${
          approvedInv.status === 'incomplete_items' ? ' (يدوية ناقصة الأصناف)' : ''
        }`,
        currency: approvedInv.currency,
        debit: approvedInv.amount,
        credit: 0,
        createdAt: nowIso,
      };
      return {
        ...prev,
        items: updatedItems,
        invoices: prev.invoices.map((i) => (i.id === invoiceId ? approvedInv : i)),
        ledgerEntries: [...prev.ledgerEntries, debitEntry],
      };
    });
  };

  const updateInvoiceWithItems = (updatedInvoice: Invoice) => {
    setState((prev) => {
      const existing = prev.invoices.find((i) => i.id === updatedInvoice.id);
      if (!existing) return prev;

      const hasPayments = prev.receiptVouchers.some((v) => v.invoiceId === existing.id);
      const isDraft = existing.docStatus === 'draft' && !hasPayments;

      if (isDraft) {
        return {
          ...prev,
          invoices: prev.invoices.map((i) =>
            i.id === existing.id
              ? {
                  ...existing,
                  items: updatedInvoice.items,
                  amount: updatedInvoice.amount,
                  notes: updatedInvoice.notes,
                  status: updatedInvoice.items.length > 0 ? 'complete' : 'incomplete_items',
                  docStatus: 'draft',
                }
              : i,
          ),
        };
      }

      // Approved / locked invoice: strictly only incomplete manual invoices can complete items WITHOUT changing amount!
      if (existing.status !== 'incomplete_items') {
        return prev;
      }

      const { updatedItems, nextMap } = applyStockDeltaForInvoice(
        prev.items,
        existing.stockDeductedMap ?? {},
        updatedInvoice.items,
      );
      return {
        ...prev,
        items: updatedItems,
        invoices: prev.invoices.map((i) =>
          i.id === existing.id
            ? {
                ...existing,
                items: updatedInvoice.items,
                status: updatedInvoice.items.length > 0 ? 'complete' : 'incomplete_items',
                stockDeductedMap: nextMap,
                // Strictly preserve locked fields:
                amount: existing.amount,
                paymentType: existing.paymentType,
                currency: existing.currency,
                date: existing.date,
                docStatus: 'approved',
              }
            : i,
        ),
      };
    });
  };

  const addInvoiceAdjustmentOrReturn = (params: {
    invoiceId: string;
    kind: 'return' | 'adjustment';
    side: 'credit' | 'debit';
    amount: number;
    date: string;
    reason: string;
  }) => {
    if (params.amount <= 0) return;
    setState((prev) => {
      const inv = prev.invoices.find((i) => i.id === params.invoiceId);
      if (!inv || inv.docStatus === 'draft') return prev;
      const label = params.kind === 'return' ? 'مرتجع' : 'تسوية';
      const entry: LedgerEntry = {
        id: uid('led'),
        customerId: inv.customerId,
        invoiceId: inv.id,
        entryType: params.kind,
        date: params.date || todayIsoDate(),
        description: `${label} على فاتورة #${inv.invoiceNumber}${
          params.reason.trim() ? ` - ${params.reason.trim()}` : ''
        }`,
        currency: inv.currency,
        debit: params.side === 'debit' ? params.amount : 0,
        credit: params.side === 'credit' ? params.amount : 0,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        ledgerEntries: [...prev.ledgerEntries, entry],
      };
    });
  };

  const recordInvoicePayment = (invoiceId: string, amount: number) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv || amount <= 0) return;
    addReceiptVoucher({
      customerId: inv.customerId,
      invoiceId: inv.id,
      amount,
      currency: inv.currency,
      date: todayIsoDate(),
      notes: 'دفعة سداد',
    });
  };

  const scheduleInstallmentForInvoice = (params: {
    invoiceId: string;
    amount: number;
    dueDate: string;
    notes: string;
  }) => {
    if (params.amount <= 0 || !params.dueDate) return;
    setState((prev) => {
      const inv = prev.invoices.find((i) => i.id === params.invoiceId);
      if (!inv) return prev;
      const inst: Installment = {
        id: uid('inst'),
        customerId: inv.customerId,
        invoiceId: inv.id,
        amount: params.amount,
        currency: inv.currency,
        dueDate: params.dueDate,
        status: 'remaining',
        notes: params.notes.trim() || `قسط فاتورة #${inv.invoiceNumber}`,
      };
      return {
        ...prev,
        installments: [...prev.installments, inst],
      };
    });
  };

  const updateInvoiceGuarantee = (
    invoiceId: string,
    guarantee: NonNullable<Invoice['guarantee']>,
  ) => {
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId ? { ...i, guarantee } : i,
      ),
    }));
  };

  // Commercial Local Backup Export & Restore (NEVER touches Engineer/Firestore data!)
  const handleExportCommercialBackup = (): string => {
    return exportCommercialBackupFile(state);
  };

  const handleImportCommercialBackupFile = async (
    file: File,
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const rawText = await file.text();
      const parsed = parseCommercialBackupJson(rawText);
      if (!parsed.ok) {
        return { ok: false, message: parsed.error };
      }
      setState((prev) => ({
        ...prev,
        ...parsed.data,
        // Strictly preserve Engineer / technical data untouched!
        inverterTypes: prev.inverterTypes,
        brandProfiles: prev.brandProfiles,
        engineerProjects: prev.engineerProjects,
        devices: prev.devices,
        faultLogs: prev.faultLogs,
        activeEngineerName: prev.activeEngineerName,
        engineerReadNotifIds: prev.engineerReadNotifIds,
      }));
      return {
        ok: true,
        message: 'تمت استعادة النسخة الاحتياطية التجارية محلياً دون المساس ببيانات المهندس أو المشاريع.',
      };
    } catch {
      return { ok: false, message: 'تعذر قراءة الملف المختار.' };
    }
  };

  const upsertEngineerCode = (codeObj: EngineerAccessCode) => {
    setState((prev) => {
      const exists = prev.engineerCodes.some((c) => c.id === codeObj.id);
      if (exists) {
        return {
          ...prev,
          engineerCodes: prev.engineerCodes.map((c) => (c.id === codeObj.id ? codeObj : c)),
        };
      }
      // Generating a new Engineer code immediately invalidates ALL previous codes!
      return {
        ...prev,
        engineerCodes: [
          codeObj,
          ...prev.engineerCodes.map((c) => ({ ...c, active: false })),
        ],
      };
    });
  };

  const deleteEngineerCode = (id: string) => {
    setState((prev) => ({
      ...prev,
      engineerCodes: prev.engineerCodes.filter((c) => c.id !== id),
    }));
  };

  // Engineer technical CRUD (synced live to Firestore when cloudUser is connected!)
  const upsertProject = (proj: EngineerProject) => {
    setState((prev) => {
      const exists = prev.engineerProjects.some((p) => p.id === proj.id);
      return {
        ...prev,
        engineerProjects: exists
          ? prev.engineerProjects.map((p) => (p.id === proj.id ? proj : p))
          : [proj, ...prev.engineerProjects],
      };
    });
    if (cloudUser) {
      void pushProjectToFirestore(proj).catch(() =>
        setCloudSyncStatus('حُفظ المشروع محلياً — تعذر رفعه للسحابة مؤقتاً.'),
      );
    }
  };

  const upsertDevice = (device: DeviceRecord) => {
    setState((prev) => {
      const exists = prev.devices.some((d) => d.id === device.id);
      return {
        ...prev,
        devices: exists
          ? prev.devices.map((d) => (d.id === device.id ? device : d))
          : [device, ...prev.devices],
      };
    });
    if (cloudUser) {
      void pushDeviceToFirestore(device).catch(() =>
        setCloudSyncStatus('حُفظ الجهاز محلياً — تعذر رفعه للسحابة مؤقتاً.'),
      );
    }
    if (device.gatewayId && device.slaveId && device.brandProfileId) {
      void syncDeviceToBackend(device).then((res) => {
        if (res.ok) {
          setLastCmdFeedback(
            `تم تسجيل الجهاز (${device.siteName}) ومحاولة دفع تهيئة البوابة (${device.gatewayId}).`,
          );
        } else if (res.error) {
          setLastCmdFeedback(res.error);
        }
      });
    }
  };

  const addInverterType = (typeObj: InverterType) => {
    setState((prev) => ({
      ...prev,
      inverterTypes: [...prev.inverterTypes, typeObj],
    }));
    if (cloudUser) {
      void pushInverterTypeToFirestore(typeObj).catch(() => undefined);
    }
  };

  const upsertBrandProfile = (brand: BrandProfile) => {
    setState((prev) => {
      const exists = prev.brandProfiles.some((b) => b.id === brand.id);
      return {
        ...prev,
        brandProfiles: exists
          ? prev.brandProfiles.map((b) => (b.id === brand.id ? brand : b))
          : [...prev.brandProfiles, brand],
      };
    });
    if (cloudUser) {
      void pushBrandProfileToFirestore(brand).catch(() => undefined);
    }
  };

  const saveSheetVersion = (
    brandProfileId: string,
    newVersion: ParameterSheetVersion,
  ) => {
    let updatedBrand: BrandProfile | null = null;
    setState((prev) => ({
      ...prev,
      brandProfiles: prev.brandProfiles.map((b) => {
        if (b.id !== brandProfileId) return b;
        updatedBrand = {
          ...b,
          activeVersion: newVersion.version,
          versions: [...b.versions, newVersion],
        };
        return updatedBrand;
      }),
    }));
    if (cloudUser && updatedBrand) {
      void pushBrandProfileToFirestore(updatedBrand).catch(() => undefined);
    }
    if (updatedBrand) {
      void syncProfileToBackend(updatedBrand, newVersion);
    }
  };

  const restoreSheetVersion = (brandProfileId: string, versionNumber: number) => {
    let updatedBrand: BrandProfile | null = null;
    setState((prev) => ({
      ...prev,
      brandProfiles: prev.brandProfiles.map((b) => {
        if (b.id !== brandProfileId) return b;
        updatedBrand = { ...b, activeVersion: versionNumber };
        return updatedBrand;
      }),
    }));
    if (cloudUser && updatedBrand) {
      void pushBrandProfileToFirestore(updatedBrand).catch(() => undefined);
    }
    if (updatedBrand) {
      const targetBrand = updatedBrand as BrandProfile;
      const ver = targetBrand.versions.find((v) => v.version === versionNumber);
      if (ver) void syncProfileToBackend(targetBrand, ver);
    }
  };

  const recordCommand = (deviceId: string, label: string, value?: string) => {
    const devSnapshot = state.devices.find((d) => d.id === deviceId);
    if (!devSnapshot) return;
    const nextRunState =
      label === 'تشغيل' || label === 'إعادة تشغيل بعد العطل'
        ? 'running'
        : label === 'إيقاف'
          ? 'stopped'
          : devSnapshot.runState;
    const nextFreq =
      label === 'التردد المطلوب' && value
        ? Number(value.replace(/[^\d.]/g, '')) || devSnapshot.pumpReadings.targetFrequencyHz
        : label === 'تشغيل'
          ? devSnapshot.pumpReadings.targetFrequencyHz ?? 45
          : label === 'إيقاف'
            ? 0
            : devSnapshot.pumpReadings.currentFrequencyHz;

    const updatedDevice: DeviceRecord = {
      ...devSnapshot,
      runState: nextRunState,
      pumpReadings: {
        ...devSnapshot.pumpReadings,
        currentFrequencyHz:
          label === 'تشغيل' || label === 'إيقاف' || label === 'إعادة تشغيل بعد العطل'
            ? nextFreq
            : devSnapshot.pumpReadings.currentFrequencyHz,
        targetFrequencyHz:
          label === 'التردد المطلوب' && nextFreq
            ? nextFreq
            : devSnapshot.pumpReadings.targetFrequencyHz,
        faultCode: label === 'إعادة تشغيل بعد العطل' ? '' : devSnapshot.pumpReadings.faultCode,
      },
    };

    const logEntry = {
      id: uid('cmd'),
      deviceId,
      projectId: devSnapshot.projectId,
      timestamp: new Date().toISOString(),
      typeLabel: 'أمر تشغيل',
      brandModel:
        state.brandProfiles.find((b) => b.id === devSnapshot.brandProfileId)?.brand ?? 'معاينة',
      faultCode: value ? `${label}: ${value}` : label,
      readingsSnapshot:
        'أمر مؤكد (وضع المعاينة المحلية — التشغيل الحقيقي يتطلب كشف إكسل معتمد وتركيب كرت الاتصال).',
    };

    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === deviceId ? updatedDevice : d)),
      faultLogs: [logEntry, ...prev.faultLogs],
    }));

    if (cloudUser) {
      void pushDeviceToFirestore(updatedDevice).catch(() => undefined);
      void pushFaultLogToFirestore(logEntry).catch(() => undefined);
    }

    // Attempt real MQTT command dispatch when gateway_id, slave_id, and verified Excel sheet exist
    const numericVal =
      label === 'التردد المطلوب' && value
        ? Number(value.replace(/[^\d.]/g, ''))
        : label === 'تشغيل'
          ? 1
          : label === 'إيقاف'
            ? 0
            : label === 'إعادة تشغيل بعد العطل'
              ? 1
              : NaN;

    if (Number.isFinite(numericVal) && devSnapshot.gatewayId && devSnapshot.slaveId) {
      void sendIiotWriteCommand({
        deviceId,
        parameterName: label,
        value: numericVal,
      }).then((res) => {
        if (res.ok) {
          setLastCmdFeedback(
            `تم إرسال الأمر (${label}) إلى الوسيط MQTT — بانتظار تأكيد ACK من البوابة ${devSnapshot.gatewayId}.`,
          );
        } else if (res.error) {
          setLastCmdFeedback(res.error);
        }
      });
    } else if (!devSnapshot.slaveId) {
      setLastCmdFeedback(
        'لم يُرسل الأمر عبر MQTT لأن الجهاز لا يملك عنوان Modbus Slave ID (1..32).',
      );
    }
  };

  const handlePushGatewayConfig = (gatewayId?: string) => {
    void pushGatewayConfig(gatewayId).then((res) => {
      if (res.ok) {
        setLastCmdFeedback(
          gatewayId
            ? `تم نشر/تجهيز رسالة config للبوابة (${gatewayId}).`
            : 'تم تحديث إعدادات config لجميع البوابات.',
        );
      } else if (res.error) {
        setLastCmdFeedback(res.error);
      }
    });
  };

  // Notification read handlers
  const markNotifRead = (audience: UserRole, id: string) => {
    setState((prev) => {
      const key = audience === 'sultan' ? 'sultanReadNotifIds' : 'engineerReadNotifIds';
      if (prev[key].includes(id)) return prev;
      return { ...prev, [key]: [...prev[key], id] };
    });
  };

  const markAllNotifsRead = (audience: UserRole, notifs: AppNotification[]) => {
    setState((prev) => {
      const key = audience === 'sultan' ? 'sultanReadNotifIds' : 'engineerReadNotifIds';
      const merged = Array.from(new Set([...prev[key], ...notifs.map((n) => n.id)]));
      return { ...prev, [key]: merged };
    });
  };

  const handleOpenCustomerProfile = (custId: string, invoiceId?: string) => {
    setSelectedCustomerId(custId);
    setFocusInvoiceId(invoiceId);
    setRoute('customer_profile');
  };

  const handleSelectSultanNotification = (n: AppNotification) => {
    if (n.targetRoute === 'customer_profile' && n.targetId) {
      handleOpenCustomerProfile(n.targetId, n.secondaryId);
      return;
    }
    setRoute(n.targetRoute);
  };

  const handleSelectEngineerNotification = (n: AppNotification) => {
    if (n.targetRoute === 'engineer_device_detail' && n.targetId) {
      setEngineerInitialDeviceId(n.targetId);
      setRoute('engineer_device_detail');
      return;
    }
    if (n.targetRoute === 'engineer_excel') {
      setRoute('engineer_excel');
      return;
    }
    setRoute('engineer_home');
  };

  // =========================================================================
  // LOGIN VIEW
  // =========================================================================
  if (!role) {
    return (
      <LoginScreen
        sultanAccessCode={state.sultanAccessCode ?? ''}
        engineerCodes={state.engineerCodes}
        onSetFirstSultanCode={handleSetFirstSultanCode}
        onLoginSultan={handleLoginSultan}
        onLoginEngineer={handleLoginEngineer}
      />
    );
  }

  // =========================================================================
  // ENGINEER ROLE — STRICTLY ISOLATED NIGHTTIME LIQUID GLASS SCREENS ONLY!
  // =========================================================================
  if (role === 'engineer') {
    if (route === 'engineer_notifications') {
      return (
        <NotificationsPage
          audience="engineer"
          notifications={engineerNotifications}
          readIds={state.engineerReadNotifIds}
          onBack={() => setRoute('engineer_home')}
          onMarkRead={(id) => markNotifRead('engineer', id)}
          onMarkAllRead={() => markAllNotifsRead('engineer', engineerNotifications)}
          onSelectNotification={handleSelectEngineerNotification}
        />
      );
    }

    if (route === 'engineer_home') {
      return (
        <EngineerOneScreenHome
          state={state}
          unreadNotificationsCount={engineerUnreadCount}
          onNavigate={(next) => {
            setEngineerInitialDeviceId(undefined);
            setEngineerInitialProjectId(undefined);
            setEngineerBackRoute('engineer_home');
            setRoute(next);
          }}
          onOpenDevice={(devId) => {
            setEngineerInitialDeviceId(devId);
            setEngineerBackRoute('engineer_home');
            setRoute('engineer_device_detail');
          }}
          onLogout={handleLogout}
        />
      );
    }

    if (
      route === 'engineer_pumps' ||
      route === 'engineer_homes' ||
      route === 'engineer_projects' ||
      route === 'engineer_faults' ||
      route === 'engineer_settings'
    ) {
      const mode =
        route === 'engineer_pumps'
          ? 'pumps'
          : route === 'engineer_homes'
            ? 'homes'
            : route === 'engineer_projects'
              ? 'projects'
              : route === 'engineer_faults'
                ? 'faults'
                : 'settings';
      return (
        <EngineerSubPages
          mode={mode}
          state={state}
          cloudConnected={Boolean(cloudUser)}
          cloudEmail={cloudUser?.email ?? undefined}
          cloudStatus={cloudSyncStatus}
          cloudBusy={cloudBusy}
          iiotBroker={iiotBroker}
          onConnectCloud={handleConnectCloudSync}
          onDisconnectCloud={handleDisconnectCloudSync}
          onUploadCloudSeed={handleUploadCurrentTechnicalData}
          onBack={() => setRoute('engineer_home')}
          onOpenDevice={(devId) => {
            setEngineerInitialDeviceId(devId);
            setEngineerBackRoute(route);
            setRoute('engineer_device_detail');
          }}
          onOpenProject={(projId) => {
            setEngineerInitialProjectId(projId);
            setEngineerBackRoute(route);
            setRoute('engineer_project_detail');
          }}
          onNavigate={(next) => {
            setEngineerBackRoute(route);
            setRoute(next);
          }}
        />
      );
    }

    const engInitialView =
      route === 'engineer_device_detail'
        ? 'device_detail'
        : route === 'engineer_project_detail'
          ? 'project_detail'
          : route === 'engineer_add_project'
            ? 'add_project'
            : route === 'engineer_excel'
              ? 'excel_upload'
              : route === 'engineer_brands'
                ? 'types_brands'
                : 'dashboard';

    return (
      <EngineerNightDashboard
        role="engineer"
        state={state}
        initialView={engInitialView}
        initialProjectId={engineerInitialProjectId}
        initialDeviceId={engineerInitialDeviceId}
        unreadNotificationsCount={engineerUnreadCount}
        iiotBroker={iiotBroker}
        lastCmdFeedback={lastCmdFeedback}
        onPushGatewayConfig={handlePushGatewayConfig}
        onOpenNotifications={() => setRoute('engineer_notifications')}
        onBackToEngineerHome={() => setRoute(engineerBackRoute)}
        onLogout={handleLogout}
        onSaveProject={upsertProject}
        onSaveDevice={upsertDevice}
        onAddType={addInverterType}
        onSaveBrand={upsertBrandProfile}
        onSaveSheetVersion={saveSheetVersion}
        onRestoreVersion={restoreSheetVersion}
        onExecuteCommand={recordCommand}
      />
    );
  }

  // =========================================================================
  // SULTAN ROLE — ONE-SCREEN HOME + DETAIL PAGES (NO BOTTOM NAVIGATION!)
  // =========================================================================
  const activeCustomer =
    (selectedCustomerId
      ? state.customers.find((c) => c.id === selectedCustomerId)
      : null) ?? state.customers[0];

  return (
    <>
      {route === 'home' && (
        <SultanOneScreenHome
          state={state}
          unreadNotificationsCount={sultanUnreadCount}
          onNavigate={(next) => {
            setFocusInvoiceId(undefined);
            setRoute(next);
          }}
          onOpenCustomerProfile={(custId) => handleOpenCustomerProfile(custId)}
          onOpenCodeModal={() => setCodeModalOpen(true)}
          onOpenSultanCodeModal={() => {
            setOldSultanCode('');
            setNewSultanCode('');
            setConfirmNewSultanCode('');
            setSultanCodeError('');
            setSultanCodeSuccess('');
            setSultanCodeModalOpen(true);
          }}
          onOpenManualInvoiceModal={() => {
            setManualInvoiceCustomerId(undefined);
            setManualInvoiceOpen(true);
          }}
          onOpenDeliverables={() => setDeliverablesOpen(true)}
          onLogout={handleLogout}
        />
      )}

      {route === 'monitoring' && (
        <SultanMonitoringPage
          state={state}
          cloudConnected={Boolean(cloudUser)}
          cloudEmail={cloudUser?.email ?? undefined}
          cloudStatus={cloudSyncStatus}
          cloudBusy={cloudBusy}
          onConnectCloud={handleConnectCloudSync}
          onDisconnectCloud={handleDisconnectCloudSync}
          onUploadCloudSeed={handleUploadCurrentTechnicalData}
          onBack={() => setRoute('home')}
          onOpenCodeModal={() => setCodeModalOpen(true)}
        />
      )}

      {route === 'sultan_notifications' && (
        <NotificationsPage
          audience="sultan"
          notifications={sultanNotifications}
          readIds={state.sultanReadNotifIds}
          onBack={() => setRoute('home')}
          onMarkRead={(id) => markNotifRead('sultan', id)}
          onMarkAllRead={() => markAllNotifsRead('sultan', sultanNotifications)}
          onSelectNotification={handleSelectSultanNotification}
        />
      )}

      {route === 'customers' && (
        <CustomersScreen
          customers={state.customers}
          invoices={state.invoices}
          onBack={() => setRoute('home')}
          onSaveCustomer={upsertCustomer}
          onOpenCustomerProfile={(custId) => handleOpenCustomerProfile(custId)}
        />
      )}

      {route === 'customer_profile' && activeCustomer && (
        <CustomerProfilePage
          customer={activeCustomer}
          invoices={state.invoices}
          receiptVouchers={state.receiptVouchers}
          installments={state.installments}
          items={state.items}
          initialFocusInvoiceId={focusInvoiceId}
          onBack={() => setRoute('customers')}
          onOpenManualInvoice={(custId) => {
            setManualInvoiceCustomerId(custId);
            setManualInvoiceOpen(true);
          }}
          onOpenLedgerStatement={(custId) => {
            setLedgerInitialCustomerId(custId);
            setRoute('ledger');
          }}
          onUpdateInvoiceWithItems={updateInvoiceWithItems}
          onApproveInvoice={approveInvoice}
          onRecordPayment={recordInvoicePayment}
          onScheduleInstallment={scheduleInstallmentForInvoice}
          onMarkInstallmentPaid={markInstallmentPaid}
          onAddAdjustmentOrReturn={addInvoiceAdjustmentOrReturn}
          onUpdateGuarantee={updateInvoiceGuarantee}
          onCancelInvoice={cancelInvoice}
        />
      )}

      {route === 'items' && (
        <ItemsScreen
          items={state.items}
          onBack={() => setRoute('home')}
          onSaveItem={upsertItem}
          onBulkImportItems={bulkImportItems}
          onDeleteItem={deleteItem}
        />
      )}

      {route === 'ledger' && (
        <LedgerScreen
          customers={state.customers}
          items={state.items}
          invoices={state.invoices}
          receiptVouchers={state.receiptVouchers}
          ledgerEntries={state.ledgerEntries}
          statementLogs={state.statementLogs}
          lastBackupAt={lastBackupAt}
          initialCustomerId={ledgerInitialCustomerId}
          onBack={() => setRoute('home')}
          onAddEntry={addLedgerEntry}
          onAddReceiptVoucher={addReceiptVoucher}
          onDeleteEntry={deleteLedgerEntry}
          onLogStatementSent={logStatementSent}
          onExportBackup={handleExportCommercialBackup}
          onImportBackupFile={handleImportCommercialBackupFile}
        />
      )}

      {route === 'installments' && (
        <InstallmentsScreen
          customers={state.customers}
          invoices={state.invoices}
          installments={state.installments}
          onBack={() => setRoute('home')}
          onSaveInstallment={upsertInstallment}
          onMarkPaid={markInstallmentPaid}
          onOpenCustomerProfile={(custId) => handleOpenCustomerProfile(custId)}
        />
      )}

      {route === 'debts' && (
        <DebtsScreen
          state={state}
          onBack={() => setRoute('home')}
          onOpenCustomerProfile={(custId, invId) =>
            handleOpenCustomerProfile(custId, invId)
          }
        />
      )}

      {/* Sultan-ONLY Generate Engineer Code Modal */}
      {codeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[3px]"
          onClick={() => setCodeModalOpen(false)}
        >
          <div
            className="page-expand-in max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setCodeModalOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <EngineerCodesScreen
              codes={state.engineerCodes}
              onSaveCode={upsertEngineerCode}
              onDeleteCode={deleteEngineerCode}
            />
          </div>
        </div>
      )}

      {/* Manual Invoice / Instant Invoice Upload Modal */}
      <ManualInvoiceModal
        open={manualInvoiceOpen}
        customers={state.customers}
        items={state.items}
        existingInvoiceNumbers={state.invoices.map((i) => i.invoiceNumber)}
        initialCustomerId={manualInvoiceCustomerId}
        onClose={() => setManualInvoiceOpen(false)}
        onSaveCustomerInline={upsertCustomer}
        onSaveInvoice={saveNewInvoice}
      />

      {/* Sultan-ONLY Change Private Sultan Passcode Modal */}
      {sultanCodeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[3px]"
          onClick={() => setSultanCodeModalOpen(false)}
        >
          <form
            onSubmit={handleChangeSultanCode}
            onClick={(e) => e.stopPropagation()}
            className="page-expand-in w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#B47800]" />
                <h3 className="text-base font-extrabold text-[#071633]">
                  تغيير كود سلطان الخاص
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSultanCodeModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="password"
              value={oldSultanCode}
              onChange={(e) => setOldSultanCode(e.target.value)}
              dir="ltr"
              placeholder="الكود الحالي"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm font-bold outline-none focus:border-[#0D47A1]"
            />
            <input
              type="password"
              value={newSultanCode}
              onChange={(e) => setNewSultanCode(e.target.value)}
              dir="ltr"
              placeholder="الكود الجديد"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm font-bold outline-none focus:border-[#0D47A1]"
            />
            <input
              type="password"
              value={confirmNewSultanCode}
              onChange={(e) => setConfirmNewSultanCode(e.target.value)}
              dir="ltr"
              placeholder="تأكيد الكود الجديد"
              className="min-h-[44px] w-full rounded-xl border border-[#BFDBFE] px-3 font-mono text-sm font-bold outline-none focus:border-[#0D47A1]"
            />
            {sultanCodeError && (
              <p className="text-xs font-extrabold text-[#B91C1C]">{sultanCodeError}</p>
            )}
            {sultanCodeSuccess && (
              <p className="text-xs font-extrabold text-[#15803D]">{sultanCodeSuccess}</p>
            )}
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-2xl bg-[#0D47A1] text-sm font-extrabold text-white"
            >
              حفظ الكود الجديد
            </button>
          </form>
        </div>
      )}

      <DeliverablesModal
        open={deliverablesOpen}
        onClose={() => setDeliverablesOpen(false)}
      />
    </>
  );
}
