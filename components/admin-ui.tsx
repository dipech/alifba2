'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import type { Database, User } from '../lib/model';
import { useStore } from './store';

export const money = (kopecks: number) => (kopecks / 100).toLocaleString('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: kopecks % 100 ? 2 : 0,
});
export const date = (timestamp: number) => new Date(timestamp).toLocaleString('ru-RU', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function AdminSearch({ query, setQuery, label }: {
  query: string; setQuery: (value: string) => void; label: string;
}) {
  return <label className="admin-search">
    <Search size={18} aria-hidden />
    <input type="search" aria-label={label} placeholder={label} value={query} onChange={e => setQuery(e.target.value)} />
  </label>;
}

export function Blank({ children }: { children: ReactNode }) {
  return <div className="admin-empty" role="status">{children}</div>;
}

export type Command = (db: Database, actor: User | undefined) => void;
export type AdminForm = {
  title: string;
  submit: string;
  danger?: boolean;
  fields: ReactNode;
  command: (data: FormData) => Command;
};

export const field = (form: FormData, key: string) => String(form.get(key) ?? '').trim();

export function AdminDialog({ form, close }: { form: AdminForm; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { run } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    const node = ref.current!;
    const trigger = document.activeElement;
    node.showModal();
    node.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select')?.focus({ preventScroll: true });
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} className="admin-dialog" aria-labelledby="admin-dialog-title"
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <form onChange={() => setError('')} onSubmit={async e => {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      try {
        await run(form.command(new FormData(e.currentTarget)), true);
        close();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Не удалось сохранить изменения');
        setBusy(false);
      }
    }}>
      <div className="admin-title">
        <h2 id="admin-dialog-title">{form.title}</h2>
        <button className="admin-icon" type="button" aria-label="Закрыть" onClick={close} disabled={busy}><X size={20} /></button>
      </div>
      <div className="admin-stack">
        {form.fields}
        {error && <div role="alert" className="admin-notice alert">{error}</div>}
      </div>
      <div className="admin-actions admin-dialog-actions">
        <button className="admin-btn" type="button" onClick={close} disabled={busy}>Назад</button>
        <button className={'admin-btn ' + (form.danger ? 'danger' : 'primary')} type="submit" disabled={busy}>
          {busy ? 'Сохраняем…' : form.submit}
        </button>
      </div>
    </form>
  </dialog>;
}
