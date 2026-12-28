import Link from 'fumadocs-core/link';
import type { ReactNode } from 'react';
import { getReadingMinutesByHref } from '@/lib/guides';

/** Lays several titled <Cards> groups out in two columns, like a printed menu. */
export function GuideMenu({ children }: { children: ReactNode }) {
  return <div className="mw-guide-menu not-prose">{children}</div>;
}

export function Cards({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mw-guides not-prose">
      {title ? <h2 className="mw-eyebrow">{title}</h2> : null}
      <ul>{children}</ul>
    </section>
  );
}

interface CardProps {
  title: ReactNode;
  href?: string;
  description?: ReactNode;
  /** Accepted because the guides' source sets it; a menu line has no icon. */
  icon?: ReactNode;
  children?: ReactNode;
}

/** One guide as a line on a menu: its name, a dotted leader and, where a price would be, the reading time. */
export async function Card({ title, href, description, children }: CardProps) {
  const minutes = await getReadingMinutesByHref(href);
  const body = (
    <>
      <span className="mw-leader">
        <span className="mw-guide-title">{title}</span>
        {minutes ? <span className="mw-minutes">{minutes} min</span> : null}
      </span>
      <span className="mw-guide-text">{description ?? children}</span>
    </>
  );
  return <li>{href ? <Link href={href} className="mw-guide">{body}</Link> : <div className="mw-guide">{body}</div>}</li>;
}
