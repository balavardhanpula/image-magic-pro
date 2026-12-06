'use client';

import { useEffect, useRef, useState } from 'react';
import { Github, ImagePlus, Loader2, Lock, X } from 'lucide-react';
import { ACCEPT } from '@/lib/codec';
import { QUICK_STARTS, type QuickStart } from '@/lib/presets';
import { useStudio } from '@/lib/useStudio';
import { ExportBox, ToolPanel } from './Panels';
import { Queue } from './Queue';
import { Stage } from './Stage';
import { TOOLS, ToolRail } from './ToolRail';

export function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect x="7" y="7" width="16" height="16" rx="2" fill="var(--ink)" />
      <circle cx="18.5" cy="11.5" r="2.4" fill="var(--magenta)" />
      <path d="M9 21l4.5-5 3 3 2-2 3.5 4z" fill="var(--paper)" />
      <path d="M1 7h4M7 1v4M29 23h-4M23 29v-4M1 23h4M7 29v-4M29 7h-4M23 1v4" stroke="var(--ink)" strokeWidth="1.4" />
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
  const toolDef = TOOLS.find((t) => t.id === studio.tool);
  const toolLabel = toolDef?.title ?? toolDef?.label;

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
    <div className={`app${hasItems ? ' has-items' : ''}`}>
      <header className="top">
        <a href="/" className="brand" aria-label="Image Magic Pro home">
          <Logo />
          <span>Image Magic Pro</span>
        </a>
        <p className="top-note">
          <Lock size={14} aria-hidden="true" /> Runs in your browser. Files never leave your device.
        </p>
        <div className="top-actions">
          {hasItems && (
            <button type="button" className="btn btn-line btn-sm" onClick={pick}>
              <ImagePlus size={16} /> <span className="hide-sm">Add images</span><span className="show-sm">Add</span>
            </button>
          )}
          <a className="icon-btn" href="https://github.com/balavardhanpula/image-magic-pro" target="_blank" rel="noreferrer" aria-label="Source code on GitHub">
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
        <div className="workspace">
          <ToolRail tool={studio.tool} onChange={studio.setTool} />
          <main className="stage" id="main">
            <Stage studio={studio} />
            <Queue studio={studio} onAdd={pick} />
          </main>
          <aside className="panel" aria-label={`${toolLabel} settings`}>
            <h2 className="panel-title">{toolLabel}</h2>
            <div className="panel-body">
              <ToolPanel studio={studio} />
            </div>
            {studio.tool !== 'pdf' && studio.tool !== 'sheet' && <ExportBox studio={studio} />}
          </aside>
        </div>
      ) : (
        <main className="empty" id="main">
          <button type="button" className="drop" onClick={pick}>
            <span className="marks" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="drop-title">Drop images here</span>
            <span className="drop-sub">or click to choose · paste a screenshot with Ctrl+V</span>
            <span className="drop-formats">JPEG · PNG · WebP · AVIF · HEIC · GIF · BMP · PDF</span>
          </button>
          <section className="starts" aria-labelledby="starts-title">
            <h1 id="starts-title">Compress, resize, crop and convert images. Free, and private by design.</h1>
            <p>Pick a common job to set everything up, or just drop your images in.</p>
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
