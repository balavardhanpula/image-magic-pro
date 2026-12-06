'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, FileDown, FileUp, Package } from 'lucide-react';
import {
  blobToDataUrl,
  buildFaviconZip,
  faviconPreview,
  paletteAsCss,
  paletteOf,
  type FaviconOptions,
  type Swatch,
} from '@/lib/devtools';
import { formatBytes } from '@/lib/format';
import type { PageMargin, PageSize } from '@/lib/pdf';
import { PAPER_SIZES, PHOTO_SIZES, paperFor } from '@/lib/sheet';
import type { Studio } from '@/lib/useStudio';
import { Chip, Chips, PanelSection, Segmented, Toggle } from './ui';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ───────────── PDF ───────────── */

export function PdfPanel({ studio }: { studio: Studio }) {
  const { items, pdfOptions, updatePdfOptions, busy } = studio;
  const ready = items.filter((i) => i.width > 0);
  const pickRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <PanelSection title="Turn your images into a PDF" hint="One image per page, with every edit applied. JPEG quality follows the Compress tool.">
        <Segmented<PageSize>
          label="Page size"
          value={pdfOptions.pageSize}
          onChange={(pageSize) => updatePdfOptions({ pageSize })}
          options={[
            { value: 'a4', label: 'A4' },
            { value: 'letter', label: 'Letter' },
            { value: 'fit', label: 'Image size' },
          ]}
        />
        <div style={{ marginTop: 8 }}>
          <Segmented<PageMargin>
            label="Margin"
            value={pdfOptions.margin}
            onChange={(margin) => updatePdfOptions({ margin })}
            options={[
              { value: 'none', label: 'No margin' },
              { value: 'small', label: 'Small' },
              { value: 'normal', label: 'Normal' },
            ]}
          />
        </div>
      </PanelSection>

      <PanelSection title={`Page order (${ready.length})`}>
        <ol className="page-list">
          {items.map((it, i) => (
            <li key={it.id}>
              <span className="page-n">{i + 1}</span>
              <span className="page-name">{it.name}</span>
              <button type="button" className="icon-btn is-sm" aria-label={`Move ${it.name} up`} disabled={i === 0} onClick={() => studio.moveItem(it.id, -1)}>
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                className="icon-btn is-sm"
                aria-label={`Move ${it.name} down`}
                disabled={i === items.length - 1}
                onClick={() => studio.moveItem(it.id, 1)}
              >
                <ArrowDown size={15} />
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="btn btn-ink btn-block" onClick={studio.exportPdf} disabled={!ready.length || Boolean(busy)} style={{ marginTop: 12 }}>
          <FileDown size={17} /> Download PDF
        </button>
      </PanelSection>

      <PanelSection title="PDF to images" hint="Each page becomes an image you can crop, compress or convert like any other. Up to 100 pages.">
        <input
          ref={pickRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            if (e.target.files?.length) studio.addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn btn-line btn-sm" onClick={() => pickRef.current?.click()} disabled={Boolean(busy)}>
          <FileUp size={16} /> Open a PDF
        </button>
      </PanelSection>
    </>
  );
}

/* ───────────── Passport photo sheet ───────────── */

export function SheetPanel({ studio }: { studio: Studio }) {
  const { sheet, updateSheet, busy, selected } = studio;
  const info = paperFor(sheet);
  const count = info.layout.slots.length;
  const shapeMatches = studio.cropRatioId === info.size.cropRatio;
  return (
    <>
      <PanelSection title="Photo size">
        <Chips label="Photo size">
          {PHOTO_SIZES.map((p) => (
            <Chip key={p.id} active={sheet.photo === p.id} onClick={() => updateSheet({ photo: p.id })}>
              {p.label}
            </Chip>
          ))}
        </Chips>
        {!shapeMatches && (
          <div className="note">
            <p>Your photo is cropped from the centre to fit. To choose the crop yourself, set the matching shape.</p>
            <button
              type="button"
              className="btn btn-line btn-sm"
              onClick={() => {
                studio.applyCropRatio(info.size.cropRatio);
                studio.setTool('crop');
              }}
            >
              Crop to {info.size.label}
            </button>
          </div>
        )}
      </PanelSection>
      <PanelSection title="Print on">
        <Segmented<string>
          label="Paper"
          value={sheet.paper}
          onChange={(paper) => updateSheet({ paper })}
          options={PAPER_SIZES.map((p) => ({ value: p.id, label: p.label.replace(' photo', '').replace(' paper', '') }))}
        />
      </PanelSection>
      <PanelSection title="How many">
        <Chips label="Number of photos">
          {[0, 2, 4, 6, 8].map((n) => (
            <Chip key={n} active={sheet.count === n} onClick={() => updateSheet({ count: n })}>
              {n === 0 ? `Fill the sheet (${info.layout.cols * info.layout.rows})` : n}
            </Chip>
          ))}
        </Chips>
        <Toggle checked={sheet.cutLines} onChange={(cutLines) => updateSheet({ cutLines })}>
          Cutting guides
        </Toggle>
      </PanelSection>
      <p className="readout">
        <b>{count}</b> photo{count === 1 ? '' : 's'} of {info.size.label} on {info.paper.label}, 300 dpi
      </p>
      <div className="stack-actions">
        <button type="button" className="btn btn-ink" onClick={() => studio.exportSheet('jpeg')} disabled={!selected?.width || Boolean(busy)}>
          <Download size={16} /> JPEG for a photo shop
        </button>
        <button type="button" className="btn btn-line" onClick={() => studio.exportSheet('pdf')} disabled={!selected?.width || Boolean(busy)}>
          <FileDown size={16} /> PDF to print at home
        </button>
      </div>
      <p className="hint">Printing the PDF yourself? Choose “Actual size” or 100%, not “Fit to page”, so the photos come out the right size.</p>
    </>
  );
}

/* ───────────── Developer tools ───────────── */

export function DevPanel({ studio }: { studio: Studio }) {
  const { selected, settings, renderEdited } = studio;
  const [palette, setPalette] = useState<Swatch[]>([]);
  const [icons, setIcons] = useState<string[]>([]);
  const [fav, setFav] = useState<FaviconOptions>({ name: '', background: null, padding: 0 });
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const editKey = useMemo(
    () => (selected ? JSON.stringify([selected.id, selected.crop, selected.redactions, settings.rotate, settings.flipH, settings.flipV, settings.watermark, settings.frame]) : ''),
    [selected, settings],
  );

  // Palette and icon previews follow the edited image.
  useEffect(() => {
    if (!selected?.width) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const canvas = await renderEdited(selected, null);
      if (cancelled) return;
      setPalette(paletteOf(canvas, 6));
      setIcons([16, 32, 64].map((size) => faviconPreview(canvas, size, fav)));
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editKey, fav]);

  const out = selected?.output;
  useEffect(() => {
    let cancelled = false;
    if (!out) {
      setDataUrl(null);
      return;
    }
    blobToDataUrl(out.blob).then((d) => !cancelled && setDataUrl(d));
    return () => {
      cancelled = true;
    };
  }, [out]);

  async function copy(text: string, what: string) {
    studio.setNotice((await copyText(text)) ? `Copied ${what}.` : "Couldn't copy. Your browser blocked it.");
  }

  async function downloadFavicons() {
    if (!selected) return;
    try {
      studio.setBusy('Making favicons…');
      const canvas = await renderEdited(selected, null);
      saveBlob(await buildFaviconZip(canvas, fav), 'favicons.zip');
    } catch (err) {
      studio.setNotice(`Favicons couldn't be made: ${(err as Error).message}`);
    } finally {
      studio.setBusy(null);
    }
  }

  const square = selected ? Math.abs(selected.width / selected.height - 1) < 0.02 || studio.cropRatioId === '1:1' : true;

  return (
    <>
      <PanelSection title="Favicon pack" hint="ICO, PNG sizes, Apple and Android icons, the web manifest and the HTML to paste into your page.">
        <div className="icon-previews" aria-label="Icon previews">
          {icons.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt="" width={[16, 32, 64][i]} height={[16, 32, 64][i]} />
          ))}
        </div>
        {!square && <p className="hint">Not square, so it&apos;s fitted inside. Crop to Square 1:1 for edge-to-edge icons.</p>}
        <label className="textfield" style={{ marginTop: 10, display: 'block' }}>
          <span className="sr-only">Site name</span>
          <input type="text" value={fav.name} maxLength={40} placeholder="Site name (for the manifest)" onChange={(e) => setFav({ ...fav, name: e.target.value })} />
        </label>
        <Chips label="Icon background">
          <Chip active={fav.background === null} onClick={() => setFav({ ...fav, background: null })}>Transparent</Chip>
          <Chip active={fav.background === '#ffffff'} onClick={() => setFav({ ...fav, background: '#ffffff' })}>White</Chip>
          <Chip active={fav.background === '#17171b'} onClick={() => setFav({ ...fav, background: '#17171b' })}>Dark</Chip>
        </Chips>
        <Chips label="Icon padding">
          {[
            [0, 'Edge to edge'],
            [0.06, 'Small padding'],
            [0.12, 'More padding'],
          ].map(([v, label]) => (
            <Chip key={label as string} active={fav.padding === v} onClick={() => setFav({ ...fav, padding: v as number })}>
              {label}
            </Chip>
          ))}
        </Chips>
        <button type="button" className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={downloadFavicons} disabled={!selected?.width || Boolean(studio.busy)}>
          <Package size={16} /> Download favicon pack
        </button>
      </PanelSection>

      <PanelSection title="Colour palette" hint="Tap a colour to copy its hex code.">
        <div className="palette">
          {palette.map((s) => (
            <button key={s.hex} type="button" className="palette-swatch" onClick={() => copy(s.hex, s.hex)}>
              <span style={{ background: s.hex }} />
              <b>{s.hex}</b>
              <small>{Math.round(s.share * 100)}%</small>
            </button>
          ))}
        </div>
        {palette.length > 0 && (
          <button type="button" className="btn btn-line btn-sm" style={{ marginTop: 10 }} onClick={() => copy(paletteAsCss(palette), 'CSS variables')}>
            <Copy size={15} /> Copy as CSS variables
          </button>
        )}
      </PanelSection>

      <PanelSection
        title="Base64"
        hint={
          out && out.blob.size > 10 * 1024
            ? `This is ${formatBytes(out.blob.size)}. Inlining images over about 10 KB usually makes pages slower than a normal file. Compress it more, or use it as a file.`
            : 'The output as text, to inline in HTML, CSS or JSON. Uses the format and size from the other tools.'
        }
      >
        {dataUrl ? (
          <>
            <p className="b64-preview" title="Base64 preview">
              {dataUrl.slice(0, 120)}…
            </p>
            <p className="hint" style={{ marginTop: 6 }}>{formatBytes(dataUrl.length)} of text</p>
            <div className="iconrow" style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-line btn-sm" onClick={() => copy(dataUrl, 'the data URL')}>
                <Copy size={15} /> Data URL
              </button>
              <button type="button" className="btn btn-line btn-sm" onClick={() => copy(`<img src="${dataUrl}" alt="">`, 'the <img> tag')}>
                &lt;img&gt;
              </button>
              <button type="button" className="btn btn-line btn-sm" onClick={() => copy(`background-image: url("${dataUrl}");`, 'the CSS')}>
                CSS
              </button>
            </div>
          </>
        ) : (
          <p className="readout">Working…</p>
        )}
      </PanelSection>
    </>
  );
}
