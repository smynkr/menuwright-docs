import Link from 'next/link';
import { DishMap } from './dish-map';

/** The front page's opening: what MenuWright does, where to start, and the dish map it all leads to. */
export function HomeIntro({ title, description }: { title: string; description?: string }) {
  return (
    <header className="mw-home-intro">
      <div>
        <p className="mw-eyebrow">MenuWright help</p>
        <h1>{title}</h1>
        {description ? <p className="mw-lead">{description}</p> : null}
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/menuwright/getting-started" className="mw-button">
            Get started <span aria-hidden="true">→</span>
          </Link>
          <a href="https://menuwright.com/#demo" className="mw-link">
            Try the live sample
          </a>
        </div>
      </div>
      <DishMap caption="Twelve dishes at a made-up trattoria. The dashed lines are this menu’s own cutoffs." />
    </header>
  );
}
