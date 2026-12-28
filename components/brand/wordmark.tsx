import { FORK_PATH } from '@/lib/brand';

/** The same wordmark as menuwright.com: a fork whose tines double as a rising bar chart. */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-[.25em] font-display text-[1.45rem] font-bold leading-none tracking-[-.055em] text-fd-foreground">
      <svg aria-hidden="true" viewBox="0 0 24 36" className="h-[1.25em] w-[.85em]" fill="currentColor">
        <path d={FORK_PATH} />
      </svg>
      MenuWright
    </span>
  );
}
