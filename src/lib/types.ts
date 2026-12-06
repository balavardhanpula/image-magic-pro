export type OutputFormat = 'original' | 'jpeg' | 'png' | 'webp' | 'avif';
export type ConcreteFormat = Exclude<OutputFormat, 'original'>;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeMode = 'none' | 'percent' | 'width' | 'height' | 'exact' | 'fit';

export type Anchor = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br' | 'tile';

export interface WatermarkSettings {
  enabled: boolean;
  kind: 'text' | 'logo';
  text: string;
  color: string;
  /** Text height or logo width, as a percentage of the image width. */
  size: number;
  /** 5–100 */
  opacity: number;
  anchor: Anchor;
  /** Id of a logo registered in lib/logo. */
  logoId: string | null;
  logoName: string;
}

export type FrameChrome = 'none' | 'mac' | 'browser';
export type FrameAspect = 'auto' | '16:9' | '1:1' | '4:5';

export interface FrameSettings {
  enabled: boolean;
  /** Id from FRAME_BACKGROUNDS, or a hex colour. */
  background: string;
  /** Space around the image, as a percentage of its longer side. */
  padding: number;
  /** Corner radius, as a percentage of the image's shorter side. */
  radius: number;
  shadow: 'none' | 'soft' | 'strong';
  chrome: FrameChrome;
  aspect: FrameAspect;
}

export type RedactStyle = 'blur' | 'pixelate' | 'solid';

export interface Redaction {
  id: string;
  /** In source pixels, like the crop. */
  rect: Rect;
  style: RedactStyle;
}

export interface Settings {
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  resize: {
    mode: ResizeMode;
    percent: number;
    width: number;
    height: number;
    noUpscale: boolean;
  };
  format: OutputFormat;
  /** 1–100 */
  quality: number;
  sizeMode: 'quality' | 'target';
  targetKB: number;
  /** Lossy PNG: reduce to a palette of this many colours (0 = lossless). */
  pngColors: number;
  /** Fill for transparent areas when the output can't keep transparency. */
  background: string;
  rename: {
    pattern: string;
  };
  watermark: WatermarkSettings;
  frame: FrameSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  rotate: 0,
  flipH: false,
  flipV: false,
  resize: { mode: 'none', percent: 50, width: 1200, height: 1200, noUpscale: true },
  format: 'webp',
  quality: 80,
  sizeMode: 'quality',
  targetKB: 100,
  pngColors: 0,
  background: '#ffffff',
  rename: { pattern: '{name}' },
  watermark: {
    enabled: false,
    kind: 'text',
    text: '',
    color: '#ffffff',
    size: 4,
    opacity: 70,
    anchor: 'br',
    logoId: null,
    logoName: '',
  },
  frame: {
    enabled: false,
    background: 'dusk',
    padding: 8,
    radius: 2,
    shadow: 'soft',
    chrome: 'mac',
    aspect: 'auto',
  },
};

export interface ExifSummary {
  hasAny: boolean;
  camera?: string;
  lens?: string;
  taken?: string;
  software?: string;
  gps?: { latitude: number; longitude: number };
  fields: number;
}

export interface Output {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  name: string;
  format: ConcreteFormat;
  quality: number | null;
  /** Target-size mode could not reach the target even at the lowest setting. */
  missedTarget: boolean;
}

export interface FileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  sourceFormat: string;
  width: number;
  height: number;
  previewUrl: string;
  /** Crop in source pixels, applied before rotation and resizing. */
  crop: Rect | null;
  /** Areas hidden before anything else happens. */
  redactions: Redaction[];
  exif: ExifSummary | null;
  status: 'loading' | 'ready' | 'processing' | 'done' | 'error';
  output: Output | null;
  error: string | null;
}
