'use client';

import type { Separator } from 'fumadocs-core/page-tree';

/** A sidebar group heading. A client component, because the library's sidebar renders it in the browser. */
export function SideHeading({ item }: { item: Separator }) {
  return <p className="mw-side-heading">{item.name}</p>;
}
