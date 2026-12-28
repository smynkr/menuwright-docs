'use client';

import { FrameworkProvider, type Framework } from 'fumadocs-core/framework';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

// The public /csv-import rewrite and /menuwright/csv-import resolve to the
// same catch-all segments. Use that page identity for the sidebar and footer
// on both renders so hydration keeps the active item and the adjacent links.
// The front page `/` has no slug; it is the product index, /menuwright.
function useGuidePath() {
  const { slug = ['menuwright'] } = useParams<{ slug?: string[] }>();
  return '/' + slug.join('/');
}

// Next requires an href. Preserve Fumadocs' plain-anchor fallback when
// there is no destination. Keep the original Next image behavior as well.
const GuideLink: Framework['Link'] = ({ href, prefetch, ...props }) => {
  return href === undefined ? <a {...props} /> : <Link href={href} prefetch={prefetch} {...props} />;
};

const GuideImage: Framework['Image'] = ({ src, alt, width, height, ...props }) => {
  if (src === undefined) return null;
  return (
    <Image src={src} alt={alt ?? ''}
      width={typeof width === 'string' ? Number(width) : width}
      height={typeof height === 'string' ? Number(height) : height}
      {...props} />
  );
};

export function GuideNavigation({ children }: { children: ReactNode }) {
  return (
    <FrameworkProvider usePathname={useGuidePath} useParams={useParams} useRouter={useRouter}
      Link={GuideLink} Image={GuideImage}>
      {children}
    </FrameworkProvider>
  );
}
