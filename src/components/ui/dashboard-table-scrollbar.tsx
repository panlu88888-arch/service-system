'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

type Alignment = { left: number; top: number; width: number; scrollWidth: number };

const SCROLLBAR_TARGET = 'data-dashboard-scrollbar-target';

// The dashboard owns vertical scrolling. Locate the visible table's horizontal
// scroll container and mirror its scroll position in a bottom-of-viewport bar.
export function DashboardTableScrollbar({ viewport }: { viewport: RefObject<HTMLDivElement | null> }) {
  const [alignment, setAlignment] = useState<Alignment | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLElement | null>(null);
  const scheduled = useRef(0);

  useEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const observed = new Set<Element>();
    const canHideHorizontalScrollbar = CSS.supports('selector(::-webkit-scrollbar)');
    function setActive(container: HTMLElement | null) {
      if (active.current === container) return;
      active.current?.removeAttribute(SCROLLBAR_TARGET);
      active.current = container;
      if (container && canHideHorizontalScrollbar) {
        container.setAttribute(SCROLLBAR_TARGET, '');
      }
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    function scrollContainer(table: HTMLTableElement) {
      let node = table.parentElement;
      while (node) {
        const overflow = getComputedStyle(node).overflowX;
        if (node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1 && (overflow === 'auto' || overflow === 'scroll')) return node;
        if (node === root) break;
        node = node.parentElement;
      }
      return null;
    }
    function measure() {
      scheduled.current = 0;
      const bounds = root!.getBoundingClientRect();
      const tables = [...root!.querySelectorAll('table')].filter(table => !table.closest('[role="dialog"]'));
      const current = new Set<Element>(tables);
      let best: { container: HTMLElement; area: number } | undefined;
      for (const table of tables) {
        const container = scrollContainer(table);
        if (!container) continue;
        current.add(container);
        const tableRect = table.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const height = Math.max(0, Math.min(tableRect.bottom, containerRect.bottom, bounds.bottom) - Math.max(tableRect.top, containerRect.top, bounds.top));
        const width = Math.max(0, Math.min(containerRect.right, bounds.right) - Math.max(containerRect.left, bounds.left));
        const area = height * width;
        if (height < 20 || width < 30) continue;
        if (!best || area > best.area) best = { container, area };
      }
      for (const element of observed) if (!current.has(element)) { resize.unobserve(element); observed.delete(element); }
      for (const element of current) if (element !== root && !observed.has(element)) { resize.observe(element); observed.add(element); }
      if (!best) {
        setActive(null);
        setAlignment(null);
        return;
      }
      const container = best.container;
      // Engines without horizontal-only scrollbar styling keep their native bar
      // when it is already visible, so the two controls never overlap.
      if (!canHideHorizontalScrollbar && container.getBoundingClientRect().bottom <= Math.min(bounds.bottom, window.innerHeight)) {
        setActive(null);
        setAlignment(null);
        return;
      }
      setActive(container);
      const rect = container.getBoundingClientRect();
      const left = Math.max(rect.left, bounds.left);
      const width = Math.min(rect.right, bounds.right) - left;
      const next = { left, top: Math.min(bounds.bottom, window.innerHeight) - 16, width, scrollWidth: container.scrollWidth - container.clientWidth + width };
      setAlignment(previous => previous && Object.keys(next).every(key => previous[key as keyof Alignment] === next[key as keyof Alignment]) ? previous : next);
      if (bar.current && Math.abs(bar.current.scrollLeft - container.scrollLeft) > 0.5) bar.current.scrollLeft = container.scrollLeft;
    }
    function schedule() {
      if (!scheduled.current) scheduled.current = requestAnimationFrame(measure);
    }
    const mutation = new MutationObserver(schedule);
    mutation.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    root.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      mutation.disconnect(); resize.disconnect();
      root.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(scheduled.current); scheduled.current = 0; setActive(null);
    };
  }, [viewport]);

  useEffect(() => {
    if (bar.current && active.current) bar.current.scrollLeft = active.current.scrollLeft;
  }, [alignment]);

  if (!alignment) return null;
  return (
    <div ref={bar} role="region" tabIndex={0} aria-label="固定表格横向滚动条"
      className="fixed z-30 h-4 overflow-x-scroll overflow-y-hidden border-t border-gray-200 bg-gray-100 focus-visible:outline-2 focus-visible:outline-blue-600 [scrollbar-color:#64748b_#f3f4f6] [&::-webkit-scrollbar]:h-3.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-500 [&::-webkit-scrollbar-track]:bg-gray-100"
      style={{ left: alignment.left, top: alignment.top, width: alignment.width }}
      onScroll={event => { const target = active.current; if (target && Math.abs(target.scrollLeft - event.currentTarget.scrollLeft) > 0.5) target.scrollLeft = event.currentTarget.scrollLeft; }}>
      <div aria-hidden="true" className="h-px" style={{ width: alignment.scrollWidth }} />
    </div>
  );
}
