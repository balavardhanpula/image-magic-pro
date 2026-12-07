'use client';

import {
  Bookmark,
  Code2,
  Contact,
  Crop,
  EyeOff,
  FileText,
  FileType2,
  Frame,
  Gauge,
  Layers,
  MoreHorizontal,
  RotateCw,
  Scaling,
  ShieldCheck,
  Sparkles,
  Stamp,
} from 'lucide-react';
import type { ToolId } from '@/lib/useStudio';

type Icon = typeof Gauge;

export const TOOLS: { id: ToolId; label: string; title?: string; icon: Icon }[] = [
  { id: 'compress', label: 'Compress', icon: Gauge },
  { id: 'resize', label: 'Resize', icon: Scaling },
  { id: 'convert', label: 'Convert', icon: FileType2 },
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'rotate', label: 'Rotate', title: 'Rotate and flip', icon: RotateCw },
  { id: 'redact', label: 'Redact', title: 'Hide parts', icon: EyeOff },
  { id: 'watermark', label: 'Watermark', icon: Stamp },
  { id: 'frame', label: 'Frame', title: 'Screenshot frame', icon: Frame },
  { id: 'pdf', label: 'PDF', icon: FileText },
  { id: 'sheet', label: 'Passport', title: 'Passport photo sheet', icon: Contact },
  { id: 'dev', label: 'Developer', title: 'Developer tools', icon: Code2 },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  { id: 'presets', label: 'Presets', icon: Bookmark },
];

export const GROUPS: { id: string; label: string; icon: Icon; tools: ToolId[] }[] = [
  { id: 'size', label: 'Size', icon: Gauge, tools: ['compress', 'resize', 'convert'] },
  { id: 'edit', label: 'Edit', icon: Crop, tools: ['crop', 'rotate', 'redact'] },
  { id: 'style', label: 'Style', icon: Sparkles, tools: ['watermark', 'frame'] },
  { id: 'create', label: 'Create', icon: Layers, tools: ['pdf', 'sheet', 'dev'] },
  { id: 'more', label: 'More', icon: MoreHorizontal, tools: ['privacy', 'presets'] },
];

const GROUP_TITLE: Record<string, string> = {
  size: 'Size and format',
  edit: 'Edit',
  style: 'Style',
  create: 'Create',
  more: 'More',
};

export const toolDef = (id: ToolId) => TOOLS.find((t) => t.id === id)!;
export const groupOf = (id: ToolId) => GROUPS.find((g) => g.tools.includes(id))!;

/** Desktop: every tool, grouped, always visible. */
export function SideNav({ tool, onChange }: { tool: ToolId; onChange: (t: ToolId) => void }) {
  return (
    <nav className="sidenav" aria-label="Tools">
      {GROUPS.map((g) => (
        <div key={g.id} className="sidenav-group">
          <h2>{GROUP_TITLE[g.id]}</h2>
          <ul>
            {g.tools.map((id) => {
              const t = toolDef(id);
              const Icon = t.icon;
              return (
                <li key={id}>
                  <button type="button" className={tool === id ? 'is-on' : undefined} aria-current={tool === id ? 'page' : undefined} onClick={() => onChange(id)}>
                    <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                    {t.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Phones and tablets: five groups along the bottom. */
export function TabBar({ tool, onChange }: { tool: ToolId; onChange: (t: ToolId) => void }) {
  const current = groupOf(tool);
  return (
    <nav className="tabbar" aria-label="Tool groups">
      {GROUPS.map((g) => {
        const Icon = g.icon;
        const on = g.id === current.id;
        return (
          <button key={g.id} type="button" className={on ? 'is-on' : undefined} aria-current={on ? 'true' : undefined} onClick={() => !on && onChange(g.tools[0])}>
            <Icon size={21} strokeWidth={1.9} aria-hidden="true" />
            <span>{g.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/** Phones and tablets: the tools inside the current group. */
export function ToolTabs({ tool, onChange }: { tool: ToolId; onChange: (t: ToolId) => void }) {
  const g = groupOf(tool);
  return (
    <div className="tooltabs" role="tablist" aria-label={GROUP_TITLE[g.id]}>
      {g.tools.map((id) => {
        const t = toolDef(id);
        const Icon = t.icon;
        return (
          <button key={id} type="button" role="tab" aria-selected={tool === id} className={tool === id ? 'is-on' : undefined} onClick={() => onChange(id)}>
            <Icon size={16} strokeWidth={2} aria-hidden="true" />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
