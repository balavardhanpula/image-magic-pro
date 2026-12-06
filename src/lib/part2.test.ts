import { describe, expect, it } from 'vitest';
import { anchorPoint, frameLayout } from './effects';
import { describeSettings, normalizeSettings, presetsFromText } from './presetStore';
import { DEFAULT_SETTINGS } from './types';

const frame = { ...DEFAULT_SETTINGS.frame, enabled: true };

describe('frameLayout', () => {
  it('adds padding on every side and room for the window bar', () => {
    const L = frameLayout(1000, 600, { ...frame, padding: 10, chrome: 'mac', aspect: 'auto' });
    expect(L.bar).toBe(42);
    expect(L.width).toBe(1000 + 200);
    expect(L.height).toBe(600 + 42 + 200);
    expect(L.card).toEqual({ x: 100, y: 100, width: 1000, height: 642 });
  });

  it('grows to the chosen shape and keeps the card centred', () => {
    const L = frameLayout(1000, 1000, { ...frame, padding: 0, chrome: 'none', aspect: '16:9' });
    expect(L.width / L.height).toBeCloseTo(16 / 9, 2);
    expect(L.card.x).toBe(Math.round((L.width - 1000) / 2));
    expect(L.card.y).toBe(0);
  });

  it('has no bar without window chrome', () => {
    expect(frameLayout(500, 500, { ...frame, chrome: 'none' }).bar).toBe(0);
  });
});

describe('anchorPoint', () => {
  it('places boxes in corners and the centre', () => {
    expect(anchorPoint('tl', 100, 100, 10, 10, 5)).toEqual({ x: 5, y: 5 });
    expect(anchorPoint('br', 100, 100, 10, 10, 5)).toEqual({ x: 85, y: 85 });
    expect(anchorPoint('mc', 100, 100, 10, 10, 5)).toEqual({ x: 45, y: 45 });
  });
});

describe('presets', () => {
  it('fills missing and broken settings with defaults', () => {
    const s = normalizeSettings({ format: 'gif', quality: 500, watermark: { text: 'Hi' } });
    expect(s.format).toBe(DEFAULT_SETTINGS.format);
    expect(s.quality).toBe(100);
    expect(s.watermark.text).toBe('Hi');
    expect(s.watermark.opacity).toBe(DEFAULT_SETTINGS.watermark.opacity);
    expect(s.frame).toEqual(DEFAULT_SETTINGS.frame);
  });

  it('rejects files that are not presets', () => {
    expect(() => presetsFromText('not json')).toThrow("isn't a presets file");
    expect(() => presetsFromText('{"kind":"other"}')).toThrow("isn't a presets file");
  });

  it('reads a valid presets file', () => {
    const text = JSON.stringify({ kind: 'image-magic-pro-presets', version: 1, presets: [{ name: 'Blog', settings: { format: 'avif' }, cropRatio: '1:1' }] });
    const [p] = presetsFromText(text);
    expect(p.name).toBe('Blog');
    expect(p.settings.format).toBe('avif');
    expect(p.cropRatio).toBe('1:1');
  });

  it('describes a preset in plain words', () => {
    const s = normalizeSettings({ format: 'jpeg', sizeMode: 'target', targetKB: 48, resize: { mode: 'exact', width: 350, height: 450 } });
    expect(describeSettings(s, '7:9')).toBe('JPEG, under 48 KB, 350 × 450, form photo 3.5×4.5 crop');
  });
});
