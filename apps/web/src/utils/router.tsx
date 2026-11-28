import { useSyncExternalStore } from 'react';
import type { MouseEvent, ReactNode } from 'react';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getSnapshot(): string {
  const hash = window.location.hash.replace(/^#/, '');
  return hash || '/';
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, getSnapshot, () => '/');
}

export function navigate(to: string): void {
  const next = to.startsWith('/') ? to : `/${to}`;
  if (getSnapshot() === next) return;
  window.location.hash = next;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function Link({
  to,
  children,
  className,
  ariaLabel,
  onClick,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
  onClick?: () => void;
}) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    onClick?.();
  };
  return (
    <a href={`#${to}`} className={className} aria-label={ariaLabel} onClick={handleClick}>
      {children}
    </a>
  );
}

/** Minimal route matcher: `/groups/:id` → `{ id }`. */
export function matchRoute(path: string, pattern: string): Record<string, string> | null {
  const pathParts = path.split('/').filter(Boolean);
  const patternParts = pattern.split('/').filter(Boolean);
  if (pathParts.length !== patternParts.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const expected = patternParts[index];
    if (expected.startsWith(':')) {
      params[expected.slice(1)] = decodeURIComponent(pathParts[index]);
    } else if (expected !== pathParts[index]) {
      return null;
    }
  }
  return params;
}
