'use client';

import { Crop, FileType2, Gauge, RotateCw, Scaling, ShieldCheck } from 'lucide-react';
import type { ToolId } from '@/lib/useStudio';

export const TOOLS: { id: ToolId; label: string; icon: typeof Gauge }[] = [
  { id: 'compress', label: 'Compress', icon: Gauge },
  { id: 'resize', label: 'Resize', icon: Scaling },
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'convert', label: 'Convert', icon: FileType2 },
  { id: 'rotate', label: 'Rotate', icon: RotateCw },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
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
