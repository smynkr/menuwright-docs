import Link from 'next/link';
import { OpenSearchButton } from '@/components/brand/open-search-button';
import { Wordmark } from '@/components/brand/wordmark';
import { FocusDeadEndHeading } from '@/components/focus-dead-end-heading';

export default function NotFound() {
  return (
    <main className="mw-missing mx-auto flex min-h-dvh max-w-2xl flex-col px-[min(1.5rem,5vw)] py-8">
      <Link href="/" aria-label="MenuWright help, front page" className="self-start">
        <Wordmark />
      </Link>
      <div className="my-auto py-16">
        <p className="mw-eyebrow">Page not found</p>
        <FocusDeadEndHeading>
          <h1 className="mt-5 font-display text-[clamp(2.5rem,1.8rem+2.9vw,3.75rem)] font-[560] leading-none tracking-[-0.025em]">
            This one is off the menu.
          </h1>
        </FocusDeadEndHeading>
        <p className="mw-lead mt-5">
          The link may be old, or the address may have a typo. Search for what you need, or start from the front page.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <OpenSearchButton className="mw-button" />
          <Link href="/" className="mw-link">
            All help guides
          </Link>
        </div>
      </div>
    </main>
  );
}
