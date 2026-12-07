'use client';

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { getBitmap } from '@/lib/codec';
import { formatBytes, resolveFormat, supportsTransparency } from '@/lib/format';
import { clampRect } from '@/lib/geometry';
import { compose, ensureFonts } from '@/lib/pipeline';
import { CROP_RATIOS } from '@/lib/presets';
import { drawSheet, type SheetSettings } from '@/lib/sheet';
import type { FileItem, Rect, Redaction, RedactStyle, Settings } from '@/lib/types';
import type { Studio } from '@/lib/useStudio';

/** Largest box with the given aspect that fits inside the element. */
export function useFit(width: number, height: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !width || !height) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const cw = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const ch = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const scale = Math.max(0, Math.min(cw / width, ch / height));
      setBox({ w: Math.floor(width * scale), h: Math.floor(height * scale) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);
  return { ref, box };
}

export function Stage({ studio, narrow = false, onOpen }: { studio: Studio; narrow?: boolean; onOpen?: () => void }) {
  const { selected, tool, settings } = studio;
  if (!selected) return null;
  if (selected.status === 'loading' || !selected.width) {
    return (
      <div className="stage-fill">
        <p className="stage-wait"><Loader2 className="spin" size={18} /> Opening {selected.name}…</p>
      </div>
    );
  }
  if (tool === 'crop') {
    const ratio = CROP_RATIOS.find((c) => c.id === studio.cropRatioId)?.ratio ?? null;
    return <CropView item={selected} ratio={ratio} onChange={(r) => studio.setCrop(selected.id, r)} />;
  }
  if (tool === 'sheet') {
    return <SheetView studio={studio} item={selected} sheet={studio.sheet} />;
  }
  if (tool === 'redact') {
    return (
      <RedactView
        item={selected}
        style={studio.redactStyle}
        active={studio.activeRedaction}
        onSelect={studio.setActiveRedaction}
        onChange={(list) => studio.setRedactions(selected.id, list)}
      />
    );
  }
  return narrow ? (
    <HoldView item={selected} settings={settings} onOpen={onOpen} />
  ) : (
    <CompareView item={selected} settings={settings} />
  );
}

/** The lossless "before": same crop, rotation and size, so only compression differs. */
export function useReference(item: FileItem, settings: Settings) {
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const [ref, setRef] = useState<{ w: number; h: number } | null>(null);
  const format = resolveFormat(settings.format, item.sourceFormat);
  useEffect(() => {
    let cancelled = false;
    Promise.all([getBitmap(item.id, item.file), ensureFonts(settings)]).then(([bitmap]) => {
      if (cancelled || !refCanvas.current) return;
      const canvas = compose(bitmap, item, settings, 1, supportsTransparency(format) ? null : settings.background);
      const target = refCanvas.current;
      target.width = canvas.width;
      target.height = canvas.height;
      target.getContext('2d')!.drawImage(canvas, 0, 0);
      setRef({ w: canvas.width, h: canvas.height });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.crop, item.redactions, settings.rotate, settings.flipH, settings.flipV, settings.resize, settings.background, settings.watermark, settings.frame, format]);
  return { refCanvas, ref };
}

const HOLD_MS = 180;

/**
 * Phones: the result fills the space. Press and hold to see the original;
 * a quick tap opens the full-screen viewer.
 */
function HoldView({ item, settings, onOpen }: { item: FileItem; settings: Settings; onOpen?: () => void }) {
  const out = item.output;
  const { refCanvas, ref } = useReference(item, settings);
  const width = out?.width ?? ref?.w ?? item.width;
  const height = out?.height ?? ref?.h ?? item.height;
  const { ref: boxRef, box } = useFit(width, height);
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  function down(e: ReactPointerEvent) {
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setHolding(true);
    }, HOLD_MS);
  }
  function up(e: ReactPointerEvent) {
    const wasTap = timer.current !== null;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    const s = start.current;
    start.current = null;
    if (wasTap && s && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 10) onOpen?.();
  }
  function cancel() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
    setHolding(false);
  }

  return (
    <div className="stage-fill" ref={boxRef}>
      <div
        className="frame is-hold"
        style={{ width: box.w, height: box.h }}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(e) => e.preventDefault()}
        role="button"
        tabIndex={0}
        aria-label="Open full screen. Press and hold to see the original."
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen?.();
          }
        }}
      >
        <canvas ref={refCanvas} className="frame-layer" aria-hidden="true" />
        {out && !holding && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={out.url} alt="" className="frame-layer" draggable={false} />
        )}
        {out && <span className={`hold-chip${holding ? ' is-on' : ''}`}>{holding ? 'Original' : 'Hold to see original'}</span>}
        {item.status === 'processing' && (
          <span className="frame-busy"><Loader2 className="spin" size={14} /> Updating</span>
        )}
      </div>
    </div>
  );
}

function CompareView({ item, settings }: { item: FileItem; settings: Settings }) {
  const out = item.output;
  const [split, setSplit] = useState(50);
  const { refCanvas, ref } = useReference(item, settings);
  const width = out?.width ?? ref?.w ?? item.width;
  const height = out?.height ?? ref?.h ?? item.height;
  const { ref: boxRef, box } = useFit(width, height);

  return (
    <div className="stage-fill" ref={boxRef}>
      <div className="frame" style={{ width: box.w, height: box.h }}>
        <canvas ref={refCanvas} className="frame-layer" aria-label="Original" />
        {out && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={out.url}
            alt="Output preview"
            className="frame-layer"
            style={{ clipPath: `inset(0 0 0 ${split}%)` }}
          />
        )}
        {out && (
          <>
            <span className="frame-split" style={{ left: `${split}%` }} aria-hidden="true">
              <span className="frame-knob" />
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(e) => setSplit(Number(e.target.value))}
              className="frame-range"
              aria-label="Compare original and output"
            />
            <span className="frame-tag is-before">Before</span>
            <span className="frame-tag is-after">After</span>
          </>
        )}
        {item.status === 'processing' && (
          <span className="frame-busy"><Loader2 className="spin" size={14} /> Updating</span>
        )}
        <span className="marks" aria-hidden="true"><i /><i /><i /><i /></span>
      </div>
    </div>
  );
}

type Drag = { mode: 'move' | 'nw' | 'ne' | 'sw' | 'se'; startX: number; startY: number; start: Rect };

function CropView({ item, ratio, onChange }: { item: FileItem; ratio: number | null; onChange: (r: Rect | null) => void }) {
  const { ref, box } = useFit(item.width, item.height);
  const crop = item.crop ?? { x: 0, y: 0, width: item.width, height: item.height };
  const scale = box.w / item.width || 1;
  const drag = useRef<Drag | null>(null);

  function begin(mode: Drag['mode'], e: ReactPointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, startX: e.clientX, startY: e.clientY, start: crop };
  }

  function move(e: ReactPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / scale;
    const dy = (e.clientY - d.startY) / scale;
    const s = d.start;
    let r: Rect;
    if (d.mode === 'move') {
      r = { ...s, x: s.x + dx, y: s.y + dy };
    } else {
      const west = d.mode.includes('w');
      const north = d.mode.includes('n');
      let w = west ? s.width - dx : s.width + dx;
      let h = north ? s.height - dy : s.height + dy;
      if (ratio) {
        if (Math.abs(dx) > Math.abs(dy)) h = w / ratio;
        else w = h * ratio;
        const maxW = west ? s.x + s.width : item.width - s.x;
        const maxH = north ? s.y + s.height : item.height - s.y;
        const fit = Math.min(1, maxW / w, maxH / h);
        w *= fit;
        h *= fit;
      }
      w = Math.max(16, w);
      h = Math.max(16, h);
      r = { x: west ? s.x + s.width - w : s.x, y: north ? s.y + s.height - h : s.y, width: w, height: h };
    }
    onChange(clampRect(r, item.width, item.height));
  }

  function end() {
    drag.current = null;
  }

  const style = { left: crop.x * scale, top: crop.y * scale, width: crop.width * scale, height: crop.height * scale };

  return (
    <div className="stage-fill" ref={ref}>
      <div className="frame is-crop" style={{ width: box.w, height: box.h }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.previewUrl} alt={`${item.name}, original`} className="frame-layer" draggable={false} />
        <div className="crop-box" style={style} onPointerDown={(e) => begin('move', e)}>
          <span className="crop-grid" aria-hidden="true" />
          {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
            <span key={h} className={`crop-handle is-${h}`} onPointerDown={(e) => begin(h, e)} aria-hidden="true" />
          ))}
          <span className="crop-size">{crop.width} × {crop.height}</span>
        </div>
      </div>
    </div>
  );
}

type BoxDrag =
  | { mode: 'draw'; startX: number; startY: number; id: string }
  | { mode: 'move' | 'resize'; startX: number; startY: number; id: string; start: Rect };

const STYLE_LABEL: Record<RedactStyle, string> = { blur: 'Blur', pixelate: 'Pixelate', solid: 'Solid' };

function newId() {
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Draw boxes over the original to hide faces, numbers, names and so on. */
function RedactView({
  item,
  style,
  active,
  onSelect,
  onChange,
}: {
  item: FileItem;
  style: RedactStyle;
  active: string | null;
  onSelect: (id: string | null) => void;
  onChange: (list: Redaction[]) => void;
}) {
  const { ref, box } = useFit(item.width, item.height);
  const frameRef = useRef<HTMLDivElement>(null);
  const scale = box.w / item.width || 1;
  const drag = useRef<BoxDrag | null>(null);
  const list = item.redactions;
  const listRef = useRef(list);
  listRef.current = list;

  function toSource(e: ReactPointerEvent) {
    const r = frameRef.current!.getBoundingClientRect();
    return {
      x: Math.min(item.width, Math.max(0, (e.clientX - r.left) / scale)),
      y: Math.min(item.height, Math.max(0, (e.clientY - r.top) / scale)),
    };
  }

  function startDraw(e: ReactPointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    frameRef.current!.setPointerCapture(e.pointerId);
    const p = toSource(e);
    const id = newId();
    drag.current = { mode: 'draw', startX: p.x, startY: p.y, id };
    onSelect(id);
  }

  function startBox(mode: 'move' | 'resize', r: Redaction, e: ReactPointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    frameRef.current!.setPointerCapture(e.pointerId);
    const p = toSource(e);
    drag.current = { mode, startX: p.x, startY: p.y, id: r.id, start: r.rect };
    onSelect(r.id);
  }

  function move(e: ReactPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = toSource(e);
    const current = listRef.current;
    if (d.mode === 'draw') {
      const rect = {
        x: Math.round(Math.min(d.startX, p.x)),
        y: Math.round(Math.min(d.startY, p.y)),
        width: Math.round(Math.abs(p.x - d.startX)),
        height: Math.round(Math.abs(p.y - d.startY)),
      };
      const exists = current.some((r) => r.id === d.id);
      // Ignore tiny accidental drags until they're big enough to be a box.
      if (!exists && rect.width * scale < 6 && rect.height * scale < 6) return;
      onChange(exists ? current.map((r) => (r.id === d.id ? { ...r, rect } : r)) : [...current, { id: d.id, rect, style }]);
      return;
    }
    const dx = p.x - d.startX;
    const dy = p.y - d.startY;
    const s = d.start;
    const rect =
      d.mode === 'move'
        ? clampRect({ ...s, x: s.x + dx, y: s.y + dy }, item.width, item.height)
        : clampRect({ ...s, width: Math.max(8, s.width + dx), height: Math.max(8, s.height + dy) }, item.width, item.height);
    onChange(current.map((r) => (r.id === d.id ? { ...r, rect } : r)));
  }

  function end() {
    const d = drag.current;
    drag.current = null;
    if (d?.mode === 'draw') {
      const made = listRef.current.find((r) => r.id === d.id);
      if (!made) onSelect(null);
      else if (made.rect.width < 4 || made.rect.height < 4) {
        onChange(listRef.current.filter((r) => r.id !== d.id));
        onSelect(null);
      }
    }
  }

  // Delete or Backspace removes the selected box.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!active || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      if (!listRef.current.some((r) => r.id === active)) return;
      e.preventDefault();
      onChange(listRef.current.filter((r) => r.id !== active));
      onSelect(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onChange, onSelect]);

  return (
    <div className="stage-fill" ref={ref}>
      <div
        ref={frameRef}
        className="frame is-redact"
        style={{ width: box.w, height: box.h }}
        onPointerDown={startDraw}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.previewUrl} alt={`${item.name}, original`} className="frame-layer" draggable={false} />
        {list.map((r) => (
          <div
            key={r.id}
            className={`redact-box is-${r.style}${r.id === active ? ' is-active' : ''}`}
            style={{ left: r.rect.x * scale, top: r.rect.y * scale, width: r.rect.width * scale, height: r.rect.height * scale }}
            onPointerDown={(e) => startBox('move', r, e)}
            role="button"
            tabIndex={0}
            aria-label={`${STYLE_LABEL[r.style]} box. Press Delete to remove.`}
            onFocus={() => onSelect(r.id)}
          >
            {r.id === active && (
              <>
                <button
                  type="button"
                  className="redact-remove"
                  aria-label="Remove this box"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(list.filter((x) => x.id !== r.id));
                    onSelect(null);
                  }}
                >
                  <X size={14} />
                </button>
                <span className="redact-handle" onPointerDown={(e) => startBox('resize', r, e)} aria-hidden="true" />
              </>
            )}
          </div>
        ))}
        {!list.length && <span className="redact-hint">Drag over anything you want to hide</span>}
      </div>
    </div>
  );
}

/** Live preview of the printable photo sheet. */
function SheetView({ studio, item, sheet }: { studio: Studio; item: FileItem; sheet: SheetSettings }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 1200, h: 1800 });
  const { ref, box } = useFit(size.w, size.h);
  const { renderEdited, settings } = studio;
  const key = JSON.stringify([item.id, item.crop, item.redactions, settings.rotate, settings.flipH, settings.flipV, settings.watermark, settings.frame, sheet]);

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const photo = await renderEdited(item, '#ffffff');
      if (cancelled || !canvasRef.current) return;
      const full = drawSheet(photo, sheet);
      // Show a lighter copy; the download uses the full 300 dpi sheet.
      const scale = Math.min(1, 1400 / Math.max(full.width, full.height));
      const c = canvasRef.current;
      c.width = Math.round(full.width * scale);
      c.height = Math.round(full.height * scale);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(full, 0, 0, c.width, c.height);
      setSize({ w: full.width, h: full.height });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div className="stage-fill" ref={ref}>
      <div className="frame is-sheet" style={{ width: box.w, height: box.h }}>
        <canvas ref={canvasRef} className="frame-layer" aria-label="Photo sheet preview" />
        <span className="marks" aria-hidden="true"><i /><i /><i /><i /></span>
      </div>
    </div>
  );
}
