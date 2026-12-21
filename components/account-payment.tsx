'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { CheckCircle2, CreditCard, Clock3, Store } from 'lucide-react';
import { check, type Order } from '../lib/model';
import { payment } from '../lib/operations';
import { Breadcrumbs } from './cards';
import { useStore } from './store';
import { PaymentNotice, canPay, DeliveryName, OrderDeadline, OrderSummary, PaymentState } from './account-order';
import { orderPath, useAction, useShopText } from './account-ui';

function Purchase({ order, guestKey }: { order: Order; guestKey: string | null }) {
  const { t, text, href, money } = useShopText();
  const { run, user } = useStore();
  const { busy, submit } = useAction();
  const paid = order.payment === 'paid';
  const pickup = order.method === 'pickup';
  const active = order.payment === 'active';
  const stopped = order.status === 'cancelled' || !!order.cancelRequest;
  const title = text('Заказ №', 'Order #') + order.id;
  const state = order.status === 'cancelled' ? text('Заказ отменён', 'Order cancelled')
    : order.cancelRequest ? text('Запрошена отмена', 'Cancellation requested')
    : paid ? t('Оплата прошла') : pickup ? text('Заказ оформлен', 'Order placed')
    : active ? text('Оплата через ЮKassa', 'Pay with YooKassa')
    : order.payment === 'unpaid' ? text('Заказ оформлен', 'Order placed')
    : <PaymentState order={order} />;
  const Icon = stopped || order.payment === 'pending' ? Clock3 : paid ? CheckCircle2 : pickup ? Store : CreditCard;

  function act(action: 'open' | 'pay' | 'fail') {
    submit(async () => {
      await run((draft, actor) => {
        check((actor?.role === 'customer' && actor.id === order.userId) ||
          (actor?.role !== 'customer' && guestKey === order.key), text('Войдите в аккаунт', 'Sign in to your account'));
        payment(draft, order.id, order.key, action, order.paymentId);
      });
    });
  }

  return <div className="container inner">
    <Breadcrumbs current={title} />
    <h1>{title}</h1>
    <div className="order-layout">
      <section className="surface order-step account-detail">
        <div className="account-payment" role="status"><Icon size={28} aria-hidden /><h2>{state}</h2></div>
        <div>
          <strong><DeliveryName order={order} /></strong>
          <p>{pickup ? text(order.storeName, order.storeEn) : order.address}</p>
          {!stopped && pickup && !paid && <p>{text('Оплата в магазине при получении. Дождитесь сообщения о готовности.', 'Pay in store on collection. Please wait until your order is ready.')}</p>}
          {!stopped && order.payment === 'pending' && <p>{text('Товары в резерве. Результат появится здесь и в личном кабинете.', 'Your items are reserved. The result will appear here and in your account.')}</p>}
          <PaymentNotice order={order} />
          {canPay(order) && <>
            <OrderDeadline key={order.id} order={order} />
            <div className="account-actions">
              <button type="button" className="button" disabled={busy} onClick={() => act(active ? 'pay' : 'open')}>
                {active ? t('Оплатить') : order.payment === 'failed' ? t('Повторить попытку') : text('Перейти к оплате', 'Proceed to payment')} · {money(order.total)}
              </button>
              {active && <button type="button" disabled={busy} className="account-link" onClick={() => act('fail')}>{t('Отменить оплату')}</button>}
            </div>
          </>}
        </div>
        <div className="account-actions account-shipment">
          {user?.role === 'customer'
            ? <Link className="text-link" href={href(orderPath(order.id))}>{text('Открыть заказ', 'View order')}</Link>
            : !user && <Link className="text-link" href={href(orderPath(order.id))}>{text('Войти для отслеживания заказа', 'Sign in to track your order')}</Link>}
          <Link className="text-link" href={href('/#products')}>{t('Перейти к товарам')}</Link>
        </div>
      </section>
      <OrderSummary order={order} />
    </div>
  </div>;
}

function Payment() {
  const { t, text, href } = useShopText();
  const { db, user, ready } = useStore();
  const orderId = useSearchParams().get('order');
  if (!ready) return <p className="container inner" role="status">{t('Загружается заказ…')}</p>;
  const key = sessionStorage.getItem('alifba-guest-' + orderId);
  const order = db.orders.find(item => item.id === orderId &&
    (user?.role === 'customer' ? user.id === item.userId : key === item.key));
  if (!order) return <div className="container inner">
    <h1>{text('Заказ недоступен', 'Order unavailable')}</h1>
    <Link href={href('/account/')} className="text-link">{user ? text('Мои заказы', 'My orders') : t('Вход')}</Link>
  </div>;
  return <Purchase order={order} guestKey={key} />;
}

export function PaymentPage() {
  return <Suspense><Payment /></Suspense>;
}
