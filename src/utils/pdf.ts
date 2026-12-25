import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/**
 * Shared 1x1 canvas context used to convert modern CSS colors (oklch, oklab, color-mix, lab, lch)
 * into legacy rgb()/rgba() strings that html2canvas v1.4.1 can parse without throwing.
 */
let colorCtx: CanvasRenderingContext2D | null = null;
function getColorContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!colorCtx) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    colorCtx = c.getContext('2d', { willReadFrequently: true });
  }
  return colorCtx;
}

const UNSUPPORTED_COLOR_FN_RE =
  /(?:oklch|oklab|lch|lab|color-mix|color)\([^()]*(?:\([^()]*\)[^()]*)*\)/gi;

function convertSingleColorToRgba(colorValue: string): string {
  const ctx = getColorContext();
  if (!ctx) return 'rgb(15, 23, 42)';
  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000000';
    ctx.fillStyle = colorValue;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    const r = data[0];
    const g = data[1];
    const b = data[2];
    const a = +(data[3] / 255).toFixed(3);
    if (a <= 0) return 'rgba(0, 0, 0, 0)';
    if (a >= 1) return `rgb(${r}, ${g}, ${b})`;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  } catch {
    return 'rgba(0, 0, 0, 0)';
  }
}

function sanitizeColorString(value: string): string {
  if (!value) return value;
  if (!/(?:oklch|oklab|lch|lab|color-mix|color)\(/i.test(value)) {
    return value;
  }
  let current = value;
  let guard = 0;
  while (UNSUPPORTED_COLOR_FN_RE.test(current) && guard < 6) {
    UNSUPPORTED_COLOR_FN_RE.lastIndex = 0;
    const next = current.replace(UNSUPPORTED_COLOR_FN_RE, (match) =>
      convertSingleColorToRgba(match),
    );
    if (next === current) break;
    current = next;
    guard++;
  }
  return /(?:oklch|oklab|lch|lab|color-mix|color)\(/i.test(current)
    ? 'none'
    : current;
}

const COPIED_STYLE_PROPS = [
  'display',
  'position',
  'box-sizing',
  'width',
  'min-width',
  'max-width',
  'height',
  'min-height',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'align-items',
  'justify-content',
  'gap',
  'row-gap',
  'column-gap',
  'grid-template-columns',
  'grid-column',
  'grid-row',
  'text-align',
  'vertical-align',
  'direction',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant-numeric',
  'line-height',
  'letter-spacing',
  'white-space',
  'word-break',
  'overflow-wrap',
  'overflow',
  'color',
  'background-color',
  'background-image',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-style',
  'border-right-style',
  'border-bottom-style',
  'border-left-style',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
  'border-collapse',
  'border-spacing',
  'table-layout',
  'opacity',
  'visibility',
  'box-shadow',
] as const;

type StyleSnapshot = Record<string, string>;

function snapshotElementStyles(root: HTMLElement): StyleSnapshot[] {
  const nodes = [root, ...Array.from(root.querySelectorAll('*'))];
  return nodes.map((node) => {
    const snap: StyleSnapshot = {};
    if (node instanceof SVGElement) {
      const cs = window.getComputedStyle(node);
      snap.opacity = cs.opacity;
      return snap;
    }
    const cs = window.getComputedStyle(node);
    for (const prop of COPIED_STYLE_PROPS) {
      let val = cs.getPropertyValue(prop);
      if (!val) continue;
      if (prop === 'box-shadow' && /(?:oklch|oklab|lch|lab|color-mix|color)\(/i.test(val)) {
        val = sanitizeColorString(val);
      } else if (prop === 'background-image' && /(?:oklch|oklab|lch|lab|color-mix|color)\(/i.test(val)) {
        val = 'none';
      } else if (prop.includes('color') || prop === 'background-color') {
        val = sanitizeColorString(val);
      }
      snap[prop] = val;
    }
    // Remove unsupported CSS filters (e.g. drop-shadow with oklch) inside PDF capture
    snap.filter = 'none';
    snap['backdrop-filter'] = 'none';
    return snap;
  });
}

function collectFontFaceCss(): string {
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules || [])) {
        if (rule.constructor?.name === 'CSSFontFaceRule') {
          rules.push(rule.cssText);
        }
      }
    } catch {
      // Cross-origin stylesheet — keep its <link> tag instead
    }
  }
  return rules.join('\n');
}

/**
 * Renders an RTL Arabic DOM element into a crisp, multi-page colored A4 jsPDF instance.
 * Completely immune to Tailwind v4 oklch()/oklab()/color-mix() parsing bugs in html2canvas.
 */
async function buildA4Pdf(element: HTMLElement): Promise<jsPDF> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness rejects
    }
  }

  const targetWidth = Math.max(760, Math.round(element.getBoundingClientRect().width) || 794);
  const snapshots = snapshotElementStyles(element);
  const fontFaceCss = collectFontFaceCss();

  // Assign a temporary marker attribute so onclone always finds the exact root element
  const marker = `pdf-cap-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  element.setAttribute('data-pdf-capture', marker);

  let canvas: HTMLCanvasElement;
  try {
    canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      width: targetWidth,
      windowWidth: targetWidth,
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      logging: false,
      onclone: (clonedDoc) => {
        // 1. Remove ALL inline <style> tags (Tailwind v4 uses oklch/oklab/color-mix which crashes html2canvas)
        //    and cross-origin stylesheets that aren't needed once computed styles are inlined.
        for (const styleEl of Array.from(clonedDoc.querySelectorAll('style'))) {
          styleEl.remove();
        }
        for (const linkEl of Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'))) {
          const href = linkEl.getAttribute('href') || '';
          if (!href.includes('fonts.googleapis.com')) {
            linkEl.remove();
          }
        }

        // Inject minimal safe base styles + any local @font-face rules
        const safeStyle = clonedDoc.createElement('style');
        safeStyle.textContent = `
          ${fontFaceCss}
          *, *::before, *::after {
            box-sizing: border-box;
            animation: none !important;
            transition: none !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            direction: rtl !important;
            font-family: "Cairo", system-ui, -apple-system, sans-serif !important;
          }
          table { border-collapse: collapse; }
        `;
        clonedDoc.head.appendChild(safeStyle);

        // 2. Locate exact target element inside cloned document
        const clonedTarget = clonedDoc.querySelector<HTMLElement>(
          `[data-pdf-capture="${marker}"]`,
        );
        if (!clonedTarget) return;

        // 3. Apply sanitized computed styles from live DOM onto every cloned node
        const clonedNodes = [
          clonedTarget,
          ...Array.from(clonedTarget.querySelectorAll('*')),
        ];
        const count = Math.min(clonedNodes.length, snapshots.length);
        for (let i = 0; i < count; i++) {
          const node = clonedNodes[i];
          const snap = snapshots[i];
          if (node instanceof HTMLElement || node instanceof SVGElement) {
            for (const [prop, val] of Object.entries(snap)) {
              node.style.setProperty(prop, val);
            }
          }
        }

        // 4. Mount clonedTarget alone at top-left of a clean white body so no fixed/z-index/backdrop clips it
        const mount = clonedDoc.createElement('div');
        mount.style.setProperty('width', `${targetWidth}px`);
        mount.style.setProperty('background-color', '#ffffff');
        mount.style.setProperty('margin', '0');
        mount.style.setProperty('padding', '0');
        mount.style.setProperty('direction', 'rtl');
        mount.style.setProperty('position', 'relative');

        clonedTarget.style.setProperty('position', 'relative');
        clonedTarget.style.setProperty('left', '0');
        clonedTarget.style.setProperty('top', '0');
        clonedTarget.style.setProperty('width', `${targetWidth}px`);
        clonedTarget.style.setProperty('max-width', `${targetWidth}px`);
        clonedTarget.style.setProperty('opacity', '1');
        clonedTarget.style.setProperty('visibility', 'visible');
        clonedTarget.style.setProperty('margin', '0');
        clonedTarget.style.setProperty('transform', 'none');

        clonedDoc.body.innerHTML = '';
        mount.appendChild(clonedTarget);
        clonedDoc.body.appendChild(mount);
      },
    });
  } finally {
    element.removeAttribute('data-pdf-capture');
  }

  if (!canvas || canvas.width === 0 || canvas.height === 0) {
    throw new Error('تعذر تحويل الكشف إلى صورة PDF (أبعاد غير صالحة).');
  }

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const printableWidth = pageWidth - margin * 2;
  const imgHeight = (canvas.height * printableWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = margin;

  pdf.addImage(imgData, 'PNG', margin, position, printableWidth, imgHeight);
  heightLeft -= pageHeight - margin * 2;

  while (heightLeft > 0) {
    position = margin - (imgHeight - heightLeft);
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', margin, position, printableWidth, imgHeight);
    heightLeft -= pageHeight - margin * 2;
  }

  return pdf;
}

/**
 * Generates a real colored A4 PDF File object from the exact preview DOM element
 * for Web Share API sharing or fallback download.
 */
export async function generateA4PdfFile(
  element: HTMLElement,
  fileName: string,
): Promise<{ blob: Blob; file: File; normalizedName: string }> {
  const normalizedName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const pdf = await buildA4Pdf(element);
  const blob = pdf.output('blob');
  if (!blob || blob.size === 0) {
    throw new Error('ملف PDF الناتج فارغ.');
  }
  const file = new File([blob], normalizedName, { type: 'application/pdf' });
  return { blob, file, normalizedName };
}

/**
 * Triggers a direct download of the generated A4 PDF file.
 */
export async function downloadElementAsA4Pdf(
  element: HTMLElement,
  fileName: string,
): Promise<void> {
  const normalizedName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const pdf = await buildA4Pdf(element);
  pdf.save(normalizedName);
}

/**
 * Triggers browser download for an already generated Blob.
 */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
