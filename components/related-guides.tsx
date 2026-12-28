import Link from 'next/link';
import type { RelatedGuide, RelatedGuidesData } from '@/lib/page-context';

const LABELS = { back: 'Start page', previous: 'Previous', next: 'Next' } as const;

type GuideDirection = keyof typeof LABELS;

function GuideLine({ guide, direction }: { guide: RelatedGuide; direction: GuideDirection }) {
  return (
    <li>
      <Link href={guide.url} className="mw-guide">
        <span className="mw-leader">
          <span className="mw-guide-title">{guide.title}</span>
          <span className="mw-minutes">{LABELS[direction]}</span>
        </span>
      </Link>
    </li>
  );
}

export function RelatedGuides({ data }: { data: RelatedGuidesData | null }) {
  if (!data) return null;

  return (
    <section aria-labelledby="related-guides-title" className="mw-guides not-prose border-t border-fd-border pt-8">
      <h2 id="related-guides-title" className="mw-eyebrow">
        Keep reading
      </h2>
      <ul className="mt-2">
        {data.next ? <GuideLine guide={data.next} direction="next" /> : null}
        {data.previous ? <GuideLine guide={data.previous} direction="previous" /> : null}
        <GuideLine guide={data.root} direction="back" />
      </ul>
    </section>
  );
}
