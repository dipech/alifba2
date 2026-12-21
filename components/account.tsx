'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, useEffect, type FormEvent } from 'react';
import { ArrowRight, ChevronRight, LogOut, Mail, ShoppingBag } from 'lucide-react';
import { type Order } from '../lib/model';
import { useStore } from './store';
import { Breadcrumbs } from './cards';
import { DeliveryName, OrderDetails, OrderState, PaymentState } from './account-order';
import { orderPath, useAction, useShopText } from './account-ui';

function Login() {
  const { t, text, href } = useShopText();
  const { login, requestCode } = useStore();
  const { submit, busy } = useAction();
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState(false);
  const [code, setCode] = useState('');
  const [selection, setSelection] = useState([0, 0]);
  const [error, setError] = useState('');

  function trackSelection(input: HTMLInputElement) {
    setSelection([input.selectionStart ?? 0, input.selectionEnd ?? 0]);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!challenge) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(t('Введите корректную электронную почту.'));
      const address = email.trim().toLowerCase();
      submit(async () => {
        await requestCode(address);
        setEmail(address);
        setCode('');
        setSelection([0, 0]);
        setChallenge(true);
      });
      return;
    }
    if (code.length !== 6) return;
    if (code !== '123456') {
      const input = event.currentTarget.elements.namedItem('code') as HTMLInputElement;
      setError(text('Неверный код. Попробуйте ещё раз.', 'Incorrect code. Please try again.'));
      input.focus();
      input.select();
      return;
    }
    submit(async () => {
      await login(email, code);
      // Guest access is only for the tab that just placed the order.
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('alifba-guest-')) sessionStorage.removeItem(key);
      }
      setChallenge(false);
      setEmail('');
    });
  }

  return <div className="container inner">
    <Breadcrumbs current={t('Вход')} />
    <form className="surface account-login" onSubmit={onSubmit} onInput={() => setError('')}>
      <Mail size={28} aria-hidden />
      <h1>{challenge ? text('Введите код из письма', 'Enter your email code') : text('Вход и регистрация', 'Sign in or register')}</h1>
      {challenge ? <>
        <p className="muted">{email}</p>
        <div className="account-code">
          <input key="code" autoFocus name="code" inputMode="numeric" autoComplete="one-time-code" required
            aria-label={text('Код из письма, 6 цифр', '6-digit email code')} aria-invalid={!!error}
            aria-describedby={error ? 'login-error' : undefined} value={code} readOnly={busy}
            onChange={event => {
              const input = event.currentTarget;
              const digits = input.value.replace(/\D/g, '').slice(0, 6);
              if (digits !== input.value) {
                const cursor = input.value.slice(0, input.selectionStart ?? 0).replace(/\D/g, '').length;
                input.value = digits;
                input.setSelectionRange(cursor, cursor);
              }
              setCode(digits);
              trackSelection(input);
            }}
            onSelect={event => trackSelection(event.currentTarget)}
            onClick={event => {
              const input = event.currentTarget;
              const rect = input.getBoundingClientRect();
              const index = Math.floor(6 * (event.clientX - rect.left) / rect.width);
              input.setSelectionRange(index, index + 1);
              trackSelection(input);
            }} />
          {Array.from({ length: 6 }, (_, index) => {
            const active = selection[0] === selection[1]
              ? index === Math.min(selection[0], 5)
              : index >= selection[0] && index < selection[1];
            return <span key={index} aria-hidden="true" className={active ? 'active' : ''}>{code[index]}</span>;
          })}
        </div>
      </> : <>
        <p className="muted">{text('Укажите почту, чтобы посмотреть свои заказы или создать аккаунт.', 'Enter your email to view orders or create an account.')}</p>
        <label className="field">{t('Электронная почта')}
          <input key="email" autoFocus type="email" name="email" required autoComplete="email" value={email} readOnly={busy}
            onChange={event => setEmail(event.target.value)} maxLength={254} aria-invalid={!!error} />
        </label>
      </>}
      {error && <p id="login-error" className="field-error" role="alert">{error}</p>}
      <button type="submit" className="button" disabled={busy || (challenge && code.length !== 6)}>
        {challenge ? text('Войти', 'Sign in') : text('Получить код', 'Get code')}<ArrowRight size={17} />
      </button>
      {challenge
        ? <button className="plain-button" type="button" disabled={busy} onClick={() => { setChallenge(false); setError(''); }}>
          {text('Изменить почту', 'Change email')}</button>
        : <Link className="plain-button" href={href('/privacy/')}>{text('Политика конфиденциальности', 'Privacy policy')}</Link>}
    </form>
  </div>;
}

function Orders({ orders }: { orders: Order[] }) {
  const { t, text, href, money, date, locale } = useShopText();
  if (!orders.length) return <div className="surface empty">
    <ShoppingBag size={36} aria-hidden />
    <h2>{text('У вас пока нет заказов', 'No orders yet')}</h2>
    <Link className="button" href={href('/#products')}>{t('Перейти к товарам')}</Link>
  </div>;
  return <ul className="account-list">{orders.map(order =>
    <li key={order.id}>
      <Link href={href(orderPath(order.id))} className="account-item surface" prefetch={false}>
        <div>
          <strong>{text('Заказ №', 'Order #')}{order.id}</strong>
          <small>{date(order.created, false)}</small>
        </div>
        <div className="account-preview">
          <DeliveryName order={order} />
          <small>{order.lines.map(line => locale === 'ru' ? line.name : line.en).join(', ')}</small>
        </div>
        <div>
          <OrderState order={order} />
          <small><PaymentState order={order} /></small>
        </div>
        <strong className="account-amount">{money(order.total)}</strong>
        <ChevronRight className="account-chevron" size={20} aria-hidden />
      </Link>
    </li>)}
  </ul>;
}

function Account({ loginOnly = false }: { loginOnly?: boolean }) {
  const { user, ready, logout, db } = useStore();
  const { busy, submit } = useAction();
  const { text, href } = useShopText();
  const param = useSearchParams().get('order');
  const router = useRouter();
  const accountPath = href('/account/');
  // A session refresh returns a fresh user object while navigation may still be in flight.
  const destination = !ready || !user ? null : user.role !== 'customer' ? '/admin/' : loginOnly ? accountPath : null;
  useEffect(() => {
    // The staff area has a different root layout and requires a document navigation.
    if (destination === '/admin/') window.location.replace((process.env.NEXT_PUBLIC_BASE_PATH ?? '') + destination);
    else if (destination) router.replace(destination);
  }, [destination, router]);

  if (!ready || (user && (user.role !== 'customer' || loginOnly))) return <p className="container inner" role="status">{text('Загрузка…', 'Loading…')}</p>;
  if (!user) return <Login />;

  const orders = db.orders.filter(order => order.userId === user.id).sort((a, b) => b.created - a.created);
  const selected = orders.find(item => item.id === param);
  const section = text('Мои заказы', 'My orders');
  const title = !param ? section : selected ? text('Заказ №', 'Order #') + selected.id : text('Заказ недоступен', 'Order unavailable');
  return <div className="container inner account">
    <Breadcrumbs current={title} parent={param ? { name: section, href: '/account/' } : undefined} />
    <div className="account-heading">
      <h1>{title}</h1>
      <div>
        {user.email}
        <button type="button" className="account-link" disabled={busy} onClick={() => submit(async () => {
          await logout();
          router.replace(href('/login/'));
        })}><LogOut size={15} />{text('Выйти', 'Sign out')}</button>
      </div>
    </div>
    {selected ? <OrderDetails order={selected} key={selected.id} /> : param
      ? <Link className="text-link" href={accountPath}>{section}</Link>
      : <Orders orders={orders} />}
  </div>;
}

export function LoginPage() {
  return <Suspense><Account loginOnly /></Suspense>;
}

export function AccountPage() {
  return <Suspense><Account /></Suspense>;
}
