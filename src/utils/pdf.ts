import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/**
 * Renders an RTL Arabic DOM element into a multi-page colored A4 jsPDF instance.
 */
async function buildA4Pdf(element: HTMLElement): Promise<jsPDF> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    windowWidth: 900,
    logging: false,
  });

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
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
