'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, Trash2, Upload } from 'lucide-react';
import { FRAME_BACKGROUNDS } from '@/lib/effects';
import { resolveFormat } from '@/lib/format';
import { logoDataUrl, registerLogo } from '@/lib/logo';
import { QUICK_STARTS } from '@/lib/presets';
import {
  describeSettings,
  loadPresets,
  presetsFromText,
  presetsToFile,
  storePresets,
  type SavedPreset,
} from '@/lib/presetStore';
import type { Anchor, FrameSettings, RedactStyle } from '@/lib/types';
import type { Studio } from '@/lib/useStudio';
import { Chip, Chips, PanelSection, Segmented, Slider, Toggle } from './ui';

/* ───────────── Redact ───────────── */

const REDACT_STYLES: { value: RedactStyle; label: string }[] = [
  { value: 'blur', label: 'Blur' },
  { value: 'pixelate', label: 'Pixelate' },
  { value: 'solid', label: 'Solid box' },
];

export function RedactPanel({ studio }: { studio: Studio }) {
  const { selected, redactStyle, chooseRedactStyle, setRedactions, activeRedaction, setActiveRedaction } = studio;
  const count = selected?.redactions.length ?? 0;
  const hasActive = !!selected?.redactions.some((r) => r.id === activeRedaction);
  return (
    <>
      <PanelSection
        title={hasActive ? 'Selected box hides with' : 'Hide with'}
        hint={
          redactStyle === 'solid'
            ? 'Safest choice for passwords, card numbers and ID numbers: nothing underneath survives.'
            : 'Good for faces and number plates. For passwords and ID numbers, use a solid box.'
        }
      >
        <Segmented<RedactStyle> label="Redaction style" value={redactStyle} onChange={chooseRedactStyle} options={REDACT_STYLES} />
      </PanelSection>
      <PanelSection
        title="On this image"
        hint="Drag on the image to add a box. Select a box to move it, resize it from its corner, or press Delete to remove it. Boxes apply only to this image."
      >
        {count ? (
          <div className="rowline">
            <span>
              <b>{count}</b> {count === 1 ? 'box' : 'boxes'}
            </span>
            <button
              type="button"
              className="link"
              onClick={() => {
                if (!selected) return;
                setRedactions(selected.id, []);
                if (activeRedaction) setActiveRedaction(null);
              }}
            >
              Remove all
            </button>
          </div>
        ) : (
          <p className="readout">No boxes yet.</p>
        )}
      </PanelSection>
    </>
  );
}

/* ───────────── Watermark ───────────── */

const ANCHORS: { value: Anchor; label: string }[] = [
  { value: 'tl', label: 'Top left' },
  { value: 'tc', label: 'Top centre' },
  { value: 'tr', label: 'Top right' },
  { value: 'ml', label: 'Middle left' },
  { value: 'mc', label: 'Centre' },
  { value: 'mr', label: 'Middle right' },
  { value: 'bl', label: 'Bottom left' },
  { value: 'bc', label: 'Bottom centre' },
  { value: 'br', label: 'Bottom right' },
];

const INK_COLOURS = ['#ffffff', '#17171b', '#d3246b', '#0b7fae'];

export function WatermarkPanel({ studio }: { studio: Studio }) {
  const w = studio.settings.watermark;
  const update = studio.updateWatermark;
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);

  async function pickLogo(file: File) {
    setLoading(true);
    try {
      const logoId = await registerLogo(file);
      update({ logoId, logoName: file.name, kind: 'logo', enabled: true, size: w.kind === 'logo' ? w.size : 15 });
    } catch {
      studio.setNotice("That logo couldn't be opened. Try a PNG or SVG.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Toggle checked={w.enabled} onChange={(enabled) => update({ enabled })}>
        Add a watermark to every image
      </Toggle>
      <div>
        <PanelSection title="Type">
          <Segmented<'text' | 'logo'>
            label="Watermark type"
            value={w.kind}
            onChange={(kind) => update({ kind, size: kind === 'logo' ? 15 : 4, enabled: true })}
            options={[
              { value: 'text', label: 'Text' },
              { value: 'logo', label: 'Logo' },
            ]}
          />
        </PanelSection>

        {w.kind === 'text' ? (
          <PanelSection title="Text">
            <label className="textfield">
              <span className="sr-only">Watermark text</span>
              <input
                type="text"
                value={w.text}
                maxLength={80}
                placeholder="© Your name"
                onChange={(e) => update({ text: e.target.value, enabled: true })}
              />
            </label>
            <div className="colorrow" style={{ marginTop: 10 }}>
              {INK_COLOURS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip${w.color === c ? ' is-on' : ''}`}
                  onClick={() => update({ color: c, enabled: true })}
                  aria-label={`Colour ${c}`}
                >
                  <span className="swatch" style={{ background: c }} />
                </button>
              ))}
              <label className={`chip${INK_COLOURS.includes(w.color) ? '' : ' is-on'}`}>
                <input type="color" value={w.color} onChange={(e) => update({ color: e.target.value, enabled: true })} aria-label="Custom colour" />
                Custom
              </label>
            </div>
          </PanelSection>
        ) : (
          <PanelSection title="Logo" hint="PNG with a transparent background works best. It stays on this device.">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/svg+xml,image/webp,image/jpeg"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) pickLogo(f);
                e.target.value = '';
              }}
            />
            <div className="logo-pick">
              {w.logoId && logoDataUrl(w.logoId) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoDataUrl(w.logoId)!} alt="" />
              )}
              <button type="button" className="btn btn-line btn-sm" onClick={() => fileRef.current?.click()} disabled={loading}>
                <ImagePlus size={16} /> {w.logoId ? 'Change logo' : 'Choose logo'}
              </button>
            </div>
          </PanelSection>
        )}

        <PanelSection title="Position">
          <div className="anchor-grid" role="radiogroup" aria-label="Watermark position">
            {ANCHORS.map((a) => (
              <button
                key={a.value}
                type="button"
                role="radio"
                aria-checked={w.anchor === a.value}
                aria-label={a.label}
                title={a.label}
                className={w.anchor === a.value ? 'is-on' : undefined}
                onClick={() => update({ anchor: a.value, enabled: true })}
              >
                <i />
              </button>
            ))}
          </div>
          <Chips label="Repeat">
            <Chip active={w.anchor === 'tile'} onClick={() => update({ anchor: w.anchor === 'tile' ? 'br' : 'tile', enabled: true })}>
              Repeat across the image
            </Chip>
          </Chips>
        </PanelSection>

        <PanelSection title="Size">
          <Slider
            label="Watermark size"
            value={w.size}
            min={w.kind === 'logo' ? 5 : 2}
            max={w.kind === 'logo' ? 50 : 14}
            step={w.kind === 'logo' ? 1 : 0.5}
            suffix="%"
            onChange={(size) => update({ size, enabled: true })}
          />
        </PanelSection>
        <PanelSection title="Opacity">
          <Slider label="Watermark opacity" value={w.opacity} min={10} max={100} suffix="%" onChange={(opacity) => update({ opacity, enabled: true })} />
        </PanelSection>
      </div>
    </>
  );
}

/* ───────────── Screenshot frame ───────────── */

export function FramePanel({ studio }: { studio: Studio }) {
  const f = studio.settings.frame;
  const update = (patch: Partial<FrameSettings>) => studio.updateFrame({ ...patch, enabled: true });
  const custom = /^#/.test(f.background);
  const isPng = resolveFormat(studio.settings.format, studio.selected?.sourceFormat ?? 'jpeg') === 'png';
  return (
    <>
      <Toggle checked={f.enabled} onChange={(enabled) => studio.updateFrame({ enabled })}>
        Put images in a frame
      </Toggle>
      {f.enabled && isPng && (
        <div className="note">
          <p>Gradients make PNG files large. WebP keeps screenshots sharp at a fraction of the size.</p>
          <button type="button" className="btn btn-line btn-sm" onClick={() => studio.updateSettings({ format: 'webp', quality: 90 })}>
            Save as WebP
          </button>
        </div>
      )}
      <div>
        <PanelSection title="Background">
          <div className="bg-grid" role="radiogroup" aria-label="Background">
            {FRAME_BACKGROUNDS.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={f.background === b.id}
                className={`bg-swatch${f.background === b.id ? ' is-on' : ''}${b.id === 'none' ? ' is-clear' : ''}`}
                style={{ background: b.id === 'none' ? undefined : b.css }}
                onClick={() => update({ background: b.id })}
              >
                <span className="sr-only">{b.label}</span>
              </button>
            ))}
            <label className={`bg-swatch is-custom${custom ? ' is-on' : ''}`} style={custom ? { background: f.background } : undefined}>
              <input type="color" value={custom ? f.background : '#d3246b'} onChange={(e) => update({ background: e.target.value })} aria-label="Custom background colour" />
            </label>
          </div>
        </PanelSection>
        <PanelSection title="Window">
          <Segmented<FrameSettings['chrome']>
            label="Window style"
            value={f.chrome}
            onChange={(chrome) => update({ chrome })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'mac', label: 'App' },
              { value: 'browser', label: 'Browser' },
            ]}
          />
        </PanelSection>
        <PanelSection title="Space around">
          <Slider label="Padding" value={f.padding} min={0} max={20} suffix="%" onChange={(padding) => update({ padding })} />
        </PanelSection>
        <PanelSection title="Corners">
          <Segmented<string>
            label="Corner radius"
            value={String(f.radius)}
            onChange={(v) => update({ radius: Number(v) })}
            options={[
              { value: '0', label: 'Square' },
              { value: '1', label: 'Small' },
              { value: '2', label: 'Medium' },
              { value: '4', label: 'Large' },
            ]}
          />
        </PanelSection>
        <PanelSection title="Shadow">
          <Segmented<FrameSettings['shadow']>
            label="Shadow"
            value={f.shadow}
            onChange={(shadow) => update({ shadow })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'soft', label: 'Soft' },
              { value: 'strong', label: 'Strong' },
            ]}
          />
        </PanelSection>
        <PanelSection title="Shape" hint="Fixed shapes add background so the post fits the platform without cropping.">
          <Segmented<FrameSettings['aspect']>
            label="Output shape"
            value={f.aspect}
            onChange={(aspect) => update({ aspect })}
            options={[
              { value: 'auto', label: 'Fit' },
              { value: '16:9', label: '16:9' },
              { value: '1:1', label: '1:1' },
              { value: '4:5', label: '4:5' },
            ]}
          />
        </PanelSection>
      </div>
    </>
  );
}

/* ───────────── Presets ───────────── */

export function PresetsPanel({ studio }: { studio: Studio }) {
  const [presets, setPresets] = useState<SavedPreset[]>([]);
  const [name, setName] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => setPresets(loadPresets()), []);

  function persist(next: SavedPreset[]) {
    setPresets(next);
    if (!storePresets(next)) studio.setNotice("Your browser didn't let us save presets. Export them to a file instead.");
  }

  function save() {
    const label = name.trim();
    if (!label) return;
    const settings = studio.settings;
    const logo = settings.watermark.enabled && settings.watermark.kind === 'logo' ? logoDataUrl(settings.watermark.logoId) ?? undefined : undefined;
    const preset: SavedPreset = {
      id: `p-${Date.now().toString(36)}`,
      name: label,
      settings,
      cropRatio: studio.cropRatioId,
      logo,
      createdAt: Date.now(),
    };
    persist([preset, ...presets.filter((p) => p.name.toLowerCase() !== label.toLowerCase())]);
    setName('');
    studio.setNotice(`Saved “${label}”.`);
  }

  function exportFile() {
    const url = URL.createObjectURL(presetsToFile(presets));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'image-magic-pro-presets.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function importFile(file: File) {
    try {
      const incoming = presetsFromText(await file.text());
      const names = new Set(incoming.map((p) => p.name.toLowerCase()));
      persist([...incoming, ...presets.filter((p) => !names.has(p.name.toLowerCase()))]);
      studio.setNotice(`Added ${incoming.length} preset${incoming.length === 1 ? '' : 's'}.`);
    } catch (err) {
      studio.setNotice((err as Error).message);
    }
  }

  return (
    <>
      <PanelSection title="Save what you have now" hint={describeSettings(studio.settings, studio.cropRatioId)}>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label className="textfield">
            <span className="sr-only">Preset name</span>
            <input type="text" value={name} maxLength={60} placeholder="Name, e.g. Blog images" onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-ink btn-sm" disabled={!name.trim()}>
            Save
          </button>
        </form>
      </PanelSection>

      <PanelSection title="Your presets">
        {presets.length ? (
          <ul className="preset-list">
            {presets.map((p) => (
              <li key={p.id}>
                <button type="button" className="preset-apply" onClick={() => studio.applyPreset(p)}>
                  <b>{p.name}</b>
                  <span>{describeSettings(p.settings, p.cropRatio)}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Delete ${p.name}`}
                  onClick={() => persist(presets.filter((x) => x.id !== p.id))}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="readout">Nothing saved yet. Presets stay in this browser.</p>
        )}
        <div className="iconrow" style={{ marginTop: 12 }}>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importFile(f);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn btn-line btn-sm" onClick={() => importRef.current?.click()}>
            <Upload size={15} /> Import
          </button>
          <button type="button" className="btn btn-line btn-sm" onClick={exportFile} disabled={!presets.length}>
            <Download size={15} /> Export
          </button>
        </div>
      </PanelSection>

      <PanelSection title="Starting points">
        <ul className="preset-list">
          {QUICK_STARTS.map((qs) => (
            <li key={qs.id}>
              <button type="button" className="preset-apply" onClick={() => studio.quickStart(qs)}>
                <b>{qs.title}</b>
                <span>{qs.detail}</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-quiet" onClick={studio.resetSettings}>
          Reset everything to default
        </button>
      </PanelSection>
    </>
  );
}
