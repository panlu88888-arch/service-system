'use client';

import type { ReactNode } from 'react';

// The dashboard supplies the viewport-fixed horizontal scrollbar for all tables.
// Keep the native scroll container for touch, trackpad and keyboard scrolling.
export function StickyTableScroll({ children, label }: { children: ReactNode; label: string }) {
  return <div className="min-w-0 overflow-x-auto" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}
