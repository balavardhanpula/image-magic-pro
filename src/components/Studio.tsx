'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronUp, Github, ImagePlus, Loader2, Lock, X } from 'lucide-react';
import { ACCEPT } from '@/lib/codec';
import { QUICK_STARTS, type QuickStart } from '@/lib/presets';
import { useStudio } from '@/lib/useStudio';
import { Filmstrip, ResultPill, SaveButton, StatusLine } from './Chrome';
import { Viewer } from './Viewer';
import { useNarrow } from '@/lib/useNarrow';
import { ToolPanel } from './Panels';
import { Stage } from './Stage';
import { SideNav, TabBar, toolDef, ToolTabs } from './ToolRail';

export function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect x="7" y="7" width="16" height="16" rx="3" fill="var(--ink)" />
      <circle cx="18.5" cy="11.5" r="2.4" fill="var(--accent)" />
      <path d="M9 21l4.5-5 3 3 2-2 3.5 4z" fill="var(--surface)" />
      <path d="M1 7h4M7 1v4M29 23h-4M23 29v-4M1 23h4M7 29v-4M29 7h-4M23 1v4" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Studio() {
  const studio = useStudio();
  const { addFiles } = studio;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const hasItems = studio.items.length > 0;
  const current = toolDef(studio.tool);
  const toolLabel = current.title ?? current.label;
  const [tall, setTall] = useState(false);
  const [viewing, setViewing] = useState(false);
  const narrow = useNarrow();
  const showResult = !['crop', 'redact', 'sheet'].includes(studio.tool);
  const editing = studio.tool === 'crop' || studio.tool === 'redact';

  // Phones: drag the sheet's top edge up or down; a tap toggles it.
  const sheetRef = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; h: number; moved: boolean } | null>(null);
  function sheetDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('.strip, button:not(.grabber)')) return;
    const el = sheetRef.current;
    if (!el) return;
    drag.current = { y: e.clientY, h: el.getBoundingClientRect().height, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function sheetMove(e: React.PointerEvent) {
    const d = drag.current;
    const el = sheetRef.current;
    if (!d || !el) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 6) d.moved = true;
    if (d.moved) {
      el.style.transition = 'none';
      el.style.height = `${Math.min(window.innerHeight * 0.8, Math.max(150, d.h - dy))}px`;
    }
  }
  function sheetUp(e: React.PointerEvent) {
    const d = drag.current;
    const el = sheetRef.current;
    drag.current = null;
    if (!d || !el) return;
    el.style.transition = '';
    el.style.height = '';
    if (!d.moved) setTall((t) => !t);
    else setTall(e.clientY - d.y < -40 ? true : e.clientY - d.y > 40 ? false : tall);
  }

  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      if (e.dataTransfer?.files.length) addFiles(e.dataTransfer.files);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [addFiles]);

  const pick = () => inputRef.current?.click();

  function startWith(qs: QuickStart) {
    studio.quickStart(qs);
    pick();
  }

  return (
    <div className={`app ${hasItems ? 'is-working' : 'is-empty'}`}>
      <header className="top">
        <a href="/" className="brand" aria-label="Image Magic Pro home">
          <Logo />
          <span className="brand-name">Image Magic Pro</span>
        </a>
        <p className="top-note">
          <Lock size={14} aria-hidden="true" /> Private: your files never leave this device
        </p>
        <div className="top-actions">
          {hasItems && (
            <button type="button" className="btn btn-line" onClick={pick} aria-label="Add images">
              <ImagePlus size={18} aria-hidden="true" />
              <span className="wide-only">Add images</span>
            </button>
          )}
          {hasItems && <SaveButton studio={studio} />}
          <a className="icon-btn wide-only" href="https://github.com/balavardhanpula/image-magic-pro" target="_blank" rel="noreferrer" aria-label="Source code on GitHub">
            <Github size={18} />
          </a>
        </div>
      </header>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) studio.addFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {hasItems ? (
        <div className={`work${tall ? ' is-tall' : ''}`}>
          <SideNav tool={studio.tool} onChange={studio.setTool} />
          <main
            className={`canvas${editing ? ' is-editing' : ''}`}
            id="main"
            onPointerDownCapture={(e) => {
              // Tapping the picture while the sheet is pulled up just lowers the sheet.
              if (narrow && tall) {
                e.stopPropagation();
                setTall(false);
              }
            }}
          >
            <div className="canvas-view">
              <Stage studio={studio} narrow={narrow} onOpen={() => studio.selected?.output && setViewing(true)} />
              {showResult && !narrow && <ResultPill studio={studio} />}
              {(studio.tool === 'crop' || studio.tool === 'redact') && (
                <button type="button" className="btn btn-accent stage-done" onClick={studio.finishEdit}>
                  <Check size={18} aria-hidden="true" /> Done
                </button>
              )}
            </div>
            {!narrow && <Filmstrip studio={studio} onAdd={pick} />}
          </main>
          <aside className="controls" ref={sheetRef} aria-label={`${toolLabel} settings`}>
            {narrow && (
              <div className="sheet-head" onPointerDown={sheetDown} onPointerMove={sheetMove} onPointerUp={sheetUp} onPointerCancel={sheetUp}>
                <button type="button" className="grabber" onClick={(e) => e.detail === 0 && setTall((t) => !t)} aria-expanded={tall} aria-label={tall ? 'Show less of the settings' : 'Show more of the settings'}>
                  <ChevronUp size={18} aria-hidden="true" />
                </button>
                <div className="sheet-row">
                  <StatusLine studio={studio} />
                  {studio.items.length > 1 && <Filmstrip studio={studio} onAdd={pick} compact />}
                </div>
              </div>
            )}
            <ToolTabs tool={studio.tool} onChange={studio.setTool} />
            <h2 className="controls-title">{toolLabel}</h2>
            <div className="controls-body">
              <ToolPanel studio={studio} />
            </div>
          </aside>
          <TabBar tool={studio.tool} onChange={studio.setTool} />
        </div>
      ) : (
        <main className="welcome" id="main">
          <section className="hero" aria-labelledby="hero-title">
            <h1 id="hero-title">Edit images without uploading them.</h1>
            <p className="hero-sub">
              Compress to an exact size, crop form photos, convert iPhone photos, make PDFs and passport sheets. It all happens in your browser, so your
              files stay on your device.
            </p>
            <button type="button" className="drop" onClick={pick}>
              <span className="marks" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <ImagePlus size={28} strokeWidth={1.7} aria-hidden="true" />
              <span className="drop-title">Choose images</span>
              <span className="drop-sub">
                <span className="wide-only">or drop them here, or paste a screenshot</span>
                <span className="narrow-only">Photos, screenshots or PDFs</span>
              </span>
            </button>
            <p className="hero-formats">JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP and PDF</p>
          </section>
          <section className="starts" aria-labelledby="starts-title">
            <h2 id="starts-title">Or start with a common job</h2>
            <ul>
              {QUICK_STARTS.map((qs) => (
                <li key={qs.id}>
                  <button type="button" onClick={() => startWith(qs)}>
                    <b>{qs.title}</b>
                    <span>{qs.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </main>
      )}

      {viewing && studio.selected && <Viewer item={studio.selected} settings={studio.settings} onClose={() => setViewing(false)} />}

      {dragging && (
        <div className="dropzone-overlay" aria-hidden="true">
          <span>Drop to add images</span>
        </div>
      )}

      {(studio.busy || studio.notice) && (
        <div className="toasts">
          {studio.busy && (
            <div className="busy" role="status">
              <Loader2 className="spin" size={16} /> {studio.busy}
            </div>
          )}
          {studio.notice && (
            <div className="toast" role="status">
              <span>{studio.notice}</span>
              <button type="button" aria-label="Dismiss" onClick={() => studio.setNotice(null)}>
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
