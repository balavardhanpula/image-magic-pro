/* PDF in both directions, entirely in the browser. Both libraries load only when used. */

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export const MAX_PDF_PAGES = 100;

/**
 * Renders each page of a PDF to a PNG file. Pages come out around 150 dpi,
 * capped so huge posters don't run the browser out of memory.
 */
export async function pdfToImages(file: File, onPage?: (done: number, total: number) => void): Promise<File[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try {
    doc = await loadingTask.promise;
  } catch (err) {
    const name = (err as { name?: string }).name;
    if (name === 'PasswordException') throw new Error(`${file.name} is password-protected. Remove the password and try again.`);
    throw new Error(`${file.name} couldn't be opened as a PDF.`);
  }
  const total = Math.min(doc.numPages, MAX_PDF_PAGES);
  const base = file.name.replace(/\.pdf$/i, '') || 'document';
  const out: File[] = [];
  for (let n = 1; n <= total; n++) {
    const page = await doc.getPage(n);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = Math.min(150 / 72, 3200 / Math.max(unscaled.width, unscaled.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    page.cleanup();
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Page could not be saved.'))), 'image/png'),
    );
    const pad = String(n).padStart(String(total).length, '0');
    out.push(new File([blob], `${base}-page-${pad}.png`, { type: 'image/png' }));
    onPage?.(n, total);
  }
  await doc.cleanup();
  await loadingTask.destroy();
  return out;
}

export type PageSize = 'fit' | 'a4' | 'letter';
export type PageMargin = 'none' | 'small' | 'normal';

export interface PdfOptions {
  pageSize: PageSize;
  margin: PageMargin;
}

const PT_PER_MM = 72 / 25.4;
const PAGE_PT: Record<Exclude<PageSize, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};
const MARGIN_MM: Record<PageMargin, number> = { none: 0, small: 6, normal: 15 };

export interface PlacedImage {
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where an image of w×h pixels sits on its page, in PDF points. Pure, so it can be tested. */
export function placeOnPage(w: number, h: number, opts: PdfOptions): PlacedImage {
  const m = MARGIN_MM[opts.margin] * PT_PER_MM;
  if (opts.pageSize === 'fit') {
    // Treat pixels as 96 dpi, the usual screen assumption.
    const iw = w * 0.75;
    const ih = h * 0.75;
    return { pageWidth: iw + m * 2, pageHeight: ih + m * 2, x: m, y: m, width: iw, height: ih };
  }
  let [pw, ph] = PAGE_PT[opts.pageSize];
  if (w > h) [pw, ph] = [ph, pw];
  const scale = Math.min((pw - m * 2) / w, (ph - m * 2) / h);
  const width = w * scale;
  const height = h * scale;
  return { pageWidth: pw, pageHeight: ph, x: (pw - width) / 2, y: (ph - height) / 2, width, height };
}

export interface PdfPage {
  bytes: Uint8Array;
  kind: 'jpeg' | 'png';
  width: number;
  height: number;
}

/** One image per page, in order. */
export async function imagesToPdf(pages: PdfPage[], opts: PdfOptions, title: string): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setProducer('Image Magic Pro');
  doc.setCreator('Image Magic Pro');
  for (const p of pages) {
    const img = p.kind === 'jpeg' ? await doc.embedJpg(p.bytes) : await doc.embedPng(p.bytes);
    const place = placeOnPage(p.width, p.height, opts);
    const page = doc.addPage([place.pageWidth, place.pageHeight]);
    page.drawImage(img, { x: place.x, y: place.y, width: place.width, height: place.height });
  }
  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

/** A single page of exactly the given size in millimetres, filled edge to edge by the image. */
export async function sheetToPdf(jpeg: Uint8Array, widthMm: number, heightMm: number): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Photo sheet');
  doc.setProducer('Image Magic Pro');
  const img = await doc.embedJpg(jpeg);
  const w = widthMm * PT_PER_MM;
  const h = heightMm * PT_PER_MM;
  doc.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' });
}
