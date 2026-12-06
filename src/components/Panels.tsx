'use client';

import { FlipHorizontal2, FlipVertical2, MapPin, RotateCcw, RotateCw, ShieldCheck } from 'lucide-react';
import { FORMAT_LABEL, formatBytes, resolveFormat, supportsTransparency } from '@/lib/format';
import { orientedSize, targetSize } from '@/lib/geometry';
import { CROP_RATIOS, RESIZE_CHIPS, TARGET_CHIPS } from '@/lib/presets';
import type { OutputFormat, ResizeMode, Settings } from '@/lib/types';
import type { Studio } from '@/lib/useStudio';
import { Chip, Chips, NumberField, PanelSection, Segmented, Toggle } from './ui';
import { FramePanel, PresetsPanel, RedactPanel, WatermarkPanel } from './PanelsMore';
import { DevPanel, PdfPanel, SheetPanel } from './PanelsMake';

export function ToolPanel({ studio }: { studio: Studio }) {
  switch (studio.tool) {
    case 'compress':
      return <CompressPanel studio={studio} />;
    case 'resize':
      return <ResizePanel studio={studio} />;
    case 'crop':
      return <CropPanel studio={studio} />;
    case 'convert':
      return <ConvertPanel studio={studio} />;
    case 'rotate':
      return <RotatePanel studio={studio} />;
    case 'privacy':
      return <PrivacyPanel studio={studio} />;
    case 'redact':
      return <RedactPanel studio={studio} />;
    case 'watermark':
      return <WatermarkPanel studio={studio} />;
    case 'frame':
      return <FramePanel studio={studio} />;
    case 'presets':
      return <PresetsPanel studio={studio} />;
    case 'pdf':
      return <PdfPanel studio={studio} />;
    case 'sheet':
      return <SheetPanel studio={studio} />;
    case 'dev':
      return <DevPanel studio={studio} />;
  }
}

function CompressPanel({ studio }: { studio: Studio }) {
  const { settings, updateSettings, selected } = studio;
  const format = selected ? resolveFormat(settings.format, selected.sourceFormat) : resolveFormat(settings.format, 'jpeg');
  const losslessPng = format === 'png' && settings.pngColors === 0;

  return (
    <>
      <PanelSection title="Compress by">
        <Segmented<Settings['sizeMode']>
          label="Compression mode"
          value={settings.sizeMode}
          onChange={(sizeMode) => updateSettings({ sizeMode })}
          options={[
            { value: 'quality', label: 'Quality' },
            { value: 'target', label: 'Target size' },
          ]}
        />
      </PanelSection>

      {settings.sizeMode === 'quality' ? (
        format === 'png' ? (
          <PanelSection
            title="PNG colours"
            hint={losslessPng ? 'PNG keeps every pixel, so savings are small. Reduce colours, or switch to WebP in Convert for much smaller files.' : 'Fewer colours means a smaller file. 256 is invisible on most screenshots and graphics.'}
          >
            <Chips label="Colour count">
              {[0, 256, 128, 64].map((n) => (
                <Chip key={n} active={settings.pngColors === n} onClick={() => updateSettings({ pngColors: n })}>
                  {n === 0 ? 'Lossless' : `${n} colours`}
                </Chip>
              ))}
            </Chips>
          </PanelSection>
        ) : (
          <PanelSection title="Quality" hint="Around 75–85 looks the same as the original to most people.">
            <div className="slider">
              <input
                type="range"
                min={1}
                max={100}
                value={settings.quality}
                onChange={(e) => updateSettings({ quality: Number(e.target.value) })}
                aria-label="Quality"
              />
              <output className="slider-value">{settings.quality}</output>
            </div>
            <div className="slider-scale" aria-hidden="true">
              <span>Smallest</span>
              <span>Best</span>
            </div>
          </PanelSection>
        )
      ) : (
        <PanelSection
          title="Make each image under"
          hint="Finds the best quality that fits. If it can't fit even at the lowest quality, the image is made smaller too."
        >
          <NumberField label="Target size" value={settings.targetKB} min={5} max={50000} suffix="KB" onChange={(targetKB) => updateSettings({ targetKB })} />
          <Chips label="Common limits">
            {TARGET_CHIPS.map((kb) => (
              <Chip key={kb} active={settings.targetKB === kb} onClick={() => updateSettings({ targetKB: kb })}>
                {kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}
              </Chip>
            ))}
          </Chips>
        </PanelSection>
      )}
    </>
  );
}

const RESIZE_MODES: { value: ResizeMode; label: string }[] = [
  { value: 'none', label: 'Original' },
  { value: 'percent', label: 'Percent' },
  { value: 'width', label: 'Width' },
  { value: 'height', label: 'Height' },
  { value: 'fit', label: 'Fit in box' },
  { value: 'exact', label: 'Exact' },
];

function ResizePanel({ studio }: { studio: Studio }) {
  const { settings, updateSettings, selected } = studio;
  const r = settings.resize;
  const set = (patch: Partial<Settings['resize']>) => updateSettings({ resize: { ...r, ...patch } });
  const oriented = selected?.width ? orientedSize(selected.width, selected.height, selected.crop, settings.rotate) : null;
  const result = oriented ? targetSize(oriented.width, oriented.height, r) : null;

  return (
    <>
      <PanelSection title="Resize by">
        <Segmented<ResizeMode> label="Resize mode" value={r.mode} onChange={(mode) => set({ mode })} options={RESIZE_MODES} />
      </PanelSection>

      {r.mode === 'percent' && (
        <PanelSection title="Scale">
          <div className="slider">
            <input type="range" min={5} max={100} value={r.percent} onChange={(e) => set({ percent: Number(e.target.value) })} aria-label="Scale percent" />
            <output className="slider-value">{r.percent}%</output>
          </div>
        </PanelSection>
      )}

      {(r.mode === 'width' || r.mode === 'height' || r.mode === 'fit' || r.mode === 'exact') && (
        <PanelSection
          title={r.mode === 'fit' ? 'Fit inside' : r.mode === 'exact' ? 'Exact size' : 'New size'}
          hint={r.mode === 'exact' ? 'Exact sizes can stretch the image. Crop to the same shape first to avoid that.' : 'The other side follows to keep the shape.'}
        >
          <div className="pair">
            {r.mode !== 'height' && <NumberField label="Width" value={r.width} suffix="px" onChange={(width) => set({ width })} />}
            {r.mode !== 'width' && <NumberField label="Height" value={r.height} suffix="px" onChange={(height) => set({ height })} />}
          </div>
        </PanelSection>
      )}

      <PanelSection title="Presets">
        <Chips label="Size presets">
          {RESIZE_CHIPS.map((c) => (
            <Chip
              key={c.label}
              active={r.mode === c.mode && r.width === c.width && (c.mode !== 'exact' || r.height === c.height)}
              onClick={() => set({ mode: c.mode, width: c.width, height: c.height })}
            >
              {c.label}
            </Chip>
          ))}
        </Chips>
      </PanelSection>

      {r.mode !== 'none' && r.mode !== 'exact' && (
        <Toggle checked={r.noUpscale} onChange={(noUpscale) => set({ noUpscale })}>
          Don&apos;t enlarge smaller images
        </Toggle>
      )}

      {oriented && result && (
        <p className="readout">
          {oriented.width} × {oriented.height} → <b>{result.width} × {result.height}</b> px
        </p>
      )}
    </>
  );
}

function CropPanel({ studio }: { studio: Studio }) {
  const { selected } = studio;
  return (
    <>
      <PanelSection title="Shape" hint="Picking a shape crops every image to it, centred. Then drag the box on each image to adjust.">
        <Chips label="Crop shape">
          {CROP_RATIOS.map((c) => (
            <Chip key={c.id} active={studio.cropRatioId === c.id} onClick={() => studio.applyCropRatio(c.id)}>
              {c.label}
            </Chip>
          ))}
        </Chips>
      </PanelSection>
      {selected?.crop && (
        <>
          <p className="readout">
            Crop <b>{selected.crop.width} × {selected.crop.height}</b> at {selected.crop.x}, {selected.crop.y}
          </p>
          <button type="button" className="btn btn-quiet" onClick={() => studio.setCrop(selected.id, null)}>
            Reset this image&apos;s crop
          </button>
        </>
      )}
    </>
  );
}

const FORMATS: { value: OutputFormat; label: string; note: string }[] = [
  { value: 'original', label: 'Keep format', note: 'Same type as each file' },
  { value: 'jpeg', label: 'JPEG', note: 'Opens everywhere. Photos.' },
  { value: 'webp', label: 'WebP', note: 'Much smaller. All modern browsers.' },
  { value: 'avif', label: 'AVIF', note: 'Smallest. Slower to save.' },
  { value: 'png', label: 'PNG', note: 'Lossless. Screenshots, logos.' },
];

function ConvertPanel({ studio }: { studio: Studio }) {
  const { settings, updateSettings, selected } = studio;
  const format = resolveFormat(settings.format, selected?.sourceFormat ?? 'jpeg');
  return (
    <>
      <PanelSection title="Save as">
        <div className="formats" role="radiogroup" aria-label="Output format">
          {FORMATS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={settings.format === f.value}
              className={`format${settings.format === f.value ? ' is-on' : ''}`}
              onClick={() => updateSettings({ format: f.value })}
            >
              <b>{f.label}</b>
              <span>{f.note}</span>
            </button>
          ))}
        </div>
      </PanelSection>

      {!supportsTransparency(format) && (
        <PanelSection title="Transparent areas become">
          <div className="colorrow">
            {['#ffffff', '#000000'].map((c) => (
              <Chip key={c} active={settings.background === c} onClick={() => updateSettings({ background: c })}>
                <span className="swatch" style={{ background: c }} /> {c === '#ffffff' ? 'White' : 'Black'}
              </Chip>
            ))}
            <label className="chip">
              <input type="color" value={settings.background} onChange={(e) => updateSettings({ background: e.target.value })} aria-label="Custom background colour" />
              Custom
            </label>
          </div>
        </PanelSection>
      )}

      <PanelSection title="File names" hint={<>Use {'{name}'}, {'{n}'} for a number, {'{w}'} and {'{h}'} for size.</>}>
        <label className="textfield">
          <span className="sr-only">Name pattern</span>
          <input
            value={settings.rename.pattern}
            onChange={(e) => updateSettings({ rename: { pattern: e.target.value } })}
            spellCheck={false}
          />
        </label>
        <Chips label="Name presets">
          {['{name}', '{name}-{w}x{h}', 'image-{n}'].map((p) => (
            <Chip key={p} active={settings.rename.pattern === p} onClick={() => updateSettings({ rename: { pattern: p } })}>
              {p}
            </Chip>
          ))}
        </Chips>
      </PanelSection>
      <p className="readout">Saving as <b>{FORMAT_LABEL[format]}</b></p>
    </>
  );
}

function RotatePanel({ studio }: { studio: Studio }) {
  const { settings, updateSettings } = studio;
  const turn = (delta: number) => updateSettings({ rotate: (((settings.rotate + delta) % 360) + 360) % 360 as Settings['rotate'] });
  return (
    <>
      <PanelSection title="Rotate" hint="Applies to every image in the list.">
        <div className="iconrow">
          <button type="button" className="btn btn-line" onClick={() => turn(-90)}><RotateCcw size={18} /> Left</button>
          <button type="button" className="btn btn-line" onClick={() => turn(90)}><RotateCw size={18} /> Right</button>
        </div>
      </PanelSection>
      <PanelSection title="Flip">
        <div className="iconrow">
          <button type="button" className={`btn btn-line${settings.flipH ? ' is-on' : ''}`} aria-pressed={settings.flipH} onClick={() => updateSettings({ flipH: !settings.flipH })}>
            <FlipHorizontal2 size={18} /> Mirror
          </button>
          <button type="button" className={`btn btn-line${settings.flipV ? ' is-on' : ''}`} aria-pressed={settings.flipV} onClick={() => updateSettings({ flipV: !settings.flipV })}>
            <FlipVertical2 size={18} /> Upside down
          </button>
        </div>
      </PanelSection>
      {(settings.rotate !== 0 || settings.flipH || settings.flipV) && (
        <button type="button" className="btn btn-quiet" onClick={() => updateSettings({ rotate: 0, flipH: false, flipV: false })}>
          Reset rotation and flips
        </button>
      )}
      <p className="readout">Turned <b>{settings.rotate}°</b>{settings.flipH ? ', mirrored' : ''}{settings.flipV ? ', upside down' : ''}</p>
    </>
  );
}

function PrivacyPanel({ studio }: { studio: Studio }) {
  const { selected, items } = studio;
  const withGps = items.filter((i) => i.exif?.gps).length;
  const exif = selected?.exif;
  return (
    <>
      <div className="assure">
        <ShieldCheck size={20} aria-hidden="true" />
        <p>
          Every image you save here has its hidden details removed, including location. And your files never leave this
          device: everything runs in your browser.
        </p>
      </div>
      {withGps > 0 && (
        <p className="warn">
          <MapPin size={16} aria-hidden="true" /> {withGps} of your images {withGps === 1 ? 'has' : 'have'} a GPS location. It will be removed on save.
        </p>
      )}
      <PanelSection title={selected ? `Hidden in ${selected.name}` : 'Hidden details'}>
        {!exif || !exif.hasAny ? (
          <p className="muted">No hidden details found in this image.</p>
        ) : (
          <dl className="exif">
            {exif.camera && <><dt>Camera</dt><dd>{exif.camera}</dd></>}
            {exif.lens && <><dt>Lens</dt><dd>{exif.lens}</dd></>}
            {exif.taken && <><dt>Taken</dt><dd>{exif.taken}</dd></>}
            {exif.software && <><dt>Software</dt><dd>{exif.software}</dd></>}
            {exif.gps && (
              <>
                <dt>Location</dt>
                <dd className="is-bad">
                  {exif.gps.latitude.toFixed(4)}, {exif.gps.longitude.toFixed(4)}
                </dd>
              </>
            )}
            <dt>Fields</dt>
            <dd>{exif.fields} in total, all removed on save</dd>
          </dl>
        )}
      </PanelSection>
    </>
  );
}

export function ExportBox({ studio }: { studio: Studio }) {
  const { selected, items, exporting } = studio;
  const out = selected?.output;
  const saved = selected && out ? 1 - out.blob.size / selected.size : 0;
  const ready = items.filter((i) => i.width > 0).length;

  return (
    <div className="export">
      {selected && (
        <div className="export-stats" aria-live="polite">
          {out ? (
            <>
              <p className="export-sizes">
                {formatBytes(selected.size)} <span aria-hidden="true">→</span> <b>{formatBytes(out.blob.size)}</b>
              </p>
              <p className={`export-delta${saved < 0 ? ' is-bad' : ''}`}>
                {saved >= 0 ? `${Math.round(saved * 100)}% smaller` : `${Math.round(-saved * 100)}% larger`}
                {' · '}
                {out.width} × {out.height} · {FORMAT_LABEL[out.format]}
                {out.quality !== null && studio.settings.sizeMode === 'target' ? ` · quality ${out.quality}` : ''}
              </p>
              {out.missedTarget && <p className="export-warn">Couldn&apos;t get under {studio.settings.targetKB} KB. This is the smallest it gets.</p>}
              {selected.status === 'error' && selected.error && <p className="export-warn">{selected.error}</p>}
            </>
          ) : selected.error ? (
            <p className="export-warn">{selected.error}</p>
          ) : (
            <p className="muted">Working out the size…</p>
          )}
        </div>
      )}
      <div className="export-actions">
        {selected?.output && items.length > 1 && (
          <button type="button" className="btn btn-line" onClick={() => studio.downloadOne(selected.id)}>
            This image
          </button>
        )}
        <button type="button" className="btn btn-ink" onClick={studio.exportAll} disabled={!ready || Boolean(exporting)}>
          {exporting
            ? `Saving ${exporting.done} of ${exporting.total}…`
            : ready > 1
              ? `Download all ${ready} (ZIP)`
              : 'Download'}
        </button>
      </div>
    </div>
  );
}
