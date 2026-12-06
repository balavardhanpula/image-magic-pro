'use client';

import { Bookmark, Code2, Contact, Crop, EyeOff, FileText, FileType2, Frame, Gauge, RotateCw, Scaling, ShieldCheck, Stamp } from 'lucide-react';
import type { ToolId } from '@/lib/useStudio';

export const TOOLS: { id: ToolId; label: string; title?: string; icon: typeof Gauge }[] = [
  { id: 'compress', label: 'Compress', icon: Gauge },
  { id: 'resize', label: 'Resize', icon: Scaling },
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'convert', label: 'Convert', icon: FileType2 },
  { id: 'rotate', label: 'Rotate', icon: RotateCw },
  { id: 'redact', label: 'Redact', title: 'Hide parts', icon: EyeOff },
  { id: 'watermark', label: 'Watermark', icon: Stamp },
  { id: 'frame', label: 'Frame', title: 'Screenshot frame', icon: Frame },
  { id: 'pdf', label: 'PDF', title: 'PDF', icon: FileText },
  { id: 'sheet', label: 'Passport', title: 'Passport photo sheet', icon: Contact },
  { id: 'dev', label: 'Dev', title: 'Developer tools', icon: Code2 },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  { id: 'presets', label: 'Presets', title: 'Presets', icon: Bookmark },
];

export function ToolRail({ tool, onChange }: { tool: ToolId; onChange: (t: ToolId) => void }) {
  return (
    <nav className="rail" aria-label="Tools">
      {TOOLS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tool === id ? 'is-on' : undefined}
          aria-pressed={tool === id}
          onClick={() => onChange(id)}
        >
          <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
