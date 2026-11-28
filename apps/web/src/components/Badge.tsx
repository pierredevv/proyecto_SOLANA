import type { ReactNode } from 'react';

import { cn } from '../utils/cn';

export type BadgeTone = 'neutral' | 'mint' | 'green' | 'amber' | 'red' | 'dark';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-cream text-ink-muted border-line',
  mint: 'bg-mint/20 text-deep border-mint/50',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  dark: 'bg-forest text-mint border-forest',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
