'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronUp, Github, ImagePlus, Loader2, Lock, X } from 'lucide-react';
import { ACCEPT } from '@/lib/codec';
import { QUICK_STARTS, type QuickStart } from '@/lib/presets';
import { useStudio } from '@/lib/useStudio';
import { Filmstrip, ResultPill, SaveButton } from './Chrome';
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
  const showResult = !['crop', 'redact', 'sheet'].includes(studio.tool);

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
          <main className="canvas" id="main">
            <div className="canvas-view">
              <Stage studio={studio} />
              {showResult && <ResultPill studio={studio} />}
              {(studio.tool === 'crop' || studio.tool === 'redact') && (
                <button type="button" className="btn btn-accent stage-done" onClick={studio.finishEdit}>
                  <Check size={18} aria-hidden="true" /> Done
                </button>
              )}
            </div>
            <Filmstrip studio={studio} onAdd={pick} />
          </main>
          <aside className="controls" aria-label={`${toolLabel} settings`}>
            <button type="button" className="grabber" onClick={() => setTall((t) => !t)} aria-expanded={tall} aria-label={tall ? 'Show less of the settings' : 'Show more of the settings'}>
              <ChevronUp size={18} aria-hidden="true" />
            </button>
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
