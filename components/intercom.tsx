'use client';

import { LoaderCircle, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { INK, TOMATO } from '@/lib/brand';

const INTERCOM_APP_ID = 'okr3tqrw'; // Source: docs.json integrations.intercom.appId.
const GIVE_UP_AFTER_MS = 12_000;

type Messenger = { (...args: unknown[]): void; q: unknown[][] };

declare global {
  interface Window {
    Intercom?: Messenger;
    intercomSettings?: { app_id: string; action_color: string; background_color: string };
  }
}

const placed = 'fixed bottom-[min(1.25rem,20px)] right-[min(1.25rem,5vw)] z-30 text-white shadow-lg print:hidden';
const focusRing =
  'transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fd-ring focus-visible:ring-offset-2 focus-visible:ring-offset-fd-background motion-reduce:transition-none';

// The email link replaces the button that was just pressed, so it takes over the
// focus and is read out, unless the reader has moved on by then.
function takeOverFocus(link: HTMLAnchorElement | null) {
  if (document.activeElement === document.body) link?.focus();
}

/**
 * The chat button. Intercom's script sets cookies for all of menuwright.com and
 * tells Intercom who is reading, so it loads only when a visitor opens the chat.
 * From then on Intercom shows its own button in the same place.
 */
export function Intercom() {
  const [chat, setChat] = useState<'closed' | 'opening' | 'open' | 'failed'>('closed');

  function open() {
    setChat('opening');
    window.intercomSettings = { app_id: INTERCOM_APP_ID, action_color: TOMATO, background_color: INK };
    // Calls made before the script arrives wait in `q`, as in Intercom's own snippet.
    const waiting = ((...args: unknown[]) => void waiting.q.push(args)) as Messenger;
    waiting.q = [];
    window.Intercom = waiting;
    waiting('onShow', () => setChat('open'));
    waiting('show');

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://widget.intercom.io/widget/${INTERCOM_APP_ID}`;
    script.onerror = () => setChat('failed');
    document.head.append(script);
    setTimeout(() => setChat((now) => (now === 'opening' ? 'failed' : now)), GIVE_UP_AFTER_MS);
  }

  if (chat === 'open') return null;
  if (chat === 'failed') {
    return (
      <a
        href="mailto:support@menuwright.com"
        ref={takeOverFocus}
        style={{ backgroundColor: TOMATO }}
        className={`${placed} ${focusRing} max-w-[90vw] rounded-2xl px-5 py-3 text-sm font-medium`}
      >
        The chat didn’t load. Email us instead.
      </a>
    );
  }
  const Icon = chat === 'opening' ? LoaderCircle : MessageSquare;
  return (
    <button
      type="button"
      onClick={open}
      disabled={chat === 'opening'}
      aria-label={chat === 'opening' ? 'Opening the chat' : 'Chat with us'}
      style={{ backgroundColor: TOMATO }}
      className={`${placed} ${focusRing} flex size-[48px] items-center justify-center rounded-full enabled:hover:scale-105`}
    >
      <Icon aria-hidden="true" className={chat === 'opening' ? 'size-[20px] animate-spin motion-reduce:animate-none' : 'size-[20px]'} />
    </button>
  );
}
