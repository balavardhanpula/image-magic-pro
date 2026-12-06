import { DEFAULT_SETTINGS, type Settings } from './types';

export interface CropRatio {
  id: string;
  label: string;
  ratio: number | null;
}

export const CROP_RATIOS: CropRatio[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: 'Square 1:1', ratio: 1 },
  { id: '4:5', label: 'Portrait 4:5', ratio: 4 / 5 },
  { id: '16:9', label: 'Wide 16:9', ratio: 16 / 9 },
  { id: '3:2', label: 'Photo 3:2', ratio: 3 / 2 },
  { id: '7:9', label: 'Form photo 3.5×4.5', ratio: 7 / 9 },
  { id: '5:7', label: 'Stamp photo 2.5×3.5', ratio: 5 / 7 },
  { id: '3:4', label: 'Photo 3:4', ratio: 3 / 4 },
  { id: '7:3', label: 'Signature 7:3', ratio: 7 / 3 },
];

export interface QuickStart {
  id: string;
  title: string;
  detail: string;
  cropRatio: string | null;
  /** Tool to open afterwards. Defaults to Crop when there's a crop, else Compress. */
  tool?: 'frame' | 'watermark' | 'redact';
  settings: Partial<Settings>;
}

export const QUICK_STARTS: QuickStart[] = [
  {
    id: 'web',
    title: 'Shrink for the web',
    detail: 'WebP, max 1920 px, quality 80',
    cropRatio: null,
    settings: { format: 'webp', quality: 80, sizeMode: 'quality', resize: { ...DEFAULT_SETTINGS.resize, mode: 'fit', width: 1920, height: 1920 } },
  },
  {
    id: 'form-photo',
    title: 'Form photo under 50 KB',
    detail: '3.5 × 4.5 crop, JPEG, 350 × 450',
    cropRatio: '7:9',
    settings: { format: 'jpeg', sizeMode: 'target', targetKB: 48, resize: { ...DEFAULT_SETTINGS.resize, mode: 'exact', width: 350, height: 450 } },
  },
  {
    id: 'signature',
    title: 'Signature under 20 KB',
    detail: '7:3 crop, JPEG, 280 × 120',
    cropRatio: '7:3',
    settings: { format: 'jpeg', sizeMode: 'target', targetKB: 19, resize: { ...DEFAULT_SETTINGS.resize, mode: 'exact', width: 280, height: 120 } },
  },
  {
    id: 'instagram',
    title: 'Instagram post',
    detail: 'Square crop, 1080 × 1080, JPEG',
    cropRatio: '1:1',
    settings: { format: 'jpeg', quality: 88, sizeMode: 'quality', resize: { ...DEFAULT_SETTINGS.resize, mode: 'exact', width: 1080, height: 1080 } },
  },
  {
    id: 'screenshot',
    title: 'Screenshot to share',
    detail: 'Window frame on a gradient, WebP',
    cropRatio: null,
    tool: 'frame',
    settings: { format: 'webp', quality: 90, sizeMode: 'quality', frame: { ...DEFAULT_SETTINGS.frame, enabled: true } },
  },
  {
    id: 'heic',
    title: 'iPhone photos to JPEG',
    detail: 'HEIC in, JPEG out, full size',
    cropRatio: null,
    settings: { format: 'jpeg', quality: 90, sizeMode: 'quality', resize: { ...DEFAULT_SETTINGS.resize, mode: 'none' } },
  },
];

export const RESIZE_CHIPS = [
  { label: '1920 wide', mode: 'width' as const, width: 1920, height: 1920 },
  { label: '1280 wide', mode: 'width' as const, width: 1280, height: 1280 },
  { label: '800 wide', mode: 'width' as const, width: 800, height: 800 },
  { label: '1080 × 1080', mode: 'exact' as const, width: 1080, height: 1080 },
  { label: '1200 × 627 LinkedIn', mode: 'exact' as const, width: 1200, height: 627 },
  { label: '1280 × 720 YouTube', mode: 'exact' as const, width: 1280, height: 720 },
];

export const TARGET_CHIPS = [20, 50, 100, 200, 500, 1024];
