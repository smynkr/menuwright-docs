import { CHANGELOG_SLUG, getPageMarkdownUrl, source } from '@/lib/source';
import { getMDXComponents } from '@/components/mdx';
import { PageFeedback } from '@/components/page-feedback';
import { RelatedGuides } from '@/components/related-guides';
import { getReadingMinutes, getSectionName } from '@/lib/guides';
import { getRelatedGuides } from '@/lib/page-context';
import { gitConfig } from '@/lib/shared';
import {
  DocsBody,
  DocsPage,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { Rss } from 'lucide-react';
import { PRODUCTS } from '@/components/brand/products';
import { HomeIntro } from '@/components/brand/home-intro';

type SourcePage = NonNullable<ReturnType<typeof source.getPage>>;

/**
 * `page.path` is relative to the generated `content/docs/` dir and mirrors
 * the flat canonical source path 1:1 — except the changelog index, which the
 * migration codemod moves from root `changelog.mdx` to `changelog/index.mdx`.
 * Map that one case back so the link targets the canonical file.
 */
function canonicalSourcePath(page: SourcePage): string {
  return page.path === 'changelog/index.mdx' ? 'changelog.mdx' : page.path;
}

export async function DocsContentPage({ page }: { page: SourcePage }) {
  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownUrl(page).url;
  // Long aggregate pages cap the right-rail table of contents at h2. The hub
  // does this so its card sections don't crowd the rail; the changelog index
  // does it because its h3 subsections ("New features" / "Updates" / "Fixes")
  // repeat verbatim under every week and are meaningless out of context, so a
  // depth-3 rail lists the same four labels many times over. Per-week pages
  // keep depth 3 — their subsections are unique and short.
  const isLongIndex = page.url === '/getting-started' || page.url === '/changelog';
  const maxTocDepth = isLongIndex ? 2 : 3;
  // The product index is the front page: it opens with the dish map instead of
  // the ordinary page head. Exact equality keeps that off every guide.
  const isFrontPage = PRODUCTS.some((entry) => entry.match === page.url);
  const toc = isFrontPage
    ? []
    : page.data.toc.filter((item) => item.depth >= 2 && item.depth <= maxTocDepth);
  // The RSS subscribe affordance lives on the changelog index only — that is
  // where a reader decides to follow releases; dated entries stay quiet.
  const isChangelogIndex = page.url === '/changelog';
  // The changelog keeps its own quiet reading surface — no feedback prompt on
  // its index or dated entries.
  const isChangelog = page.slugs[0] === CHANGELOG_SLUG;
  const related = isChangelog ? null : getRelatedGuides(source.getPageTree(), page);
  const section = getSectionName(page);
  const minutes = await getReadingMinutes(page);

  return (
    // Our own "Keep reading" list replaces the library's previous/next cards.
    <DocsPage role="main" toc={toc} full={page.data.full} footer={{ enabled: false }}>
      {isFrontPage ? (
        <HomeIntro title={page.data.title} description={page.data.description} />
      ) : (
        <header className="mw-page-head">
          {section ? <p className="mw-eyebrow">{section}</p> : null}
          <h1>{page.data.title}</h1>
          {page.data.description ? <p className="mw-lead">{page.data.description}</p> : null}
          <div className="mw-leader mw-page-actions">
            <span className="mw-minutes">{minutes} min read</span>
            <div>
              <MarkdownCopyButton markdownUrl={markdownUrl} />
              <ViewOptionsPopover
                markdownUrl={markdownUrl}
                githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/${canonicalSourcePath(page)}`}
              />
              {isChangelogIndex ? (
                <a
                  href="/changelog/feed.xml"
                  title="Subscribe to the changelog RSS feed"
                  className={buttonVariants({
                    color: 'secondary',
                    size: 'sm',
                    className: 'gap-2 [&_svg]:size-3.5 [&_svg]:text-fd-muted-foreground',
                  })}
                >
                  <Rss aria-hidden="true" />
                  Subscribe
                </a>
              ) : null}
            </div>
          </div>
        </header>
      )}
      <DocsBody>
        <MDX components={getMDXComponents({ a: createRelativeLink(source, page) })} />
      </DocsBody>
      <RelatedGuides data={related} />
      {isChangelog ? null : <PageFeedback key={page.url} />}
      <footer className="mw-foot">
        <span>MenuWright is made by Axiomancer Labs LLC.</span>
        <a href="https://menuwright.com/privacy">Privacy</a>
        <a href="https://menuwright.com/terms">Terms</a>
      </footer>
    </DocsPage>
  );
}
