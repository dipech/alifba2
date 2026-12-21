'use client';

import { useRef, useState } from 'react';
import { useLocale } from './locale';

export function useShopText() {
  const localization = useLocale();
  const { locale } = localization;
  const text = (ru: string, en: string) => locale === 'ru' ? ru : en;
  function date(timestamp: number, time = true) {
    return new Date(timestamp).toLocaleString(text('ru-RU', 'en-GB'), {
      day: 'numeric', month: 'short', year: 'numeric',
      ...(time && { hour: '2-digit', minute: '2-digit' }),
    });
  }
  return { ...localization, text, date };
}

// Keep the form and the error visible when the store rejects an action.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function submit(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await action();
    } catch {
      // The store reports failed transactions to the user.
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, submit };
}

export const orderPath = (order: string) => '/account/?order=' + encodeURIComponent(order);
export const paymentPath = (order: string) => '/payment/?order=' + encodeURIComponent(order);
