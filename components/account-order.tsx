'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { available, DAY, HOUR, type Order, type ReturnRequest } from '../lib/model';
import { outsideDeliveryArea } from '../lib/recipient';
import { cancel, repeat, requestReturn } from '../lib/operations';
import { useStore } from './store';
import { paymentPath, useAction, useShopText } from './account-ui';

type Props = { order: Order };

export function DeliveryName({ order }: Props) {
  const { text, t } = useShopText();
  if (order.method === 'pickup') return <>{t('Самовывоз')} · {text(order.storeName, order.storeEn).split(',')[0]}</>;
  return <>{order.carrier === 'СДЭК' ? text('СДЭК', 'CDEK') : text('Почта России', 'Russian Post')}</>;
}

function useStages() {
  const { text } = useShopText();
  return {
    new: text('Новый', 'New'), packing: text('В сборке', 'Packing'), ready: text('Готов к выдаче', 'Ready for collection'),
    sent: text('Отправлен', 'Shipped'), done: text('Выполнен', 'Completed'), cancelled: text('Отменён', 'Cancelled'),
  };
}

export function OrderState({ order }: Props) {
  const status = useStages();
  return <span className={'account-state ' + order.status}>{status[order.status]}</span>;
}

function OrderProgress({ order }: Props) {
  const labels = useStages();
  const { text } = useShopText();
  if (order.status === 'cancelled') return <OrderState order={order} />;
  const steps: Order['status'][] = ['new', 'packing', order.method === 'pickup' ? 'ready' : 'sent', 'done'];
  const current = steps.indexOf(order.status);
  return <ol className="order-progress" aria-label={text('Этапы заказа', 'Order progress')}>
    {steps.map((step, index) => <li key={step} aria-current={index === current ? 'step' : undefined}
      className={index <= current ? 'reached' : undefined}>{labels[step]}</li>)}
  </ol>;
}

export function PaymentState({ order }: Props) {
  const { text } = useShopText();
  const returned = order.returns.filter(r => r.state === 'refunded').reduce((sum, item) => sum + item.amount, 0);
  if (order.cancelRequest) return text('Запрошена отмена', 'Cancellation requested');
  if (order.returns.some(request => request.state === 'processing')) return text('Возврат в обработке', 'Refund in progress');
  if (order.returns.some(request => request.state === 'requested')) return text('Заявка на возврат', 'Return requested');
  if (returned) return returned === order.total ? text('Деньги возвращены', 'Refunded') : text('Частичный возврат', 'Partly refunded');
  if (order.payment === 'paid') return text('Оплачен', 'Paid');
  if (order.status === 'cancelled') return text('Без оплаты', 'Not charged');
  if (order.method === 'pickup') return text('Оплата при получении', 'Pay on collection');
  if (order.payment === 'pending') return text('Проверяем оплату', 'Checking payment');
  if (order.payment === 'failed') return text('Оплата не прошла', 'Payment failed');
  if (order.payment === 'active') return text('Оплата начата', 'Payment started');
  return text('Ожидает оплаты', 'Awaiting payment');
}

export function OrderSummary({ order }: Props) {
  const { text, money, t } = useShopText();
  return <aside className="summary surface account-summary">
    <h2>{t('Состав заказа')}</h2>
    <ul>{order.lines.map(line => <li key={line.id}>
      <div>{text(line.name, line.en)}<small>{money(line.price)} × {line.quantity}</small></div>
      <span>{money(line.price * line.quantity)}</span>
    </li>)}
      <li>{order.method === 'pickup' ? t('Самовывоз') : t('Доставка')}<span>{order.tariff ? money(order.tariff) : text('Бесплатно', 'Free')}</span></li>
    </ul>
    <div className="total"><span>{t('Итого')}</span><strong>{money(order.total)}</strong></div>
  </aside>;
}

function ReturnStatus({ request, order }: Props & { request: ReturnRequest }) {
  const { text, money, date } = useShopText();
  const labels = {
    requested: text('Заявка на рассмотрении', 'Return under review'),
    rejected: text('В возврате отказано', 'Return declined'),
    processing: text('Возврат денег в обработке', 'Refund in progress'),
    refunded: text('Деньги возвращены', 'Refund completed'),
  };
  return <section className="account-notice">
    <small>{date(request.created)}</small>
    <strong>{labels[request.state]}{request.state === 'refunded' && ' · ' + money(request.amount)}</strong>
    {request.reason !== order.cancelReason && <div>{request.reason}</div>}
    {request.description && <div>{request.description}</div>}
    {order.lines.filter(line => request.items[line.id]).map(line =>
      <div key={line.id}>{text(line.name, line.en)} × {request.items[line.id]}</div>)}
    {request.decision && (!order.cancelReason || order.shipped) && <div>{request.decision}</div>}
  </section>;
}

export function PaymentNotice({ order }: Props) {
  const { text } = useShopText();
  if (order.dispute) return <p>{text('Платёж на сверке. Свяжитесь с магазином.', 'Payment under review. Contact the shop.')}</p>;
  if (!order.shipped && order.status !== 'cancelled' && outsideDeliveryArea(order)) return <p>
    {text('Доставка только по России. Уточните адрес в магазине.', 'Delivery is only available in Russia. Contact the shop to update the address.')}
  </p>;
  return null;
}

export function canPay(order: Order) {
  return !order.dispute && !outsideDeliveryArea(order) && order.method === 'delivery' && order.status === 'new' && !order.cancelRequest &&
    (order.payment === 'active' || (['unpaid', 'failed'].includes(order.payment) && Date.now() < order.created + HOUR));
}

export function OrderDeadline({ order }: Props) {
  const { text, date } = useShopText();
  const { db: { contact } } = useStore();
  const pickup = order.method === 'pickup';
  const deadline = pickup ? (order.readyAt ?? order.created) + 7 * DAY : order.created + HOUR;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, deadline - Date.now() + 50));
    return () => clearTimeout(timer);
  }, [deadline]);
  if (now < deadline) return <p>
    {pickup ? text('Срок хранения до', 'Held until') : text('Оплатите до', 'Pay by')} <strong>{date(deadline)}</strong>
  </p>;
  if (pickup) return <p>
    {text('Срок хранения истёк. Заказ ещё в резерве. Уточните время выдачи по телефону', 'The collection period has ended. Your order is still reserved. Call us to arrange collection')}{' '}
    <a className="text-link" href={'tel:' + contact.tel}>{contact.phone}</a>
  </p>;
  return <p>{text('Платёж уже начат. Новую попытку создать нельзя.', 'Payment has started. You can only continue this payment.')}</p>;
}

function Cancellation({ order }: Props) {
  const { run } = useStore();
  const { busy, submit } = useAction();
  const { text } = useShopText();
  const [confirm, setConfirm] = useState(false);
  if (order.shipped || order.status === 'done' || order.status === 'cancelled' || order.cancelRequest) return null;
  const request = !['unpaid', 'failed'].includes(order.payment);
  if (!confirm) return <button className="account-link" onClick={() => setConfirm(true)}>
    {request ? text('Запросить отмену', 'Request cancellation') : text('Отменить заказ', 'Cancel order')}
  </button>;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') || '').trim();
    submit(async () => {
      await run((draft, actor) => cancel(draft, actor, order.id, reason || (order.locale === 'ru' ? 'Отказ покупателя' : 'Cancelled by customer')));
      setConfirm(false);
    });
  }

  return <form className="account-notice" onSubmit={onSubmit}>
    <p>{!request
      ? text('Заказ будет отменён, а резерв снят. Восстановить заказ нельзя.', 'This will cancel the order and release the items. This cannot be undone.')
      : order.payment === 'paid'
        ? text('Передадим запрос менеджеру и остановим выполнение заказа.', 'We’ll pause fulfilment and forward your request to our team.')
        : text('Остановим выполнение заказа и проверим, прошёл ли платёж.', 'We’ll pause fulfilment and check whether your payment went through.')}</p>
    <label className="field">{text('Причина отмены (необязательно)', 'Reason for cancellation (optional)')}
      <input name="reason" maxLength={240} />
    </label>
    <div className="account-actions">
      <button className="button" type="submit" disabled={busy}>
        {request ? text('Отправить запрос', 'Send request') : text('Подтвердить отмену', 'Confirm cancellation')}
      </button>
      <button className="account-link" type="button" disabled={busy} onClick={() => setConfirm(false)}>
        {text('Сохранить заказ', 'Keep order')}
      </button>
    </div>
  </form>;
}

function ReturnForm({ order }: Props) {
  const { run } = useStore();
  const { busy, submit } = useAction();
  const { text } = useShopText();
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState('');
  if (order.status !== 'done' || order.returns.some(r => r.state === 'requested' || r.state === 'processing')) return null;
  const refunds = order.returns.filter(r => r.state === 'refunded');
  if (refunds.reduce((sum, r) => sum + r.amount, 0) >= order.total ||
    order.lines.every(line => refunds.reduce((sum, r) => sum + (r.items[line.id] || 0), 0) >= line.quantity)) return null;
  if (!opened) return <button className="account-link" onClick={() => setOpened(true)}>{text('Оформить возврат', 'Request a return')}</button>;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    const reason = String(input.get('reason') || '').trim();
    const description = String(input.get('description') || '').trim();
    if (!reason || !description) return setError(text('Заполните оба поля.', 'Complete both fields.'));
    submit(async () => {
      await run((draft, actor) => requestReturn(draft, actor, order.id, reason, description));
      setOpened(false);
    });
  }
  return <form className="account-notice" onSubmit={onSubmit} onInput={() => setError('')}>
    <h3>{text('Возврат по заказу №', 'Return for order #')}{order.id}</h3>
    <label className="field">{text('Причина возврата', 'Reason for return')}
      <input required name="reason" maxLength={200} />
    </label>
    <label className="field">{text('Описание', 'Description')}
      <textarea required name="description" rows={3} maxLength={1200} />
    </label>
    {error && <p role="alert" className="field-error">{error}</p>}
    <div className="account-actions">
      <button type="submit" disabled={busy} className="button">{text('Отправить заявку', 'Submit request')}</button>
      <button type="button" disabled={busy} className="account-link" onClick={() => setOpened(false)}>{text('Закрыть', 'Close')}</button>
    </div>
  </form>;
}

function RepeatOrder({ order }: Props) {
  const { run } = useStore();
  const { busy, submit } = useAction();
  const { text, href } = useShopText();
  const [missing, setMissing] = useState<{ id: string; name: string; count: number; quantity: number }[]>();
  async function addAgain() {
    const unavailable = await run((draft, actor) => {
      repeat(draft, actor, order.id);
      return order.lines.flatMap(line => {
        const count = available(draft, line.id);
        return count >= line.quantity ? [] :
          [{ id: line.id, name: text(line.name, line.en), count, quantity: line.quantity }];
      });
    });
    setMissing(unavailable);
  }
  return <>
    <button className="button button-outline" disabled={busy} onClick={() => submit(addAgain)}>
      <RotateCcw size={16} aria-hidden />{text('Повторить заказ', 'Order again')}
    </button>
    {missing && <div role="status" className="account-notice">
      {missing.length
        ? missing.map(item => <p key={item.id}>{item.name} — {item.count
          ? text(`доступно ${item.count} из ${item.quantity}`, `only ${item.count} of ${item.quantity} available`)
          : text('нет в продаже', 'unavailable')}.</p>)
        : <p>{text('Товары в корзине по текущим ценам.', 'Items are in your basket at current prices.')}</p>}
      <Link href={href('/cart/')} className="text-link">{text('Перейти в корзину', 'View basket')}</Link>
    </div>}
  </>;
}

export function OrderDetails({ order }: Props) {
  const { db: { contact } } = useStore();
  const { text, date, href, t } = useShopText();
  const pickup = order.method === 'pickup';
  return <>
    <div className="order-layout">
      <section className="surface order-step account-detail">
        <OrderProgress order={order} />
        <div aria-live="polite">
          <div className="account-row">
            {!order.returns.length && <strong><PaymentState order={order} /></strong>}
            <small>{date(order.created)}</small>
          </div>
          <PaymentNotice order={order} />
          {order.cancelReason && <p>{text('Причина отмены', 'Cancellation reason')} — {order.cancelReason}</p>}
          {order.cancelRequest && <p>{text('Выполнение заказа приостановлено до проверки.', 'Your order is on hold pending review.')}</p>}
          {canPay(order) && <>
            <OrderDeadline order={order} />
            <Link href={href(paymentPath(order.id))} className="button">
              {order.payment === 'active' ? text('Продолжить оплату', 'Continue payment') :
                order.payment === 'failed' ? text('Повторить оплату', 'Retry payment') : t('Оплатить')}
            </Link>
          </>}
          {order.payment === 'pending' && <p>{text('Товары в резерве. Дождитесь подтверждения оплаты.', 'Your items are reserved. Please wait for payment confirmation.')}</p>}
          {order.returns.map(request => <ReturnStatus key={request.id} request={request} order={order} />)}
        </div>
        <div className="account-shipment">
          <h2><DeliveryName order={order} /></h2>
          <p>{pickup ? text(order.storeName, order.storeEn) : order.address}</p>
          {order.point && <p>{text('Пункт выдачи', 'Collection point')} · {order.point}</p>}
          {order.track && <p>{text('Трек-номер', 'Tracking number')} · <strong>{order.track}</strong></p>}
          {order.status === 'ready' && order.readyAt && <OrderDeadline order={order} />}
          {order.status === 'sent' && <p>{order.refusal
            ? text('Отказ в пути зарегистрирован.', 'Refusal in transit registered.')
            : text('Для отказа в пути позвоните в магазин.', 'To refuse a shipment in transit, call us.')}{' '}
            <a className="text-link" href={'tel:' + contact.tel}>{contact.phone}</a></p>}
          <div className="muted">{order.name} · {order.phone}</div>
        </div>
        <div className="account-actions">
          <RepeatOrder order={order} />
          <Cancellation order={order} />
          <ReturnForm order={order} />
        </div>
      </section>
      <OrderSummary order={order} />
    </div>
    <Link href={href('/account/')} className="text-link account-back"><ArrowLeft size={17} />{text('Все заказы', 'All orders')}</Link>
  </>;
}
