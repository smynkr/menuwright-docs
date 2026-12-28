import { ImageResponse } from 'next/og';
import { DARK_GREEN, FORK_PATH, PAPER } from '@/lib/brand';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** The Home Screen icon: iPhones do not accept an SVG here. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: DARK_GREEN }}>
        <svg width="93" height="139" viewBox="0 0 24 36">
          <path d={FORK_PATH} fill={PAPER} />
        </svg>
      </div>
    ),
    size,
  );
}
