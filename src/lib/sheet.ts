/* Print sheets of passport/ID photos. Sizes are physical, so layout happens in millimetres at 300 dpi. */

export interface PhotoSize {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
  /** Matching shape in the Crop tool. */
  cropRatio: string;
}

export const PHOTO_SIZES: PhotoSize[] = [
  { id: '35x45', label: '35 × 45 mm', widthMm: 35, heightMm: 45, cropRatio: '7:9' },
  { id: '2x2in', label: '2 × 2 in (51 mm)', widthMm: 50.8, heightMm: 50.8, cropRatio: '1:1' },
  { id: '25x35', label: '25 × 35 mm', widthMm: 25, heightMm: 35, cropRatio: '5:7' },
  { id: '30x40', label: '30 × 40 mm', widthMm: 30, heightMm: 40, cropRatio: '3:4' },
];

export interface PaperSize {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const PAPER_SIZES: PaperSize[] = [
  { id: '4x6', label: '4 × 6 in photo', widthMm: 101.6, heightMm: 152.4 },
  { id: '5x7', label: '5 × 7 in photo', widthMm: 127, heightMm: 177.8 },
  { id: 'a4', label: 'A4 paper', widthMm: 210, heightMm: 297 },
];

export interface SheetSettings {
  photo: string;
  paper: string;
  /** Thin grey lines between photos to cut along. */
  cutLines: boolean;
  /** Use every spot on the sheet, or a set number. 0 = fill. */
  count: number;
  /** White border inside each photo, in mm. */
  border: number;
}

export const DEFAULT_SHEET: SheetSettings = { photo: '35x45', paper: '4x6', cutLines: true, count: 0, border: 0 };

export const DPI = 300;
export const mmToPx = (mm: number) => Math.round((mm / 25.4) * DPI);

export interface SheetLayout {
  /** Sheet size in px at 300 dpi. */
  width: number;
  height: number;
  /** Paper may be turned sideways to fit more photos. */
  landscape: boolean;
  cols: number;
  rows: number;
  cell: { width: number; height: number };
  gap: number;
  slots: { x: number; y: number }[];
}

function grid(paperW: number, paperH: number, photoW: number, photoH: number, margin: number, gap: number) {
  const cols = Math.max(0, Math.floor((paperW - margin * 2 + gap) / (photoW + gap)));
  const rows = Math.max(0, Math.floor((paperH - margin * 2 + gap) / (photoH + gap)));
  return { cols, rows };
}

/** How many photos fit and where they go. Tries both orientations of the paper. Pure. */
export function sheetLayout(photo: PhotoSize, paper: PaperSize, count = 0): SheetLayout {
  const margin = mmToPx(4);
  const gap = mmToPx(2);
  const pw = mmToPx(photo.widthMm);
  const ph = mmToPx(photo.heightMm);
  const portrait = { W: mmToPx(paper.widthMm), H: mmToPx(paper.heightMm) };
  const a = grid(portrait.W, portrait.H, pw, ph, margin, gap);
  const b = grid(portrait.H, portrait.W, pw, ph, margin, gap);
  const landscape = b.cols * b.rows > a.cols * a.rows;
  const W = landscape ? portrait.H : portrait.W;
  const H = landscape ? portrait.W : portrait.H;
  const { cols, rows } = landscape ? b : a;
  const total = cols * rows;
  const n = count > 0 ? Math.min(count, total) : total;
  const blockW = cols * pw + (cols - 1) * gap;
  const blockH = rows * ph + (rows - 1) * gap;
  const ox = Math.round((W - blockW) / 2);
  const oy = Math.round((H - blockH) / 2);
  const slots: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    slots.push({ x: ox + c * (pw + gap), y: oy + r * (ph + gap) });
  }
  return { width: W, height: H, landscape, cols, rows, cell: { width: pw, height: ph }, gap, slots };
}

/** Largest centred crop of w×h with the photo's shape. */
export function coverCrop(w: number, h: number, targetW: number, targetH: number) {
  const ratio = targetW / targetH;
  if (w / h > ratio) {
    const cw = h * ratio;
    return { x: (w - cw) / 2, y: 0, width: cw, height: h };
  }
  const ch = w / ratio;
  return { x: 0, y: (h - ch) / 2, width: w, height: ch };
}

/** Draws the sheet. `photo` is the edited image; it is cropped to shape if it doesn't match. */
export function drawSheet(photo: CanvasImageSource & { width: number; height: number }, s: SheetSettings): HTMLCanvasElement {
  const size = PHOTO_SIZES.find((p) => p.id === s.photo) ?? PHOTO_SIZES[0];
  const paper = PAPER_SIZES.find((p) => p.id === s.paper) ?? PAPER_SIZES[0];
  const L = sheetLayout(size, paper, s.count);
  const canvas = document.createElement('canvas');
  canvas.width = L.width;
  canvas.height = L.height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, L.width, L.height);
  const crop = coverCrop(photo.width, photo.height, L.cell.width, L.cell.height);
  const inset = mmToPx(s.border);
  ctx.imageSmoothingQuality = 'high';
  for (const slot of L.slots) {
    ctx.drawImage(
      photo,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      slot.x + inset,
      slot.y + inset,
      L.cell.width - inset * 2,
      L.cell.height - inset * 2,
    );
  }
  if (s.cutLines && L.slots.length) {
    ctx.strokeStyle = '#b8b8b8';
    ctx.lineWidth = 2;
    for (const slot of L.slots) {
      ctx.strokeRect(slot.x - 1, slot.y - 1, L.cell.width + 2, L.cell.height + 2);
    }
  }
  return canvas;
}

export function paperFor(s: SheetSettings) {
  const paper = PAPER_SIZES.find((p) => p.id === s.paper) ?? PAPER_SIZES[0];
  const size = PHOTO_SIZES.find((p) => p.id === s.photo) ?? PHOTO_SIZES[0];
  const L = sheetLayout(size, paper, s.count);
  return {
    paper,
    size,
    layout: L,
    widthMm: L.landscape ? paper.heightMm : paper.widthMm,
    heightMm: L.landscape ? paper.widthMm : paper.heightMm,
  };
}
