import type * as PageTree from 'fumadocs-core/page-tree';
import { readingMinutes } from './reading-time';
import { source } from './source';

type SourcePage = NonNullable<ReturnType<typeof source.getPage>>;

/**
 * The sidebar's guide list. The source keeps every page in one "MenuWright"
 * folder; with a single product that folder only hides the guides behind a
 * click on the front page, so the layouts show its contents directly.
 */
export function getGuideTree(): PageTree.Root {
  const tree = source.getPageTree();
  const folder = tree.children.find((node) => node.type === 'folder' && node.root);
  return folder?.type === 'folder' ? { ...tree, name: folder.name, children: folder.children } : tree;
}

/** The sidebar heading a page sits under, such as "Integrations". */
export function getSectionName(page: SourcePage): string | undefined {
  let section: string | undefined;
  for (const node of getGuideTree().children) {
    if (node.type === 'separator' && typeof node.name === 'string') section = node.name;
    if (node.type === 'page' && node.url === page.url) return section;
  }
  return undefined;
}

export async function getReadingMinutes(page: SourcePage): Promise<number> {
  return readingMinutes(await page.data.getText('processed'));
}

/** Reading time for a link to one of our own guides; undefined for any other link. */
export async function getReadingMinutesByHref(href: string | undefined): Promise<number | undefined> {
  if (!href?.startsWith('/')) return undefined;
  const page = source.getPage(href.split(/[?#]/)[0].split('/').filter(Boolean));
  return page ? getReadingMinutes(page) : undefined;
}
