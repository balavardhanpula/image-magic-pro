'use client';

import { AlertTriangle, Loader2, MapPin, Plus, X } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import type { Studio } from '@/lib/useStudio';

export function Queue({ studio, onAdd }: { studio: Studio; onAdd: () => void }) {
  const { items, selected } = studio;
  const before = items.reduce((s, i) => s + i.size, 0);
  const outputs = items.filter((i) => i.output);
  const after = outputs.reduce((s, i) => s + (i.output?.blob.size ?? 0), 0);
  const allDone = outputs.length === items.length && items.length > 0;

  return (
    <section className="queue" aria-label="Your images">
      <header className="queue-head">
        <p>
          <strong>{items.length}</strong> image{items.length === 1 ? '' : 's'} · {formatBytes(before)}
          {allDone && <> → <strong>{formatBytes(after)}</strong></>}
        </p>
        <button type="button" className="link" onClick={studio.clear}>Clear all</button>
      </header>
      <ul className="queue-list">
        {items.map((item) => {
          const active = item.id === selected?.id;
          return (
            <li key={item.id} className={active ? 'is-on' : undefined}>
              <button type="button" className="queue-item" onClick={() => studio.select(item.id)} aria-current={active}>
                <span className="queue-thumb">
                  {item.previewUrl ? <img src={item.previewUrl} alt="" /> : <Loader2 className="spin" size={16} />}
                  {item.exif?.gps && (
                    <span className="queue-gps" title="Contains location">
                      <MapPin size={11} />
                    </span>
                  )}
                </span>
                <span className="queue-meta">
                  <span className="queue-name">{item.name}</span>
                  <span className="queue-size">
                    {item.status === 'error' ? (
                      <span className="is-bad"><AlertTriangle size={12} /> Failed</span>
                    ) : item.output ? (
                      <>
                        {formatBytes(item.size)} → <b>{formatBytes(item.output.blob.size)}</b>
                      </>
                    ) : (
                      formatBytes(item.size)
                    )}
                  </span>
                </span>
              </button>
              <button type="button" className="queue-remove" aria-label={`Remove ${item.name}`} onClick={() => studio.remove(item.id)}>
                <X size={14} />
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" className="queue-add" onClick={onAdd}>
            <Plus size={18} />
            <span>Add</span>
          </button>
        </li>
      </ul>
    </section>
  );
}
