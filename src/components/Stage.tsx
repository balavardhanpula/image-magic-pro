'use client';

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { getBitmap } from '@/lib/codec';
import { formatBytes, resolveFormat, supportsTransparency } from '@/lib/format';
import { clampRect } from '@/lib/geometry';
import { render } from '@/lib/pipeline';
import { CROP_RATIOS } from '@/lib/presets';
import type { FileItem, Rect, Settings } from '@/lib/types';
import type { Studio } from '@/lib/useStudio';

/** Largest box with the given aspect that fits inside the element. */
function useFit(width: number, height: number) {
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

export function Stage({ studio }: { studio: Studio }) {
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
  return <CompareView item={selected} settings={settings} />;
}

function CompareView({ item, settings }: { item: FileItem; settings: Settings }) {
  const out = item.output;
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const [split, setSplit] = useState(50);
  const [ref, setRef] = useState<{ w: number; h: number } | null>(null);
  const width = out?.width ?? ref?.w ?? item.width;
  const height = out?.height ?? ref?.h ?? item.height;
  const { ref: boxRef, box } = useFit(width, height);
  const format = resolveFormat(settings.format, item.sourceFormat);

  // "Before" is the same crop, rotation and size drawn losslessly, so only compression differs.
  useEffect(() => {
    let cancelled = false;
    getBitmap(item.id, item.file).then((bitmap) => {
      if (cancelled || !refCanvas.current) return;
      const canvas = render(bitmap, item, settings, 1, supportsTransparency(format) ? null : settings.background);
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
  }, [item.id, item.crop, settings.rotate, settings.flipH, settings.flipV, settings.resize, settings.background, format]);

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
            <span className="frame-tag is-before">Original · {formatBytes(item.size)}</span>
            <span className="frame-tag is-after">Output · {formatBytes(out.blob.size)}</span>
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
