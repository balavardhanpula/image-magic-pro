'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, Download, Loader2, MapPin, Plus, X } from 'lucide-react';
import { FORMAT_LABEL, formatBytes } from '@/lib/format';
import type { Studio } from '@/lib/useStudio';

/** The size result, floating at the bottom of the stage. */
export function ResultPill({ studio }: { studio: Studio }) {
  const { selected, settings } = studio;
  if (!selected) return null;
  const out = selected.output;
  if (selected.status === 'error' && selected.error) {
    return (
      <p className="result is-bad" role="status">
        <AlertTriangle size={15} aria-hidden="true" /> {selected.error}
      </p>
    );
  }
  if (!out) {
    return (
      <p className="result is-wait" role="status">
        <Loader2 className="spin" size={15} aria-hidden="true" /> Working out the size…
      </p>
    );
  }
  const saved = 1 - out.blob.size / selected.size;
  return (
    <p className={`result${out.missedTarget ? ' is-warn' : ''}`} role="status" aria-live="polite">
      <span className="result-sizes">
        {formatBytes(selected.size)} <span aria-hidden="true">→</span> <b>{formatBytes(out.blob.size)}</b>
      </span>
      <span className="result-meta">
        {saved >= 0 ? `${Math.round(saved * 100)}% smaller` : `${Math.round(-saved * 100)}% larger`} · {out.width} × {out.height} · {FORMAT_LABEL[out.format]}
        {out.quality !== null && settings.sizeMode === 'target' ? ` · quality ${out.quality}` : ''}
      </span>
      {out.missedTarget && <span className="result-warn">Can&apos;t get under {settings.targetKB} KB at this size. Try a smaller size in Resize.</span>}
    </p>
  );
}

/** Phones: the same result as one short line at the top of the settings sheet. */
export function StatusLine({ studio }: { studio: Studio }) {
  const { selected, settings } = studio;
  if (!selected) return <p className="status" />;
  const out = selected.output;
  if (selected.status === 'error' && selected.error) {
    return (
      <p className="status is-bad" role="status">
        <AlertTriangle size={14} aria-hidden="true" /> <span>{selected.error}</span>
      </p>
    );
  }
  if (!out) {
    return (
      <p className="status" role="status">
        <Loader2 className="spin" size={14} aria-hidden="true" /> <span>Working out the size…</span>
      </p>
    );
  }
  const saved = 1 - out.blob.size / selected.size;
  return (
    <p className="status" role="status" aria-live="polite">
      <span>
        {formatBytes(selected.size)} → <b>{formatBytes(out.blob.size)}</b>
        <span className="status-meta" title={saved >= 0 ? `${Math.round(saved * 100)}% smaller` : `${Math.round(-saved * 100)}% larger`}>
          {' · '}
          {saved >= 0 ? `−${Math.round(saved * 100)}%` : `+${Math.round(-saved * 100)}%`}
        </span>
        {out.missedTarget && <span className="status-warn"> · over {settings.targetKB} KB</span>}
      </span>
    </p>
  );
}

/** Save the current image, or all of them as a ZIP. */
export function SaveButton({ studio }: { studio: Studio }) {
  const { items, selected, exporting } = studio;
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const ready = items.filter((i) => i.width > 0).length;
  const many = ready > 1;

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  const label = exporting ? `Saving ${exporting.done}/${exporting.total}` : 'Save';

  return (
    <div className="save" ref={wrap}>
      <button
        type="button"
        className="btn btn-accent"
        disabled={!ready || Boolean(exporting)}
        aria-haspopup={many ? 'menu' : undefined}
        aria-expanded={many ? open : undefined}
        onClick={() => (many ? setOpen((o) => !o) : studio.exportAll())}
      >
        {exporting ? <Loader2 className="spin" size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
        {label}
        {many && !exporting && <ChevronDown size={16} aria-hidden="true" />}
      </button>
      {open && (
        <div className="menu" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              studio.exportAll();
            }}
          >
            <b>All {ready} images</b>
            <span>One ZIP file</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!selected?.output}
            onClick={() => {
              setOpen(false);
              if (selected) studio.downloadOne(selected.id);
            }}
          >
            <b>This image only</b>
            <span>{selected?.output ? `${selected.output.name}, ${formatBytes(selected.output.blob.size)}` : 'Still working…'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Thumbnails of every image, with add and remove. */
export function Filmstrip({ studio, onAdd, compact = false }: { studio: Studio; onAdd: () => void; compact?: boolean }) {
  const { items, selected } = studio;
  const before = items.reduce((s, i) => s + i.size, 0);
  const outputs = items.filter((i) => i.output);
  const after = outputs.reduce((s, i) => s + (i.output?.blob.size ?? 0), 0);
  const allDone = outputs.length === items.length && items.length > 0;
  const listRef = useRef<HTMLUListElement>(null);

  // Keep the selected thumbnail in view.
  useEffect(() => {
    listRef.current?.querySelector('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected?.id]);

  return (
    <section className={`strip${compact ? ' is-compact' : ''}`} aria-label="Your images">
      {!compact && (
      <div className="strip-head">
        <p>
          <b>{items.length}</b> image{items.length === 1 ? '' : 's'}
          <span className="strip-total">
            {' '}
            · {formatBytes(before)}
            {allDone && (
              <>
                {' '}→ <b>{formatBytes(after)}</b>
              </>
            )}
          </span>
        </p>
        <button type="button" className="link" onClick={studio.clear}>
          Remove all
        </button>
      </div>
      )}
      <ul className="strip-list" ref={listRef}>
        {items.map((item) => {
          const active = item.id === selected?.id;
          return (
            <li key={item.id} className={active ? 'is-on' : undefined}>
              <button type="button" className="thumb" onClick={() => studio.select(item.id)} aria-current={active} aria-label={`${item.name}${active ? ', selected' : ''}`} title={item.name}>
                <span className="thumb-img">
                  {item.previewUrl ? <img src={item.previewUrl} alt="" /> : <Loader2 className="spin" size={16} />}
                  {item.exif?.gps && (
                    <span className="thumb-gps" title="Has location data">
                      <MapPin size={10} />
                    </span>
                  )}
                  {item.status === 'error' && (
                    <span className="thumb-bad" title="Failed">
                      <AlertTriangle size={12} />
                    </span>
                  )}
                </span>
                <span className="thumb-size">{item.output ? formatBytes(item.output.blob.size) : formatBytes(item.size)}</span>
              </button>
              <button type="button" className="thumb-remove" aria-label={`Remove ${item.name}`} onClick={() => studio.remove(item.id)}>
                <X size={12} strokeWidth={2.5} />
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" className="thumb-add" onClick={onAdd} aria-label="Add images">
            <Plus size={20} />
          </button>
        </li>
      </ul>
    </section>
  );
}
