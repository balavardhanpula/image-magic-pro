import { CROP_RATIOS } from './presets';
import { DEFAULT_SETTINGS, type Settings } from './types';

export interface SavedPreset {
  id: string;
  name: string;
  settings: Settings;
  cropRatio: string;
  /** Watermark logo as a PNG data URL, so a preset brings its logo along. */
  logo?: string;
  createdAt: number;
}

const KEY = 'image-magic-pro.presets.v1';
const FILE_KIND = 'image-magic-pro-presets';

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Fills in anything missing or malformed with defaults, so old or edited presets never break the app. */
export function normalizeSettings(input: unknown): Settings {
  const s = isObject(input) ? input : {};
  const pick = <K extends keyof Settings>(k: K): Settings[K] => {
    const def: unknown = DEFAULT_SETTINGS[k];
    const v = s[k];
    if (isObject(def)) return { ...def, ...(isObject(v) ? v : {}) } as Settings[K];
    return (typeof v === typeof def ? v : def) as Settings[K];
  };
  const out: Settings = {
    rotate: ([0, 90, 180, 270] as const).includes(s.rotate as 0) ? (s.rotate as Settings['rotate']) : 0,
    flipH: pick('flipH'),
    flipV: pick('flipV'),
    resize: pick('resize'),
    format: (['original', 'jpeg', 'png', 'webp', 'avif'] as const).includes(s.format as 'jpeg') ? (s.format as Settings['format']) : DEFAULT_SETTINGS.format,
    quality: Math.min(100, Math.max(1, Number(pick('quality')) || DEFAULT_SETTINGS.quality)),
    sizeMode: s.sizeMode === 'target' ? 'target' : 'quality',
    targetKB: Math.max(1, Number(pick('targetKB')) || DEFAULT_SETTINGS.targetKB),
    pngColors: pick('pngColors'),
    background: pick('background'),
    rename: pick('rename'),
    watermark: pick('watermark'),
    frame: pick('frame'),
  };
  return out;
}

function normalizePreset(p: unknown): SavedPreset | null {
  if (!isObject(p) || typeof p.name !== 'string' || !p.name.trim()) return null;
  const crop = typeof p.cropRatio === 'string' && CROP_RATIOS.some((c) => c.id === p.cropRatio) ? p.cropRatio : 'free';
  return {
    id: typeof p.id === 'string' ? p.id : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: p.name.trim().slice(0, 60),
    settings: normalizeSettings(p.settings),
    cropRatio: crop,
    logo: typeof p.logo === 'string' && p.logo.startsWith('data:image/') ? p.logo : undefined,
    createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
  };
}

export function loadPresets(): SavedPreset[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.map(normalizePreset).filter((p): p is SavedPreset => !!p) : [];
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses to store (private mode, full storage). */
export function storePresets(list: SavedPreset[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function presetsToFile(list: SavedPreset[]): Blob {
  return new Blob([JSON.stringify({ kind: FILE_KIND, version: 1, presets: list }, null, 2)], { type: 'application/json' });
}

/** Reads a presets file. Throws a readable message when it isn't one. */
export function presetsFromText(text: string): SavedPreset[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a presets file.");
  }
  if (!isObject(data) || data.kind !== FILE_KIND || !Array.isArray(data.presets)) {
    throw new Error("That file isn't a presets file.");
  }
  const list = data.presets.map(normalizePreset).filter((p): p is SavedPreset => !!p);
  if (!list.length) throw new Error('That presets file is empty.');
  return list;
}

/** One line describing what a preset does. */
export function describeSettings(s: Settings, cropRatio: string): string {
  const parts: string[] = [];
  parts.push(s.format === 'original' ? 'Same format' : s.format.toUpperCase());
  parts.push(s.sizeMode === 'target' ? `under ${s.targetKB} KB` : `quality ${s.quality}`);
  const r = s.resize;
  if (r.mode === 'percent') parts.push(`${r.percent}%`);
  if (r.mode === 'width') parts.push(`${r.width} px wide`);
  if (r.mode === 'height') parts.push(`${r.height} px tall`);
  if (r.mode === 'exact') parts.push(`${r.width} × ${r.height}`);
  if (r.mode === 'fit') parts.push(`max ${r.width} × ${r.height}`);
  const crop = CROP_RATIOS.find((c) => c.id === cropRatio);
  if (crop && crop.ratio) parts.push(`${crop.label.toLowerCase()} crop`);
  if (s.rotate) parts.push(`rotate ${s.rotate}°`);
  if (s.watermark.enabled) parts.push(s.watermark.kind === 'logo' ? 'logo watermark' : 'text watermark');
  if (s.frame.enabled) parts.push('screenshot frame');
  return parts.join(', ');
}
