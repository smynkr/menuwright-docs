import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import type { MDXComponents } from 'mdx/types';
import { Update } from './mintlify-shims';
import { DishMap } from './brand/dish-map';
import { Card, Cards, GuideMenu } from './brand/guide-menu';
import { Mermaid } from './brand/mermaid';
import { ProcessFlow } from './brand/process-flow';
import { GuideScroller } from './guide-scroller';

// defaultMdxComponents already registers Callout (see
// fumadocs-ui/dist/mdx.js) — the migration codemod (tools/mintlify-to-fumadocs.mjs)
// maps Mintlify's Note/Tip/Warning -> Callout and Columns -> Cards, so those
// need no extra registration here. Card and Cards are ours: guides are set as
// lines on a menu. The rest is what Mintlify content needs beyond the defaults.
export function getMDXComponents(extra: MDXComponents = {}): MDXComponents {
  return {
    ...defaultMdxComponents,
    // Keep Fumadocs' scroll area reachable in browsers that require an explicit tab stop.
    table: (props) => (
      <GuideScroller className="mw-table relative overflow-auto prose-no-margin my-6">
        <table {...props} />
      </GuideScroller>
    ),
    ...extra,
    Accordion,
    Accordions,
    Card,
    Cards,
    DishMap,
    GuideMenu,
    Step,
    Steps,
    Tab,
    Tabs,
    Update,
    Mermaid,
    ProcessFlow,
  };
}
