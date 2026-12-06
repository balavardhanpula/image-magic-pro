import type { Anchor, FrameSettings, Redaction, Rect, WatermarkSettings } from './types';

type Source = ImageBitmap | HTMLCanvasElement;

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/* ───────────── Redaction ───────────── */

/**
 * Shrinks the area to a few pixels and scales it back up. With smoothing that
 * reads as a heavy blur; without it, as pixel blocks. Both throw the detail away,
 * so the result can't be sharpened back, and both work in every browser
 * (canvas `filter` isn't available in Safari).
 */
function obscure(ctx: CanvasRenderingContext2D, src: CanvasImageSource, r: Rect, style: Redaction['style']) {
  const { x, y, width: w, height: h } = r;
  if (style === 'solid') {
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
    return;
  }
  const block = style === 'pixelate' ? Math.max(6, Math.round(Math.max(w, h) / 14)) : Math.max(4, Math.round(Math.min(w, h) / 6));
  const sw = Math.max(1, Math.round(w / block));
  const sh = Math.max(1, Math.round(h / block));
  const tiny = makeCanvas(sw, sh);
  const tctx = tiny.getContext('2d')!;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(src, x, y, w, h, 0, 0, sw, sh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.imageSmoothingEnabled = style === 'blur';
  if (style === 'blur') {
    // Scale up in two passes for a softer, rounder blur.
    const mid = makeCanvas(Math.min(w, sw * 4), Math.min(h, sh * 4));
    const mctx = mid.getContext('2d')!;
    mctx.imageSmoothingQuality = 'high';
    mctx.drawImage(tiny, 0, 0, mid.width, mid.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mid, x, y, w, h);
  } else {
    ctx.drawImage(tiny, x, y, w, h);
  }
  ctx.restore();
}

const redactCache = new Map<string, { key: string; canvas: HTMLCanvasElement }>();

/** A copy of the source with the redacted areas hidden, cached per image. */
export function redactedSource(id: string, bitmap: ImageBitmap, redactions: Redaction[]): Source {
  if (!redactions.length) return bitmap;
  const key = JSON.stringify(redactions);
  const hit = redactCache.get(id);
  if (hit && hit.key === key) return hit.canvas;
  const canvas = makeCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  for (const r of redactions) obscure(ctx, bitmap, r.rect, r.style);
  redactCache.set(id, { key, canvas });
  return canvas;
}

export function forgetRedacted(id: string) {
  redactCache.delete(id);
}

/* ───────────── Screenshot frame ───────────── */

export interface FrameBackground {
  id: string;
  label: string;
  /** CSS for swatches in the UI. */
  css: string;
  stops?: string[];
  solid?: string;
}

export const FRAME_BACKGROUNDS: FrameBackground[] = [
  { id: 'dusk', label: 'Dusk', css: 'linear-gradient(135deg,#ff8a5b,#d3246b 55%,#5b2a86)', stops: ['#ff8a5b', '#d3246b', '#5b2a86'] },
  { id: 'ocean', label: 'Ocean', css: 'linear-gradient(135deg,#0b86b8,#2bc4c9)', stops: ['#0b86b8', '#2bc4c9'] },
  { id: 'meadow', label: 'Meadow', css: 'linear-gradient(135deg,#c8f08f,#5cc28b)', stops: ['#c8f08f', '#5cc28b'] },
  { id: 'sand', label: 'Sand', css: 'linear-gradient(135deg,#f6e7c8,#e8b98a)', stops: ['#f6e7c8', '#e8b98a'] },
  { id: 'night', label: 'Night', css: 'linear-gradient(135deg,#2b2b40,#101018)', stops: ['#2b2b40', '#101018'] },
  { id: 'paper', label: 'Paper', css: '#f4f4f1', solid: '#f4f4f1' },
  { id: 'white', label: 'White', css: '#ffffff', solid: '#ffffff' },
  { id: 'none', label: 'Transparent', css: 'transparent' },
];

export const FRAME_ASPECTS: Record<FrameSettings['aspect'], number | null> = {
  auto: null,
  '16:9': 16 / 9,
  '1:1': 1,
  '4:5': 4 / 5,
};

export interface FrameLayout {
  width: number;
  height: number;
  card: Rect;
  bar: number;
  radius: number;
}

/** Where the card sits on the background, in output pixels. Pure, so it can be tested. */
export function frameLayout(w: number, h: number, f: FrameSettings): FrameLayout {
  const longSide = Math.max(w, h);
  const pad = Math.round((longSide * f.padding) / 100);
  const bar = f.chrome === 'none' ? 0 : Math.max(18, Math.round(w * 0.042));
  const cardW = w;
  const cardH = h + bar;
  let W = cardW + pad * 2;
  let H = cardH + pad * 2;
  const ratio = FRAME_ASPECTS[f.aspect];
  if (ratio) {
    if (W / H > ratio) H = Math.round(W / ratio);
    else W = Math.round(H * ratio);
  }
  const radius = Math.round((Math.min(cardW, cardH) * f.radius) / 100);
  return {
    width: W,
    height: H,
    card: { x: Math.round((W - cardW) / 2), y: Math.round((H - cardH) / 2), width: cardW, height: cardH },
    bar,
    radius,
  };
}

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  const rad = Math.min(radius, r.width / 2, r.height / 2);
  ctx.beginPath();
  ctx.moveTo(r.x + rad, r.y);
  ctx.arcTo(r.x + r.width, r.y, r.x + r.width, r.y + r.height, rad);
  ctx.arcTo(r.x + r.width, r.y + r.height, r.x, r.y + r.height, rad);
  ctx.arcTo(r.x, r.y + r.height, r.x, r.y, rad);
  ctx.arcTo(r.x, r.y, r.x + r.width, r.y, rad);
  ctx.closePath();
}

function paintBackground(ctx: CanvasRenderingContext2D, W: number, H: number, id: string, fallback: string | null) {
  const bg = FRAME_BACKGROUNDS.find((b) => b.id === id);
  if (bg?.stops) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    bg.stops.forEach((c, i) => g.addColorStop(i / (bg.stops!.length - 1), c));
    ctx.fillStyle = g;
  } else if (bg?.solid) {
    ctx.fillStyle = bg.solid;
  } else if (/^#[0-9a-f]{3,8}$/i.test(id)) {
    ctx.fillStyle = id;
  } else if (fallback) {
    ctx.fillStyle = fallback;
  } else {
    return;
  }
  ctx.fillRect(0, 0, W, H);
}

/** Puts the image on a background with padding, rounded corners, a shadow and optional window bar. */
export function applyFrame(image: HTMLCanvasElement, f: FrameSettings, fill: string | null): HTMLCanvasElement {
  const L = frameLayout(image.width, image.height, f);
  const out = makeCanvas(L.width, L.height);
  const ctx = out.getContext('2d')!;
  paintBackground(ctx, L.width, L.height, f.background, fill);

  if (f.shadow !== 'none') {
    const strong = f.shadow === 'strong';
    const unit = Math.max(L.width, L.height);
    ctx.save();
    ctx.shadowColor = strong ? 'rgba(10,10,20,0.45)' : 'rgba(10,10,20,0.25)';
    ctx.shadowBlur = unit * (strong ? 0.05 : 0.03);
    ctx.shadowOffsetY = unit * (strong ? 0.02 : 0.012);
    roundRect(ctx, L.card, L.radius);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  roundRect(ctx, L.card, L.radius);
  ctx.clip();
  if (L.bar) {
    const { x, y, width } = L.card;
    ctx.fillStyle = '#ececea';
    ctx.fillRect(x, y, width, L.bar);
    ctx.fillStyle = '#d9d9d5';
    ctx.fillRect(x, y + L.bar - Math.max(1, Math.round(L.bar / 28)), width, Math.max(1, Math.round(L.bar / 28)));
    const dot = L.bar * 0.13;
    const cy = y + L.bar / 2;
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(x + L.bar * 0.55 + i * dot * 3.2, cy, dot, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    if (f.chrome === 'browser') {
      const pillW = Math.min(width * 0.5, width - L.bar * 4);
      const pillH = L.bar * 0.56;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, { x: x + (width - pillW) / 2, y: cy - pillH / 2, width: pillW, height: pillH }, pillH / 2);
      ctx.fill();
    }
  }
  ctx.drawImage(image, L.card.x, L.card.y + L.bar);
  ctx.restore();
  return out;
}

/* ───────────── Watermark ───────────── */

export const WATERMARK_FONT = '"Schibsted Grotesk Variable", "Schibsted Grotesk", system-ui, sans-serif';

/** Top-left corner for a box of w×h placed at an anchor inside W×H. */
export function anchorPoint(anchor: Exclude<Anchor, 'tile'>, W: number, H: number, w: number, h: number, margin: number) {
  const col = anchor[1];
  const row = anchor[0];
  const x = col === 'l' ? margin : col === 'r' ? W - w - margin : (W - w) / 2;
  const y = row === 't' ? margin : row === 'b' ? H - h - margin : (H - h) / 2;
  return { x, y };
}

function isLight(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum > 140;
}

export function drawWatermark(canvas: HTMLCanvasElement, w: WatermarkSettings, logo: ImageBitmap | null) {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const margin = Math.round(Math.min(W, H) * 0.035);
  let draw: (x: number, y: number) => void;
  let bw: number;
  let bh: number;

  if (w.kind === 'logo') {
    if (!logo) return;
    bw = Math.max(8, (W * w.size) / 100);
    bh = (bw * logo.height) / logo.width;
    draw = (x, y) => ctx.drawImage(logo, x, y, bw, bh);
  } else {
    const text = w.text.trim();
    if (!text) return;
    const px = Math.max(8, (W * w.size) / 100);
    ctx.font = `650 ${px}px ${WATERMARK_FONT}`;
    bw = ctx.measureText(text).width;
    bh = px;
    draw = (x, y) => {
      ctx.font = `650 ${px}px ${WATERMARK_FONT}`;
      ctx.textBaseline = 'top';
      ctx.fillStyle = w.color;
      ctx.shadowColor = isLight(w.color) ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)';
      ctx.shadowBlur = px * 0.18;
      ctx.fillText(text, x, y - px * 0.08);
    };
  }

  ctx.save();
  // The canvas may still carry the rotation transform from rendering.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = Math.min(1, Math.max(0.05, w.opacity / 100));
  if (w.anchor === 'tile') {
    const stepX = bw * 1.9 + margin * 2;
    const stepY = bh * 3.2 + margin;
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 7);
    const reach = Math.hypot(W, H) / 2 + Math.max(stepX, stepY);
    let row = 0;
    for (let y = -reach; y < reach; y += stepY, row++) {
      const offset = row % 2 ? stepX / 2 : 0;
      for (let x = -reach - offset; x < reach; x += stepX) draw(x, y);
    }
  } else {
    const p = anchorPoint(w.anchor, W, H, bw, bh, margin);
    draw(p.x, p.y);
  }
  ctx.restore();
}
