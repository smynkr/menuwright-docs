import type { DocsLayoutProps } from 'fumadocs-ui/layouts/docs';
import { Wordmark } from '@/components/brand/wordmark';
import { SideHeading } from '@/components/side-heading';
import { gitConfig } from './shared';

/** Everything both layouts share except the guide list itself. */
export function baseOptions(): Omit<DocsLayoutProps, 'tree'> {
  return {
    nav: {
      title: <Wordmark />,
      url: 'https://menuwright.com',
    },
    sidebar: { components: { Separator: SideHeading } },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
