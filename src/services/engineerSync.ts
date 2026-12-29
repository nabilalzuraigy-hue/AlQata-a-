import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BrandProfile,
  DeviceFaultLog,
  DeviceRecord,
  EngineerProject,
  InverterType,
} from '../types';

const clip = (val: string | undefined | null, max: number): string =>
  typeof val === 'string' ? val.slice(0, max) : '';

function sanitizeProject(proj: EngineerProject) {
  return {
    id: clip(proj.id, 128),
    name: clip(proj.name, 160),
    location: clip(proj.location, 200),
    technicalPhone: clip(proj.technicalPhone, 40),
    installDate: clip(proj.installDate, 20),
    installNotes: clip(proj.installNotes, 1000),
    createdAt: clip(proj.createdAt, 64),
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeDevice(dev: DeviceRecord) {
  return {
    id: clip(dev.id, 128),
    projectId: clip(dev.projectId, 128),
    siteName: clip(dev.siteName, 160),
    typeId: clip(dev.typeId, 80),
    brandProfileId: clip(dev.brandProfileId, 128),
    capacityLabel: clip(dev.capacityLabel, 80),
    gatewayId: clip(dev.gatewayId, 80),
    ...(typeof dev.slaveId === 'number' && Number.isInteger(dev.slaveId) && dev.slaveId >= 1 && dev.slaveId <= 32
      ? { slaveId: dev.slaveId }
      : {}),
    connected: Boolean(dev.connected),
    runState: dev.runState,
    lastReadingAt: dev.lastReadingAt ? clip(dev.lastReadingAt, 64) : null,
    commCard: {
      status: dev.commCard.status,
      cardName: clip(dev.commCard.cardName, 120),
      installed: Boolean(dev.commCard.installed),
    },
    pumpReadings: dev.pumpReadings,
    hybridReadings: dev.hybridReadings,
    onGridReadings: dev.onGridReadings,
    basicReadings: dev.basicReadings,
    mpptReadings: dev.mpptReadings,
    lithiumReadings: dev.lithiumReadings,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeFaultLog(log: DeviceFaultLog) {
  return {
    id: clip(log.id, 128),
    deviceId: clip(log.deviceId, 128),
    projectId: clip(log.projectId, 128),
    timestamp: clip(log.timestamp, 64),
    typeLabel: clip(log.typeLabel, 120),
    brandModel: clip(log.brandModel, 160),
    faultCode: clip(log.faultCode, 120),
    readingsSnapshot: clip(log.readingsSnapshot, 600),
  };
}

function sanitizeInverterType(t: InverterType) {
  return {
    id: clip(t.id, 128),
    label: clip(t.label, 120),
    shortLabel: clip(t.shortLabel, 60),
    description: clip(t.description, 300),
    readingProfile: t.readingProfile,
    isBuiltIn: Boolean(t.isBuiltIn),
    ...(t.notes !== undefined ? { notes: clip(t.notes, 400) } : {}),
  };
}

function sanitizeBrandProfile(b: BrandProfile) {
  return {
    id: clip(b.id, 128),
    brand: clip(b.brand, 100),
    model: clip(b.model, 120),
    typeId: clip(b.typeId, 80),
    commCard: {
      status: b.commCard.status,
      cardName: clip(b.commCard.cardName, 120),
      installed: Boolean(b.commCard.installed),
    },
    notes: clip(b.notes, 500),
    isBuiltIn: Boolean(b.isBuiltIn),
    ...(typeof b.isWegProfile === 'boolean' ? { isWegProfile: b.isWegProfile } : {}),
    activeVersion: typeof b.activeVersion === 'number' ? b.activeVersion : null,
    versions: Array.isArray(b.versions) ? b.versions.slice(-10) : [],
  };
}

export interface TechnicalSyncCallbacks {
  onProjects: (projects: EngineerProject[]) => void;
  onDevices: (devices: DeviceRecord[]) => void;
  onFaultLogs: (logs: DeviceFaultLog[]) => void;
  onInverterTypes: (types: InverterType[]) => void;
  onBrandProfiles: (brands: BrandProfile[]) => void;
  onError: (message: string) => void;
}

/**
 * Attaches bounded real-time onSnapshot listeners strictly for Engineer/Technical
 * collections. Commercial data is NEVER queried or synced with Firestore.
 */
export function subscribeToTechnicalCollections(
  callbacks: TechnicalSyncCallbacks,
): () => void {
  const unsubs: Array<() => void> = [];

  const handleErr = (err: unknown, path: string) => {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch {
      const msg = err instanceof Error ? err.message : String(err);
      callbacks.onError(
        msg.includes('permission') || msg.includes('PERMISSION_DENIED')
          ? 'هذا الحساب غير مصرح له بمزامنة المشاريع السحابية بعد.'
          : 'تعذر تحديث المزامنة السحابية حالياً.',
      );
    }
  };

  unsubs.push(
    onSnapshot(
      query(collection(db, 'engineer_projects'), limit(100)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs.map((d) => d.data() as EngineerProject);
        callbacks.onProjects(rows);
      },
      (err) => handleErr(err, 'engineer_projects'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'devices'), limit(200)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs.map((d) => d.data() as DeviceRecord);
        callbacks.onDevices(rows);
      },
      (err) => handleErr(err, 'devices'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'fault_logs'), limit(150)),
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as DeviceFaultLog)
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        callbacks.onFaultLogs(rows);
      },
      (err) => handleErr(err, 'fault_logs'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'inverter_types'), limit(50)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs.map((d) => d.data() as InverterType);
        callbacks.onInverterTypes(rows);
      },
      (err) => handleErr(err, 'inverter_types'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'brand_profiles'), limit(100)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs.map((d) => d.data() as BrandProfile);
        callbacks.onBrandProfiles(rows);
      },
      (err) => handleErr(err, 'brand_profiles'),
    ),
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function pushProjectToFirestore(proj: EngineerProject): Promise<void> {
  const path = `engineer_projects/${proj.id}`;
  try {
    await setDoc(doc(db, 'engineer_projects', proj.id), sanitizeProject(proj), {
      merge: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushDeviceToFirestore(dev: DeviceRecord): Promise<void> {
  const path = `devices/${dev.id}`;
  try {
    await setDoc(doc(db, 'devices', dev.id), sanitizeDevice(dev), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushFaultLogToFirestore(log: DeviceFaultLog): Promise<void> {
  const path = `fault_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'fault_logs', log.id), sanitizeFaultLog(log));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function pushInverterTypeToFirestore(t: InverterType): Promise<void> {
  const path = `inverter_types/${t.id}`;
  try {
    await setDoc(doc(db, 'inverter_types', t.id), sanitizeInverterType(t), {
      merge: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushBrandProfileToFirestore(b: BrandProfile): Promise<void> {
  const path = `brand_profiles/${b.id}`;
  try {
    await setDoc(doc(db, 'brand_profiles', b.id), sanitizeBrandProfile(b), {
      merge: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Explicit user-triggered one-time upload of current local Engineer projects/devices/
 * fault logs/types/brands to Firestore. NEVER called automatically on mount!
 */
export async function uploadInitialTechnicalDataToFirestore(params: {
  projects: EngineerProject[];
  devices: DeviceRecord[];
  faultLogs: DeviceFaultLog[];
  inverterTypes: InverterType[];
  brandProfiles: BrandProfile[];
}): Promise<void> {
  const batch = writeBatch(db);
  for (const p of params.projects.slice(0, 50)) {
    batch.set(doc(db, 'engineer_projects', p.id), sanitizeProject(p), { merge: true });
  }
  for (const d of params.devices.slice(0, 100)) {
    batch.set(doc(db, 'devices', d.id), sanitizeDevice(d), { merge: true });
  }
  for (const l of params.faultLogs.slice(0, 50)) {
    batch.set(doc(db, 'fault_logs', l.id), sanitizeFaultLog(l));
  }
  for (const t of params.inverterTypes.slice(0, 30)) {
    batch.set(doc(db, 'inverter_types', t.id), sanitizeInverterType(t), { merge: true });
  }
  for (const b of params.brandProfiles.slice(0, 30)) {
    batch.set(doc(db, 'brand_profiles', b.id), sanitizeBrandProfile(b), { merge: true });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'engineer_projects');
  }
}
