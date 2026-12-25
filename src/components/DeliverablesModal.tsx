import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderArchive, X } from 'lucide-react';
import {
  DeliverableFile,
  downloadFlutterProjectZip,
  downloadSingleDeliverable,
  FLUTTER_DELIVERABLE_FILES,
} from '../deliverables/flutterPackage';

interface DeliverablesModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<DeliverableFile['category'], string> = {
  docs: 'الدليل README',
  flutter: 'مشروع Flutter',
  firebase: 'Firebase والقواعد',
  template: 'قالب الإكسل',
  gateway: 'مثال البوابة',
};

export function DeliverablesModal({ open, onClose }: DeliverablesModalProps) {
  const [selectedPath, setSelectedPath] = useState(
    FLUTTER_DELIVERABLE_FILES[0].path,
  );
  const [categoryFilter, setCategoryFilter] = useState<
    DeliverableFile['category'] | 'all'
  >('all');
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  if (!open) return null;

  const filtered = FLUTTER_DELIVERABLE_FILES.filter(
    (f) => categoryFilter === 'all' || f.category === categoryFilter,
  );
  const activeFile =
    FLUTTER_DELIVERABLE_FILES.find((f) => f.path === selectedPath) ??
    FLUTTER_DELIVERABLE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      await downloadFlutterProjectZip();
    } finally {
      setZipping(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#BFDBFE] bg-white shadow-2xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D47A1] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <FolderArchive className="h-5 w-5 text-[#FACC15]" />
            <div>
              <h2 className="text-lg font-extrabold">
                حزمة تسليم مشروع Flutter + Firebase + القالب + README
              </h2>
              <p className="text-xs text-blue-100">
                بدون أي أرقام Modbus مخترعة وبدون أي روابط مصانع ({FLUTTER_DELIVERABLE_FILES.length} ملفاً جاهزاً)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={zipping}
              onClick={handleDownloadZip}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#EAB308] px-4 text-xs font-extrabold text-[#0D47A1] hover:bg-[#FACC15] disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>{zipping ? 'جاري التجهيز...' : 'تنزيل المشروع كاملاً (ZIP)'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
              aria-label="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#BFDBFE] bg-[#F8FBFF] px-5 py-3">
          {(['all', 'docs', 'flutter', 'firebase', 'template', 'gateway'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#0D47A1] text-white'
                    : 'border border-[#BFDBFE] bg-white text-[#0D47A1] hover:bg-[#E8F1FB]'
                }`}
              >
                {cat === 'all' ? 'الكل' : CATEGORY_LABELS[cat]}
              </button>
            ),
          )}
        </div>

        {/* Split viewer */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* File list */}
          <div className="max-h-56 overflow-y-auto border-b border-[#BFDBFE] bg-white p-3 lg:col-span-4 lg:max-h-none lg:border-b-0 lg:border-l">
            <div className="space-y-1">
              {filtered.map((file) => {
                const active = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full items-start gap-2 rounded-xl p-2.5 text-right text-xs transition-colors ${
                      active
                        ? 'bg-[#E8F1FB] font-bold text-[#0D47A1]'
                        : 'text-slate-700 hover:bg-[#F8FBFF]'
                    }`}
                  >
                    <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D47A1]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold">{file.label}</div>
                      <div className="truncate font-mono text-[10px] text-slate-500" dir="ltr">
                        {file.path}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Code preview */}
          <div className="flex min-h-0 flex-col overflow-hidden lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#F8FBFF] px-4 py-2.5">
              <span className="font-mono text-xs font-bold text-[#0D47A1]" dir="ltr">
                {activeFile.path}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 text-xs font-bold text-[#0D47A1] hover:bg-[#E8F1FB]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ المحتوى</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => downloadSingleDeliverable(activeFile)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0D47A1] px-3 text-xs font-bold text-white hover:bg-[#1565C0]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تنزيل الملف</span>
                </button>
              </div>
            </div>
            <pre
              dir="ltr"
              className="flex-1 overflow-auto bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-100"
            >
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
