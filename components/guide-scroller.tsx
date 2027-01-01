'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

// Keep keyboard scrolling available before hydration and without JavaScript.
// Once measured, only overflowing content needs its own stop in the tab order.
export function GuideScroller({
  children, className, label,
}: { children: ReactNode; className: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [name, setName] = useState<string | undefined>(label ?? 'Guide table');

  useEffect(() => {
    const area = ref.current;
    if (!area) return;
    const headings = Array.from(area.querySelectorAll('thead th'), cell => cell.textContent.trim());
    const title = label ?? (headings.length ? `Table with columns ${headings.join(', ')}` : 'Guide table');
    const measure = () => setName(area.scrollWidth > area.clientWidth ? title : undefined);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(area);
    if (area.firstElementChild) resize.observe(area.firstElementChild);
    return () => resize.disconnect();
  }, [label]);

  return (
    <div ref={ref} className={className} role={name ? 'group' : undefined}
      aria-label={name} tabIndex={name ? 0 : undefined}>
      {children}
    </div>
  );
}
