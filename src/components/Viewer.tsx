'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { X } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import type { FileItem, Settings } from '@/lib/types';
import { useFit, useReference } from './Stage';

type Pt = { x: number; y: number };

/** Full-screen look at the result, with pinch and double-tap zoom, and the original one tap away. */
export function Viewer({ item, settings, onClose }: { item: FileItem; settings: Settings; onClose: () => void }) {
  const out = item.output;
  const { refCanvas, ref } = useReference(item, settings);
  const width = out?.width ?? ref?.w ?? item.width;
  const height = out?.height ?? ref?.h ?? item.height;
  const { ref: boxRef, box } = useFit(width, height);
  const [showOriginal, setShowOriginal] = useState(false);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{ scale: number; x: number; y: number; dist: number; mid: Pt; pan: Pt } | null>(null);
  const lastTap = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  // One step of zoom shows real pixels, which is what you need to judge compression.
  const actual = box.w ? width / box.w : 1;
  const maxScale = Math.max(4, actual * 2);

  const clamp = (v: { scale: number; x: number; y: number }) => {
    const scale = Math.min(maxScale, Math.max(1, v.scale));
    const limX = (box.w * (scale - 1)) / 2;
    const limY = (box.h * (scale - 1)) / 2;
    return { scale, x: Math.min(limX, Math.max(-limX, v.x)), y: Math.min(limY, Math.max(-limY, v.y)) };
  };

  // Close with Escape or the phone's back gesture.
  useEffect(() => {
    closeRef.current?.focus();
    window.history.pushState({ viewer: true }, '');
    const onPop = () => onClose();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && window.history.back();
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => window.history.back();

  function zoomTo(scale: number, at?: Pt) {
    setView((v) => {
      if (!at) return clamp({ scale, x: 0, y: 0 });
      const k = scale / v.scale;
      // Keep the point under the finger where it is.
      return clamp({ scale, x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k });
    });
  }

  function local(e: { clientX: number; clientY: number }): Pt {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) };
  }

  function down(e: ReactPointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      const now = Date.now();
      if (now - lastTap.current < 280) {
        lastTap.current = 0;
        zoomTo(view.scale > 1.05 ? 1 : Math.max(2, actual), pts[0]);
        return;
      }
      lastTap.current = now;
    }
    const mid = pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    gesture.current = { ...view, dist, mid, pan: pts[0] };
  }

  function move(e: ReactPointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (pts.length > 1 && g.dist) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const scale = g.scale * (dist / g.dist);
      const k = scale / g.scale;
      setView(clamp({ scale, x: g.mid.x - (g.mid.x - g.x) * k + (mid.x - g.mid.x), y: g.mid.y - (g.mid.y - g.y) * k + (mid.y - g.mid.y) }));
    } else if (pts.length === 1 && g.scale > 1) {
      setView(clamp({ scale: g.scale, x: g.x + pts[0].x - g.pan.x, y: g.y + pts[0].y - g.pan.y }));
    }
  }

  function up(e: ReactPointerEvent) {
    pointers.current.delete(e.pointerId);
    const pts = [...pointers.current.values()];
    // Carry on smoothly when one finger of a pinch lifts.
    gesture.current = pts.length ? { ...view, dist: 0, mid: pts[0], pan: pts[0] } : null;
  }

  function wheel(e: React.WheelEvent) {
    zoomTo(view.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), local(e));
  }

  const atActual = Math.abs(view.scale - actual) < 0.05;

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={`${item.name}, full screen`}>
      <div className="viewer-top">
        <p className="viewer-info">
          {showOriginal ? (
            <>Original · {formatBytes(item.size)}</>
          ) : out ? (
            <>
              Result · <b>{formatBytes(out.blob.size)}</b> · {out.width} × {out.height}
            </>
          ) : (
            'Working…'
          )}
        </p>
        <button ref={closeRef} type="button" className="viewer-close" onClick={close} aria-label="Close full screen">
          <X size={22} />
        </button>
      </div>

      <div
        className="viewer-stage"
        ref={boxRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={wheel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="viewer-img" style={{ width: box.w, height: box.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
          <canvas ref={refCanvas} className="frame-layer" style={{ visibility: showOriginal || !out ? 'visible' : 'hidden' }} aria-hidden="true" />
          {out && !showOriginal && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={out.url} alt="Result" className="frame-layer" draggable={false} style={{ imageRendering: view.scale >= actual ? 'pixelated' : 'auto' }} />
          )}
        </div>
      </div>

      <div className="viewer-bar">
        <div className="segmented is-dark" role="group" aria-label="Show">
          <button type="button" className={!showOriginal ? 'is-on' : undefined} aria-pressed={!showOriginal} onClick={() => setShowOriginal(false)}>
            Result
          </button>
          <button type="button" className={showOriginal ? 'is-on' : undefined} aria-pressed={showOriginal} onClick={() => setShowOriginal(true)}>
            Original
          </button>
        </div>
        <button type="button" className="viewer-zoom" onClick={() => zoomTo(atActual || view.scale > 1.05 ? 1 : actual)}>
          {view.scale > 1.05 ? 'Fit' : '100%'}
        </button>
      </div>
      <p className="viewer-hint">Pinch or double-tap to zoom</p>
    </div>
  );
}
