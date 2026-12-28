import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { FORK_PATH, INK, PAPER, TOMATO } from './brand';

export const shareImageSize = { width: 1200, height: 630 };

// Read once at module scope, so a missing font fails the build and not a request.
const font = (file: string) => readFileSync(join(process.cwd(), 'assets/fonts', file));
const fraunces = font('Fraunces-SemiBold.ttf');
const geist = font('Geist-Regular.ttf');
const geistMono = font('GeistMono-Medium.ttf');

// The image renderer draws only solid and dashed borders, so the dots are boxes.
const DOTS = Array.from({ length: 90 }, (_, index) => index);

/** The picture shown when a guide is shared: a menu line with the guide's name and reading time. */
export function shareImage({ section, title, description, detail }: {
  section: string;
  title: string;
  description?: string;
  detail: string;
}) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: PAPER,
          color: INK,
          fontFamily: 'Geist',
        }}
      >
        <div style={{ display: 'flex', height: 12, background: TOMATO }} />
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, padding: '52px 72px 54px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <svg width="36" height="54" viewBox="0 0 24 36">
              <path d={FORK_PATH} fill={INK} />
            </svg>
            <div style={{ fontFamily: 'Fraunces', fontSize: 44, letterSpacing: -2 }}>MenuWright</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div style={{ display: 'flex', width: 52, height: 4, background: TOMATO }} />
              <div style={{ fontFamily: 'Geist Mono', fontSize: 24, letterSpacing: 3, textTransform: 'uppercase' }}>
                {section}
              </div>
            </div>
            <div
              style={{
                marginTop: 20,
                fontFamily: 'Fraunces',
                fontSize: title.length > 30 ? 68 : 82,
                lineHeight: 1.05,
                letterSpacing: -2,
                textWrap: 'balance',
              }}
            >
              {title}
            </div>
            {description ? (
              <div
                style={{
                  display: 'block',
                  marginTop: 22,
                  maxWidth: 980,
                  fontSize: 31,
                  lineHeight: 1.4,
                  lineClamp: 2,
                  color: '#5b5a4b',
                }}
              >
                {description}
              </div>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 18, fontFamily: 'Geist Mono', fontSize: 26 }}>
            <div>docs.menuwright.com</div>
            <div style={{ display: 'flex', flex: 1, gap: 8, marginBottom: 9, overflow: 'hidden' }}>
              {DOTS.map((dot) => (
                <div key={dot} style={{ display: 'flex', flexShrink: 0, width: 4, height: 4, borderRadius: 2, background: '#a69c82' }} />
              ))}
            </div>
            <div style={{ color: TOMATO }}>{detail}</div>
          </div>
        </div>
      </div>
    ),
    {
      ...shareImageSize,
      fonts: [
        { name: 'Fraunces', data: fraunces, weight: 600, style: 'normal' },
        { name: 'Geist', data: geist, weight: 400, style: 'normal' },
        { name: 'Geist Mono', data: geistMono, weight: 500, style: 'normal' },
      ],
    },
  );
}
