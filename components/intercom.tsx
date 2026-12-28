'use client';

import { useEffect } from 'react';
import { INK, TOMATO } from '@/lib/brand';

const INTERCOM_APP_ID = 'okr3tqrw'; // Source: docs.json integrations.intercom.appId.

declare global {
  interface Window {
    intercomSettings?: { app_id: string; action_color: string; background_color: string };
  }
}

export function Intercom() {
  useEffect(() => {
    const existing = document.querySelector(`script[data-intercom-app-id="${INTERCOM_APP_ID}"]`);
    if (existing) return;

    window.intercomSettings = { app_id: INTERCOM_APP_ID, action_color: TOMATO, background_color: INK };
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://widget.intercom.io/widget/${INTERCOM_APP_ID}`;
    script.dataset.intercomAppId = INTERCOM_APP_ID;
    document.head.appendChild(script);
  }, []);

  return null;
}
