import { shareImage, shareImageSize } from '@/lib/share-image';
import { CHANGELOG_SLUG, source } from '@/lib/source';

export const alt = 'How MenuWright works: the help guides';
export const size = shareImageSize;
export const contentType = 'image/png';

/** The site-wide sharing picture; each guide has its own at /og/docs. */
export default function Image() {
  const home = source.getPage(['menuwright']);
  // The front page and the changelog are not guides.
  const guides = source.getPages().filter((page) => page !== home && !page.slugs.includes(CHANGELOG_SLUG));
  return shareImage({
    section: 'Help',
    title: home?.data.title ?? 'How MenuWright works',
    description: home?.data.description,
    detail: `${guides.length} guides`,
  });
}
