import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Play,
  RotateCcw,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  SEPARATE_CARD_ALERT,
  UNIFIED_PUMP_TARGET_FREQUENCIES,
  WEG_FIXED_ALERT,
} from '../../constants';
import { BrandProfile, DeviceRecord, InverterType } from '../../types';
import { ConfirmCommandModal } from '../ConfirmCommandModal';

interface DeviceLivePanelProps {
  device: DeviceRecord;
  inverterType: InverterType;
  brandProfile: BrandProfile | undefined;
  onBack: () => void;
  onExecuteCommand: (commandLabel: string, value?: string) => void;
  onSaveInitialMotorCurrent: (amps: number) => void;
}

function ReadingCell({
  label,
  value,
  unit,
  tone = 'blue',
}: {
  label: string;
  value: string | number | null | undefined;
  unit?: string;
  tone?: 'blue' | 'gold' | 'green' | 'red';
}) {
  const valueClass =
    tone === 'green'
      ? 'text-[#15803D]'
      : tone === 'red'
        ? 'text-[#B91C1C]'
        : tone === 'gold'
          ? 'text-[#B47800]'
          : 'text-[#0D47A1]';
  return (
    <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-4">
      <div className="text-xs font-bold text-slate-600">{label}</div>
      <div className={`mt-1.5 font-mono text-2xl font-extrabold tabular-nums ${valueClass}`}>
        {value === null || value === undefined || value === '' ? '—' : `${value}${unit ? ` ${unit}` : ''}`}
      </div>
    </div>
  );
}

export function DeviceLivePanel({
  device,
  inverterType,
  brandProfile,
  onBack,
  onExecuteCommand,
  onSaveInitialMotorCurrent,
}: DeviceLivePanelProps) {
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    tone: 'blue' | 'red' | 'green';
    action: () => void;
  }>({ open: false, title: '', description: '', tone: 'blue', action: () => {} });

  const [selectedFreq, setSelectedFreq] = useState<string>(
    device.pumpReadings.targetFrequencyHz ? String(device.pumpReadings.targetFrequencyHz) : '50',
  );
  const [motorAmpsInput, setMotorAmpsInput] = useState('');

  const hasVerifiedSheet = Boolean(brandProfile?.activeVersion);
  const cardMissing =
    device.commCard.status === 'separate' && !device.commCard.installed;
  const controlBlocked = !hasVerifiedSheet || cardMissing;

  const activeSheet = brandProfile?.versions.find(
    (v) => v.version === brandProfile.activeVersion,
  );

  // Pull ONLY allowed_values from Engineer's uploaded sheet (no free-text number entry!)
  const findAllowedList = (keyword: string): string[] => {
    if (!activeSheet) return [];
    const row = activeSheet.rows.find(
      (r) =>
        r.parameter_name.includes(keyword) &&
        r.writable.trim() === 'نعم' &&
        r.verified_on_real_device.trim() === 'نعم' &&
        r.allowed_values.trim() !== '',
    );
    if (!row) return [];
    return row.allowed_values
      .split(/[,،;|]/)
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const pressureAllowed = findAllowedList('ضغط');
  const accelAllowed = findAllowedList('تسارع');
  const decelAllowed = findAllowedList('تباطؤ');

  const askConfirm = (
    title: string,
    description: string,
    tone: 'blue' | 'red' | 'green',
    action: () => void,
  ) => {
    setConfirmState({ open: true, title, description, tone, action });
  };

  const runStateLabel =
    device.runState === 'running'
      ? 'شغال'
      : device.runState === 'fault'
        ? 'عطل'
        : device.runState === 'offline'
          ? 'غير متصل'
          : 'واقف';

  const runStateTone =
    device.runState === 'running'
      ? 'green'
      : device.runState === 'fault'
        ? 'red'
        : 'blue';

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-white px-4 text-sm font-bold text-[#0D47A1] hover:bg-[#E8F1FB]"
      >
        <ArrowRight className="h-4 w-4" />
        <span>العودة إلى ملف المشروع</span>
      </button>

      {/* Device Header */}
      <div className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-[#0D47A1]">
              {device.siteName}
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              {inverterType.label} · {brandProfile ? `${brandProfile.brand} (${brandProfile.model})` : '—'} ·{' '}
              {device.capacityLabel || 'بدون قدرة محددة'}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-600">
              بوابة الاتصال: {device.gatewayId || 'غير محددة'} · Slave ID: {device.slaveId ?? '—'} · آخر قراءة:{' '}
              {device.lastReadingAt ?? 'لا توجد قراءات بعد'}
            </p>
          </div>
          <div className="text-left">
            <div
              className={`text-base font-extrabold ${
                runStateTone === 'green'
                  ? 'text-[#15803D]'
                  : runStateTone === 'red'
                    ? 'text-[#B91C1C]'
                    : 'text-[#0D47A1]'
              }`}
            >
              الحالة: {runStateLabel}
            </div>
            {device.gatewayOnline ? (
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#15803D]">
                <Wifi className="h-3.5 w-3.5" />
                <span>البوابة Online (MQTT LWT)</span>
              </div>
            ) : (
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <WifiOff className="h-3.5 w-3.5" />
                <span>البوابة Offline — يبقى الجهاز شغالاً محلياً</span>
              </div>
            )}
          </div>
        </div>

        {device.lastAck && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs font-bold ${
              device.lastAck.ok
                ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {device.lastAck.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{device.lastAck.message}</span>
          </div>
        )}

        {/* Mandatory Warnings */}
        {brandProfile?.isWegProfile && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm font-bold text-[#B91C1C]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{WEG_FIXED_ALERT}</span>
          </div>
        )}

        {cardMissing && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm font-bold text-[#B91C1C]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{SEPARATE_CARD_ALERT}</span>
          </div>
        )}

        {!hasVerifiedSheet && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF9E7] p-3 text-sm font-bold text-[#B47800]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              المراقبة والتحكم معطّلان لأن هذه الماركة لم يُرفع لها كشف إكسل باراميترز متحقق منه على جهاز حقيقي بعد.
            </span>
          </div>
        )}
      </div>

      {/* Tailored Readings Grid per Inverter / Device Type */}
      <div className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
        <h3 className="text-base font-extrabold text-[#0D47A1]">
          القراءات الحية ({inverterType.shortLabel})
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {inverterType.readingProfile === 'pump' && (
            <>
              <ReadingCell label="التردد الحالي" value={device.pumpReadings.currentFrequencyHz} unit="Hz" />
              <ReadingCell label="التيار" value={device.pumpReadings.currentAmp} unit="A" />
              <ReadingCell label="الجهد" value={device.pumpReadings.voltageV} unit="V" />
              <ReadingCell label="الضغط" value={device.pumpReadings.pressureBar} unit="bar" />
              <ReadingCell label="حالة التشغيل" value={runStateLabel} tone={runStateTone} />
              <ReadingCell
                label="كود العطل"
                value={device.pumpReadings.faultCode || 'لا يوجد'}
                tone={device.pumpReadings.faultCode ? 'red' : 'green'}
              />
            </>
          )}

          {inverterType.readingProfile === 'hybrid_offgrid' && (
            <>
              <ReadingCell label="نسبة شحن البطارية" value={device.hybridReadings.batterySocPercent} unit="%" tone="gold" />
              <ReadingCell label="جهد البطارية" value={device.hybridReadings.batteryVoltageV} unit="V" />
              <ReadingCell label="توليد الألواح" value={device.hybridReadings.pvGenerationW} unit="W" tone="green" />
              <ReadingCell label="استهلاك البيت" value={device.hybridReadings.houseLoadW} unit="W" />
              <ReadingCell label="حالة الشبكة أو المولد" value={device.hybridReadings.gridOrGenStatus} />
              <ReadingCell label="حالة التشغيل" value={runStateLabel} tone={runStateTone} />
              <ReadingCell
                label="كود العطل"
                value={device.hybridReadings.faultCode || 'لا يوجد'}
                tone={device.hybridReadings.faultCode ? 'red' : 'green'}
              />
            </>
          )}

          {inverterType.readingProfile === 'ongrid' && (
            <>
              <ReadingCell label="توليد الألواح" value={device.onGridReadings.pvGenerationW} unit="W" tone="green" />
              <ReadingCell label="جهد الشبكة" value={device.onGridReadings.gridVoltageV} unit="V" />
              <ReadingCell label="التيار المصدر" value={device.onGridReadings.exportCurrentA} unit="A" />
              <ReadingCell label="حالة التشغيل" value={runStateLabel} tone={runStateTone} />
              <ReadingCell
                label="كود العطل"
                value={device.onGridReadings.faultCode || 'لا يوجد'}
                tone={device.onGridReadings.faultCode ? 'red' : 'green'}
              />
            </>
          )}

          {inverterType.readingProfile === 'basic_inverter' && (
            <>
              <ReadingCell label="جهد البطارية" value={device.basicReadings.batteryVoltageV} unit="V" />
              <ReadingCell label="نسبة الشحن (إن وجدت)" value={device.basicReadings.batterySocPercent} unit="%" tone="gold" />
              <ReadingCell label="استهلاك البيت" value={device.basicReadings.houseLoadW} unit="W" />
              <ReadingCell
                label="كود العطل"
                value={device.basicReadings.faultCode || 'لا يوجد'}
                tone={device.basicReadings.faultCode ? 'red' : 'green'}
              />
            </>
          )}

          {inverterType.readingProfile === 'mppt' && (
            <>
              <ReadingCell label="جهد الألواح" value={device.mpptReadings.pvVoltageV} unit="V" />
              <ReadingCell label="تيار الشحن" value={device.mpptReadings.chargeCurrentA} unit="A" tone="green" />
              <ReadingCell label="جهد البطارية" value={device.mpptReadings.batteryVoltageV} unit="V" />
              <ReadingCell label="حالة الشحن" value={device.mpptReadings.chargeStage} />
              <ReadingCell
                label="كود العطل"
                value={device.mpptReadings.faultCode || 'لا يوجد'}
                tone={device.mpptReadings.faultCode ? 'red' : 'green'}
              />
            </>
          )}

          {(inverterType.readingProfile === 'lithium' ||
            inverterType.readingProfile === 'battery_other') && (
            <>
              <ReadingCell label="نسبة الشحن" value={device.lithiumReadings.socPercent} unit="%" tone="gold" />
              <ReadingCell label="الجهد" value={device.lithiumReadings.voltageV} unit="V" />
              <ReadingCell label="التيار" value={device.lithiumReadings.currentA} unit="A" />
              <ReadingCell label="الحرارة (إن وجدت)" value={device.lithiumReadings.temperatureC} unit="°C" />
              <ReadingCell
                label="كود العطل"
                value={device.lithiumReadings.faultCode || 'لا يوجد'}
                tone={device.lithiumReadings.faultCode ? 'red' : 'green'}
              />
            </>
          )}
        </div>

        {device.liveParams && Object.keys(device.liveParams).length > 0 && (
          <div className="mt-4 border-t border-[#E8F1FB] pt-4">
            <h4 className="mb-2 text-xs font-extrabold text-[#0D47A1]">
              قراءات ديناميكية من كشف الإكسل المرفوع (MQTT)
            </h4>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Object.entries(device.liveParams).map(([name, info]) => (
                <ReadingCell
                  key={name}
                  label={name}
                  value={info.value}
                  unit={info.unit}
                  tone="blue"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Pump VFD Remote Controls & Limited Parameters ONLY */}
      {inverterType.readingProfile === 'pump' && (
        <div className="space-y-5 rounded-2xl border border-[#BFDBFE] bg-white p-5">
          <div>
            <h3 className="text-base font-extrabold text-[#0D47A1]">
              أوامر التحكم عن بعد (تطلب تأكيداً قبل التنفيذ)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              لا يوجد زر استعادة ضبط المصنع. أي أمر كتابة يُنفّذ فقط بعد رفع كشف إكسل معتمد وتركيب كرت الاتصال.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              disabled={controlBlocked}
              onClick={() =>
                askConfirm(
                  'تشغيل المضخة / الغطاس',
                  `سيتم إرسال أمر التشغيل إلى الموقع (${device.siteName}) عبر البوابة.`,
                  'green',
                  () => onExecuteCommand('تشغيل'),
                )
              }
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 text-sm font-bold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              <span>تشغيل</span>
            </button>

            <button
              type="button"
              disabled={controlBlocked}
              onClick={() =>
                askConfirm(
                  'إيقاف المضخة / الغطاس',
                  `سيتم إرسال أمر الإيقاف إلى الموقع (${device.siteName}).`,
                  'red',
                  () => onExecuteCommand('إيقاف'),
                )
              }
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 text-sm font-bold text-white hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Square className="h-4 w-4" />
              <span>إيقاف</span>
            </button>

            <button
              type="button"
              disabled={controlBlocked}
              onClick={() =>
                askConfirm(
                  'إعادة تشغيل بعد العطل',
                  `سيتم إرسال أمر مسح العطل وإعادة التشغيل إلى (${device.siteName}).`,
                  'blue',
                  () => onExecuteCommand('إعادة تشغيل بعد العطل'),
                )
              }
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0D47A1] px-5 text-sm font-bold text-white hover:bg-[#1565C0] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              <span>إعادة تشغيل بعد العطل</span>
            </button>
          </div>

          {/* Predefined Allowed Values Only — NO free text number input */}
          <div className="border-t border-[#E8F1FB] pt-4">
            <h4 className="text-sm font-extrabold text-[#0D47A1]">
              تعديل الباراميترات المحدودة (قيم مسموحة مسبقاً فقط)
            </h4>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0D47A1]">
                    التردد المطلوب
                  </label>
                  <span className="font-mono text-xs font-extrabold text-[#0D47A1]" dir="ltr">
                    {selectedFreq} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={50}
                  step={0.5}
                  disabled={controlBlocked}
                  value={Number(selectedFreq) || 45}
                  onChange={(e) => setSelectedFreq(e.target.value)}
                  className="mt-2 h-2 w-full cursor-pointer accent-[#0D47A1] disabled:opacity-40"
                />
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {UNIFIED_PUMP_TARGET_FREQUENCIES.map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      disabled={controlBlocked}
                      onClick={() => setSelectedFreq(freq)}
                      className={`min-h-[38px] rounded-lg border font-mono text-sm font-bold ${
                        selectedFreq === freq
                          ? 'border-[#0D47A1] bg-[#0D47A1] text-white'
                          : 'border-[#BFDBFE] bg-white text-[#0D47A1]'
                      } disabled:opacity-40`}
                    >
                      {freq} Hz
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={controlBlocked}
                  onClick={() =>
                    askConfirm(
                      'تعديل التردد المطلوب',
                      `سيتم ضبط التردد المطلوب على ${selectedFreq} Hz من كشف الماركة المعتمد.`,
                      'blue',
                      () => onExecuteCommand('ضبط التردد المطلوب', `${selectedFreq} Hz`),
                    )
                  }
                  className="mt-3 min-h-[40px] w-full rounded-lg bg-[#0D47A1] text-xs font-bold text-white disabled:opacity-40"
                >
                  تطبيق التردد ({selectedFreq} Hz)
                </button>
              </div>

              <div className="space-y-3 rounded-xl border border-[#BFDBFE] bg-[#F8FBFF] p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0D47A1]">ضغط التشغيل المطلوب</span>
                  <span className="text-slate-600">
                    {pressureAllowed.length > 0
                      ? pressureAllowed.join(' / ')
                      : 'بانتظار قائمة كشف الإكسل'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0D47A1]">زمن التسارع</span>
                  <span className="text-slate-600">
                    {accelAllowed.length > 0
                      ? accelAllowed.join(' / ')
                      : 'بانتظار قائمة كشف الإكسل'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0D47A1]">زمن التباطؤ</span>
                  <span className="text-slate-600">
                    {decelAllowed.length > 0
                      ? decelAllowed.join(' / ')
                      : 'بانتظار قائمة كشف الإكسل'}
                  </span>
                </div>

                {/* Locked Motor Protection Current — set ONCE only */}
                <div className="border-t border-[#BFDBFE] pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#B91C1C]">
                    <Lock className="h-3.5 w-3.5" />
                    <span>تيار حماية المحرك (يُضبط مرة واحدة فقط ومقفول في الشاشة اليومية)</span>
                  </div>
                  {device.pumpReadings.motorProtectionCurrentA !== null ? (
                    <div className="mt-1 font-mono text-sm font-extrabold text-slate-900">
                      مضبوط ومقفول: {device.pumpReadings.motorProtectionCurrentA} A
                    </div>
                  ) : (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={motorAmpsInput}
                        onChange={(e) => setMotorAmpsInput(e.target.value)}
                        dir="ltr"
                        placeholder="A"
                        className="min-h-[38px] w-28 rounded-lg border border-[#BFDBFE] bg-white px-2 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = Number(motorAmpsInput);
                          if (!v || v <= 0) return;
                          askConfirm(
                            'قفل تيار حماية المحرك',
                            `سيتم حفظ تيار المحرك (${v} A) مرة واحدة وقفله عن التعديل من الشاشة اليومية.`,
                            'red',
                            () => onSaveInitialMotorCurrent(v),
                          );
                        }}
                        className="min-h-[38px] rounded-lg bg-[#B47800] px-3 text-xs font-bold text-white"
                      >
                        ضبط وقفل لمرة واحدة
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmCommandModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        tone={confirmState.tone}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
        onConfirm={() => {
          confirmState.action();
          setConfirmState((s) => ({ ...s, open: false }));
        }}
      />
    </div>
  );
}
