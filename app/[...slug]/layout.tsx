import { GuideNavigation } from '@/components/guide-navigation';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';
import { ScrollProgress } from '@/components/scroll-progress';
import { getGuideTree } from '@/lib/guides';

export default function Layout({ children }: LayoutProps<'/[...slug]'>) {
  return (
    <GuideNavigation>
      <DocsLayout tree={getGuideTree()} {...baseOptions()}>
        <ScrollProgress />
        {children}
      </DocsLayout>
    </GuideNavigation>
  );
}
