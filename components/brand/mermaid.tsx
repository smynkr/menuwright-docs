'use client';

import { useEffect, useId, useState } from 'react';
import { useTheme } from 'next-themes';

interface MermaidProps {
  /** Mermaid diagram definition (flowchart, sequenceDiagram, etc.). */
  chart: string;
  /** Optional caption rendered below the diagram. */
  caption?: string;
  /** Preserve a readable intrinsic width on mobile and allow horizontal scroll. */
  mobileScroll?: boolean;
}

/**
 * Renders a Mermaid diagram themed to the MenuWright palette. Re-renders on
 * theme change so diagrams stay legible in both the light and the dark theme.
 *
 * Usage in MDX:
 *   <Mermaid chart={`flowchart LR\n  A --> B`} caption="Request flow" />
 */
export function Mermaid({ chart, caption, mobileScroll = false }: MermaidProps) {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState<string>('');
  const { resolvedTheme } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  useEffect(() => {
    let cancelled = false;

    async function render() {
      try {
        const mermaid = (await import('mermaid')).default;
        const dark = resolvedTheme === 'dark';

        mermaid.initialize({
          startOnLoad: false,
          theme: 'base',
          securityLevel: 'loose',
          themeVariables: {
            fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
            background: 'transparent',
            primaryColor: dark ? '#1b302a' : '#f5eedc',
            primaryTextColor: dark ? '#e3e6dc' : '#21231d',
            primaryBorderColor: dark ? '#5f766b' : '#a69c82',
            lineColor: dark ? '#b1bdb4' : '#5b5a4b',
            secondaryColor: dark ? '#20372f' : '#f1e9d5',
            tertiaryColor: dark ? '#12231e' : '#faf5e8',
            mainBkg: dark ? '#1b302a' : '#f5eedc',
            nodeBorder: dark ? '#5f766b' : '#a69c82',
            clusterBkg: dark ? '#162a24' : '#f8f2e2',
            clusterBorder: dark ? '#32483f' : '#dcd2ba',
            edgeLabelBackground: dark ? '#12231e' : '#faf5e8',
            textColor: dark ? '#b1bdb4' : '#5b5a4b',
          },
          flowchart: { curve: 'basis', htmlLabels: true },
          sequence: { mirrorActors: false },
        });

        const { svg: rendered } = await mermaid.render(`ax-mermaid-${id}`, chart.trim());
        if (!cancelled) {
          setSvg(rendered);
          setError('');
        }
      } catch (cause) {
        if (!cancelled) {
          setError('Diagram unavailable.');
          if (process.env.NODE_ENV !== 'production') {
            console.error('[Mermaid] diagram render failed', cause);
          }
        }
      }
    }

    render();
    return () => {
      cancelled = true;
    };
  }, [chart, resolvedTheme, id]);

  return (
    <figure className="not-prose my-8 overflow-hidden rounded-xl border border-fd-border bg-fd-card">
      {error ? (
        <div className="border-b border-fd-border bg-fd-card/60 p-6 text-sm text-fd-muted-foreground">
          <p className="font-medium text-fd-card-foreground">{error}</p>
          {caption ? <p className="mt-1">The written explanation remains available.</p> : null}
        </div>
      ) : (
        <div className="overflow-x-auto p-6">
          <div
            className={
              mobileScroll
                ? 'flex justify-start [&_svg]:h-auto [&_svg]:min-w-[40rem] [&_svg]:max-w-none sm:justify-center sm:[&_svg]:min-w-0 sm:[&_svg]:max-w-full'
                : 'flex justify-center [&_svg]:h-auto [&_svg]:max-w-full'
            }
            dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
          >
            {svg ? null : <span className="text-sm text-fd-muted-foreground">Rendering diagram…</span>}
          </div>
        </div>
      )}
      {caption ? (
        <figcaption className="border-t border-fd-border px-5 py-3 text-sm leading-6 text-fd-muted-foreground">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
