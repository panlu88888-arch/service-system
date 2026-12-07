'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function StickyTableScroll({ children, label }: { children: ReactNode; label: string }) {
  const tableId = useId();
  const tableViewport = useRef<HTMLDivElement>(null);
  const scrollbar = useRef<HTMLDivElement>(null);
  const [overflowWidth, setOverflowWidth] = useState(0);

  useEffect(() => {
    const viewport = tableViewport.current;
    if (!viewport) return;

    const resizeObserver = new ResizeObserver(() => {
      setOverflowWidth(viewport.scrollWidth > viewport.clientWidth ? viewport.scrollWidth : 0);
    });
    resizeObserver.observe(viewport);
    // A column can grow after the rows load without changing the viewport width.
    if (viewport.firstElementChild) resizeObserver.observe(viewport.firstElementChild);
    return () => resizeObserver.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (scrollbar.current && tableViewport.current) {
      scrollbar.current.scrollLeft = tableViewport.current.scrollLeft;
    }
  }, [overflowWidth]);

  function syncScroll(source: HTMLDivElement, target: HTMLDivElement | null) {
    if (target && target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
  }

  return (
    <div className="min-w-0">
      <div
        id={tableId}
        ref={tableViewport}
        className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={event => syncScroll(event.currentTarget, scrollbar.current)}
      >
        {children}
      </div>
      {overflowWidth > 0 && (
        <div className="sticky bottom-0 z-10 border-t border-gray-200 bg-gray-100">
          <div
            ref={scrollbar}
            role="region"
            tabIndex={0}
            aria-label={label}
            aria-controls={tableId}
            className="overflow-x-scroll overflow-y-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 [&::-webkit-scrollbar]:h-3.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-500 [&::-webkit-scrollbar-track]:bg-gray-100"
            onScroll={event => syncScroll(event.currentTarget, tableViewport.current)}
          >
            <div className="h-px" style={{ width: overflowWidth }} aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}
