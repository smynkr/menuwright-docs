import { RootProvider } from 'fumadocs-ui/provider/next';
import './global.css';
import { Fraunces, Geist, Geist_Mono } from 'next/font/google';
import { DocsSearchDialog } from '@/components/docs-search-dialog';
import { Intercom } from '@/components/intercom';
import { PostHogProvider } from '@/components/posthog-provider';
import type { Metadata } from 'next';

// The same three families as menuwright.com. global.css maps them to the
// display, sans and mono roles.
const fraunces = Fraunces({ subsets: ['latin'], axes: ['opsz'], variable: '--font-fraunces' });
const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

const siteDescription =
  'MenuWright documentation — menu engineering for independent restaurants: matrix analysis, dollar-impact recommendations, and POS or CSV integration.';

export const metadata: Metadata = {
  metadataBase: new URL('https://docs.menuwright.com'),
  applicationName: 'MenuWright Docs',
  title: {
    default: 'MenuWright Docs',
    template: '%s · MenuWright Docs',
  },
  description: siteDescription,
  category: 'technology',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    type: 'website',
    siteName: 'MenuWright Docs',
    title: { default: 'MenuWright Docs', template: '%s · MenuWright Docs' },
    description: siteDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: { default: 'MenuWright Docs', template: '%s · MenuWright Docs' },
    description: siteDescription,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={[fraunces.variable, geistSans.variable, geistMono.variable, 'scroll-smooth'].join(' ')}
      suppressHydrationWarning
    >
      <body>
        <PostHogProvider>
          <RootProvider search={{ SearchDialog: DocsSearchDialog }} theme={{ defaultTheme: 'light' }}>
            {children}
          </RootProvider>
          <Intercom />
        </PostHogProvider>
      </body>
    </html>
  );
}
