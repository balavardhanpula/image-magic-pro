/* Developer extras: favicon pack, colour palette, Base64. */

/* ───────────── ICO ───────────── */

/**
 * Builds an .ico file that holds PNG images (supported by every browser and
 * Windows since Vista). Each entry is {size, png bytes}.
 */
export function buildIco(entries: { size: number; png: Uint8Array }[]): Uint8Array {
  const headerSize = 6 + entries.length * 16;
  const total = headerSize + entries.reduce((n, e) => n + e.png.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, entries.length, true);
  let offset = headerSize;
  entries.forEach((e, i) => {
    const at = 6 + i * 16;
    out[at] = e.size >= 256 ? 0 : e.size; // width (0 means 256)
    out[at + 1] = e.size >= 256 ? 0 : e.size; // height
    out[at + 2] = 0; // palette
    out[at + 3] = 0; // reserved
    view.setUint16(at + 4, 1, true); // colour planes
    view.setUint16(at + 6, 32, true); // bits per pixel
    view.setUint32(at + 8, e.png.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(e.png, offset);
    offset += e.png.length;
  });
  return out;
}

export const FAVICON_SNIPPET = `<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export function webManifest(name: string, themeColor: string) {
  return JSON.stringify(
    {
      name,
      short_name: name,
      icons: [
        { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      ],
      theme_color: themeColor,
      background_color: '#ffffff',
      display: 'standalone',
    },
    null,
    2,
  );
}

function squareCanvas(src: CanvasImageSource & { width: number; height: number }, size: number, pad: number, bg: string | null) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
  }
  const inner = size * (1 - pad * 2);
  const scale = Math.min(inner / src.width, inner / src.height);
  const w = src.width * scale;
  const h = src.height * scale;
  // Shrink in halves for small icons so they stay crisp.
  let source: CanvasImageSource = src;
  let sw = src.width;
  let sh = src.height;
  while (sw / 2 >= w && sh / 2 >= h) {
    const step = document.createElement('canvas');
    step.width = Math.max(1, Math.round(sw / 2));
    step.height = Math.max(1, Math.round(sh / 2));
    const sctx = step.getContext('2d')!;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(source, 0, 0, step.width, step.height);
    source = step;
    sw = step.width;
    sh = step.height;
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, (size - w) / 2, (size - h) / 2, w, h);
  return c;
}

async function pngBytes(c: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Icon could not be made.'))), 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

export interface FaviconOptions {
  name: string;
  /** Fill behind the icon; null keeps transparency (except the Apple icon, which iOS shows on black). */
  background: string | null;
  /** Breathing room around the artwork, 0–0.2. */
  padding: number;
}

/** Every file a site needs, zipped. */
export async function buildFaviconZip(src: CanvasImageSource & { width: number; height: number }, opts: FaviconOptions): Promise<Blob> {
  const icoSizes = [16, 32, 48];
  const ico = buildIco(
    await Promise.all(icoSizes.map(async (size) => ({ size, png: await pngBytes(squareCanvas(src, size, opts.padding, opts.background)) }))),
  );
  const files: [string, Uint8Array | string][] = [
    ['favicon.ico', ico],
    ['favicon-16x16.png', await pngBytes(squareCanvas(src, 16, opts.padding, opts.background))],
    ['favicon-32x32.png', await pngBytes(squareCanvas(src, 32, opts.padding, opts.background))],
    ['apple-touch-icon.png', await pngBytes(squareCanvas(src, 180, Math.max(opts.padding, 0.08), opts.background ?? '#ffffff'))],
    ['android-chrome-192x192.png', await pngBytes(squareCanvas(src, 192, opts.padding, opts.background))],
    ['android-chrome-512x512.png', await pngBytes(squareCanvas(src, 512, opts.padding, opts.background))],
    ['site.webmanifest', webManifest(opts.name || 'My site', opts.background ?? '#ffffff')],
    ['add-to-head.html', FAVICON_SNIPPET + '\n'],
  ];
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const [name, data] of files) zip.file(name, data);
  return zip.generateAsync({ type: 'blob' });
}

/** A small preview of the icon at a given size, as a data URL. */
export function faviconPreview(src: CanvasImageSource & { width: number; height: number }, size: number, opts: FaviconOptions) {
  return squareCanvas(src, size, opts.padding, opts.background).toDataURL('image/png');
}

/* ───────────── Palette ───────────── */

export interface Swatch {
  hex: string;
  /** Share of the image, 0–1. */
  share: number;
}

const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

/**
 * Median-cut on RGBA pixel data. Fully transparent pixels are ignored, and
 * near-duplicate colours are merged so the palette stays useful. Pure.
 */
export function extractPalette(data: Uint8ClampedArray | Uint8Array, count = 6): Swatch[] {
  const px: number[][] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    px.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (!px.length) return [];
  const total = px.length;
  let boxes: number[][][] = [px];
  const target = count * 2;
  while (boxes.length < target) {
    let best = -1;
    let bestRange = 0;
    let bestCh = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let min = 255;
        let max = 0;
        for (const p of box) {
          if (p[ch] < min) min = p[ch];
          if (p[ch] > max) max = p[ch];
        }
        // Weight by population so big areas split first.
        const range = (max - min) * Math.sqrt(box.length);
        if (range > bestRange) {
          bestRange = range;
          best = i;
          bestCh = ch;
        }
      }
    });
    if (best < 0) break;
    const box = boxes[best].sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = box.length >> 1;
    boxes = [...boxes.slice(0, best), box.slice(0, mid), box.slice(mid), ...boxes.slice(best + 1)];
  }
  const swatches = boxes
    .filter((b) => b.length)
    .map((b) => {
      const sum = b.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0]);
      return { rgb: sum.map((v) => v / b.length), n: b.length };
    })
    .sort((a, b) => b.n - a.n);
  const merged: { rgb: number[]; n: number }[] = [];
  for (const s of swatches) {
    const near = merged.find((m) => Math.hypot(m.rgb[0] - s.rgb[0], m.rgb[1] - s.rgb[1], m.rgb[2] - s.rgb[2]) < 28);
    if (near) near.n += s.n;
    else merged.push({ ...s });
  }
  const ranked = merged.sort((a, b) => b.n - a.n);
  // Specks under 1% are usually edge pixels, not real colours.
  const meaningful = ranked.filter((m) => m.n / total >= 0.01);
  return (meaningful.length ? meaningful : ranked.slice(0, 1))
    .slice(0, count)
    .map((m) => ({ hex: toHex(m.rgb[0], m.rgb[1], m.rgb[2]), share: m.n / total }));
}

/** Samples an image down to at most ~40k pixels and extracts its palette. */
export function paletteOf(src: CanvasImageSource & { width: number; height: number }, count = 6): Swatch[] {
  const scale = Math.min(1, Math.sqrt(40000 / (src.width * src.height)));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * scale));
  c.height = Math.max(1, Math.round(src.height * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return extractPalette(ctx.getImageData(0, 0, c.width, c.height).data, count);
}

export function paletteAsCss(swatches: Swatch[]) {
  return `:root {\n${swatches.map((s, i) => `  --color-${i + 1}: ${s.hex};`).join('\n')}\n}`;
}

/* ───────────── Base64 ───────────── */

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error('Could not read the image.'));
    fr.readAsDataURL(blob);
  });
}
