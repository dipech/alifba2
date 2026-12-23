'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { emptyDatabase, ensureCashier, seed } from '../lib/seed';
import { updateDefaultPages } from '../lib/content';
import { addUser, migrateProvider, nextDue, normalizeEmail, processDue } from '../lib/operations';
import { check, DAY, uid, type Database, type User } from '../lib/model';

type Transaction<T> = (db: Database, actor: User | undefined) => T;
type Store = {
  db: Database;
  ready: boolean;
  user: User | undefined;
  run: <T>(fn: Transaction<T>, inline?: boolean) => Promise<T>;
  requestCode: (email: string) => Promise<void>;
  login: (email: string, code: string) => Promise<User>;
  logout: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
const KEY = 'alifba-store-v1';
const TAB = 'alifba-session';
const legacyCart = 'alifba-cart-v1';

function load(raw: string | null): Database {
  if (raw !== null) {
    const value = JSON.parse(raw);
    check(value?.version === 1 && Array.isArray(value.orders), 'Неизвестная версия данных магазина');
    ensureCashier(value);
    migrateProvider(value);
    updateDefaultPages(value.pages);
    return value;
  }
  const db = seed();
  const old = localStorage.getItem(legacyCart);
  if (old) {
    try {
      const cart = JSON.parse(old);
      for (const p of db.products) {
        const n = cart?.[p.id];
        if (Number.isInteger(n) && n > 0) db.cart[p.id] = Math.min(99, n);
      }
    } catch {
      /* Ignore an unreadable legacy cart, never overwrite it. */
    }
  }
  return db;
}

function identity(db: Database) {
  const token = sessionStorage.getItem(TAB);
  const session = db.sessions.find((s) => s.id === token && s.expires > Date.now());
  return session ? db.users.find((u) => u.id === session.userId && !u.blocked && u.verified) : undefined;
}

// A Web Lock serializes writers, but different browser processes can still
// see the previous localStorage snapshot for the rest of the same event turn.
// Let storage notifications drain before reading and after publishing a write.
async function exclusive<T>(fn: () => Promise<T>, write: boolean): Promise<T> {
  if (!navigator.locks) return fn();
  return navigator.locks.request(KEY, async () => {
    if (write) await settle();
    return fn();
  });
}
function settle() {
  return new Promise<void>((resolve) => setTimeout(resolve, 25));
}
function message(error: unknown) {
  const en = document.documentElement.lang === 'en';
  if (error instanceof DOMException && error.name === 'QuotaExceededError')
    return location.pathname.endsWith('/checkout/')
      ? (en ? 'Storage full. Order not placed. Try again or contact the shop.'
        : 'Недостаточно места в браузере. Заказ не создан. Повторите попытку или свяжитесь с магазином.')
      : (en ? 'Storage full. Changes were not saved.' : 'Недостаточно места в браузере. Изменения не сохранены.');
  if (error instanceof Error && !(error instanceof DOMException) && !(error instanceof SyntaxError))
    return error.message;
  return en
    ? 'Cannot access saved data. Check browser settings.'
    : 'Не удалось прочитать или сохранить данные. Проверьте настройки браузера.';
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [{ db, user, ready }, setSnapshot] = useState<{ db: Database; user?: User; ready: boolean }>(() => ({
    db: emptyDatabase(),
    ready: false,
  }));
  const [error, setError] = useState('');
  const commit = useCallback(async <T,>(fn?: Transaction<T>, onSuccess?: (result: T) => void, inline = false) => {
    try {
      return await exclusive(async () => {
        const raw = localStorage.getItem(KEY);
        const copy = load(raw);
        if (nextDue(copy) <= Date.now()) processDue(copy);
        const result = fn?.(copy, identity(copy)) as T;
        for (const id of Object.keys(copy.cart)) {
          if (!copy.products.some((p) => p.id === id && !p.hidden)) delete copy.cart[id];
        }
        const updated = JSON.stringify(copy);
        if (updated !== raw) {
          localStorage.setItem(KEY, updated);
          await settle();
          check(localStorage.getItem(KEY) === updated, 'Данные изменились в другой вкладке. Повторите действие.');
        }
        if (fn) setError('');
        onSuccess?.(result);
        setSnapshot({ db: copy, user: identity(copy), ready: true });
        return result;
      }, !!fn);
    } catch (e) {
      if (!inline) setError(message(e));
      if (inline && e instanceof DOMException) throw new Error(message(e), { cause: e });
      throw e;
    }
  }, []);
  const run = useCallback(<T,>(fn: Transaction<T>, inline = false) => commit(fn, undefined, inline), [commit]);
  const challenge = useRef('');
  const requestCode = useCallback(
    async (email: string) => {
      const address = normalizeEmail(email);
      const en = document.documentElement.lang === 'en';
      await commit((copy) => {
        const existing = copy.users.find((u) => u.email === address);
        check(!existing?.blocked, en ? 'Account disabled' : 'Доступ к аккаунту закрыт');
        if (!existing) addUser(copy, address, 'customer');
        copy.mail.push({
          id: uid(),
          time: Date.now(),
          to: address,
          subject: en ? 'Alifba sign-in' : 'Вход в Alifba',
          body: en ? 'Your Alifba sign-in code is 123456.' : 'Код для входа в Alifba — 123456.',
        });
      });
      challenge.current = address;
    },
    [commit],
  );
  const login = useCallback(
    async (email: string, code: string) => {
      const token = uid();
      return commit(
        (copy) => {
          const address = normalizeEmail(email);
          const en = document.documentElement.lang === 'en';
          check(
            code === '123456' && challenge.current === address,
            en ? 'Request a new code' : 'Запросите новый код',
          );
          const account = copy.users.find((u) => u.email === address);
          check(account && !account.blocked, en ? 'Account unavailable' : 'Аккаунт недоступен');
          account.verified = true;
          copy.sessions.push({ id: token, userId: account.id, expires: Date.now() + 30 * DAY });
          return account;
        },
        () => {
          challenge.current = '';
          sessionStorage.setItem(TAB, token);
        },
      );
    },
    [commit],
  );
  const logout = useCallback(
    () =>
      commit(
        (copy) => {
          copy.sessions = copy.sessions.filter((s) => s.id !== sessionStorage.getItem(TAB));
        },
        () => sessionStorage.removeItem(TAB),
      ),
    [commit],
  );

  const currentToken = ready && user ? sessionStorage.getItem(TAB) : null;
  useEffect(() => {
    // A duplicated tab may inherit sessionStorage. Give it a separate session
    // while preserving the original expiry and keeping revocation global.
    let release: (() => void) | undefined;
    let closed = false;
    const sync = () => {
      void commit().catch(() => {});
    };
    function onStorage(e: StorageEvent) {
      if (e.key === KEY || e.key === null) sync();
    }
    function onVisible() {
      if (!document.hidden) sync();
    }
    async function init() {
      const token = currentToken;
      if (!token || !navigator.locks) {
        sync();
        return;
      }
      await navigator.locks.request(TAB + token, { ifAvailable: true }, async (lock) => {
        if (closed) return;
        if (!lock) {
          const newToken = uid();
          await commit(
            (copy) => {
              const current = copy.sessions.find((x) => x.id === token);
              if (current) copy.sessions.push({ ...current, id: newToken });
              return !!current;
            },
            (ok) => {
              if (ok) sessionStorage.setItem(TAB, newToken);
            },
          );
        } else {
          sync();
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
      });
    }
    void init().catch((e) => setError(message(e)));
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      closed = true;
      release?.();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [commit, currentToken]);
  useEffect(() => {
    if (!ready) return;
    const due = nextDue(db);
    if (!Number.isFinite(due)) return;
    const timer = setTimeout(
      () => void commit().catch(() => {}),
      Math.max(20, Math.min(2 ** 30, due - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [db, ready, commit]);
  useEffect(() => {
    if (error && ready) {
      const timer = setTimeout(() => setError(''), 6500);
      return () => clearTimeout(timer);
    }
  }, [error, ready]);
  if (error && !ready) return <div className="container inner" role="alert">
    <p>{error}</p>
    <button className="button" onClick={() => void commit().then(() => setError('')).catch(() => {})}>
      {document.documentElement.lang === 'en' ? 'Try again' : 'Повторить'}
    </button>
  </div>;
  return (
    <Context.Provider value={{ db, ready, user, run, requestCode, login, logout }}>
      {children}
      {error && (
        <div className="store-alert" role="alert">
          <span>{error}</span>
          {ready && (
            <button type="button" aria-label="OK" onClick={() => setError('')}>
              ×
            </button>
          )}
        </div>
      )}
    </Context.Provider>
  );
}
export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}
