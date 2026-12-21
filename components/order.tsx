'use client';

import { recipientError } from '../lib/recipient';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleQuestionMark, Minus, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { localizeStore, media, productPath } from '../lib/shop';
import { type Details, uid } from '../lib/model';
import { createOrder, getQuote, lostStock } from '../lib/operations';
import { useCart } from './cart';
import { useStore } from './store';
import { paymentPath, useAction, useShopText } from './account-ui';

function EmptyCart() {
  const { t, href } = useShopText();
  return <div className="surface empty">
    <ShoppingBasket size={36} aria-hidden />
    <h2>{t('Корзина пока пуста')}</h2>
    <Link className="button" href={href("/#products")}>{t('Перейти к товарам')}</Link>
  </div>;
}

export function CartContents() {
  const { t, href, money, text } = useShopText();
  const { db } = useStore();
  const { ready, lines, total, shortage, empty, change } = useCart();
  if (!ready) return <p role="status">{t('Загружается корзина…')}</p>;
  if (!lines.length) return <EmptyCart />;

  return <div className="order-layout">
    <ul className="surface cart-lines">
      {lines.map(({ product, quantity, stock }) =>
        <li className={stock ? 'cart-line' : 'cart-line basket-unavailable'} key={product.id}>
          <div className="cart-photo"><Image src={media(product.image)} alt="" fill sizes="64px" /></div>
          <div className="cart-product">
            <Link href={href(productPath(product.slug))}>{product.name}</Link>
            <span className="muted">{money(product.price)} {t('за шт.')}</span>
            {!stock ? <span>{text('Нет в наличии', 'Out of stock')}</span> :
              stock < quantity && <span className="field-error">{text('Осталось', 'Only available')} {stock}</span>}
          </div>
          <div className="quantity">
            <button type="button" aria-label={t('Уменьшить количество') + ': ' + product.name} disabled={!stock || quantity <= 1} onClick={() => change(product.id, -1)}><Minus size={15} /></button>
            <span aria-live="polite">{quantity}</span>
            <button type="button" aria-label={t('Увеличить количество') + ': ' + product.name} disabled={quantity >= Math.min(stock, 99)} onClick={() => change(product.id, 1)}><Plus size={15} /></button>
          </div>
          <strong>{stock ? money(product.price * quantity) : '—'}</strong>
          <button className="icon-button" type="button" aria-label={t('Удалить') + ': ' + product.name} onClick={() => change(product.id, 0)}><Trash2 size={18} /></button>
        </li>)}
    </ul>
    <aside className="surface summary">
      <h2>{t('Ваш заказ')}</h2>
      <div className="total"><span>{text('Товары', 'Items')}</span><strong>{money(total)}</strong></div>
      <ul>
        <li>{t('Самовывоз')}<span>{text('Бесплатно', 'Free')}</span></li>
        <li>{t('Доставка')}<span>{money(db.tariff)}</span></li>
      </ul>
      {shortage || empty
        ? <p role="alert" className="field-error">{empty ? text('Выберите товары в наличии.', 'Choose an item in stock.') :
          text('Уменьшите количество до доступного.', 'Reduce quantities to match available stock.')}</p>
        : <Link href={href('/checkout/')} className="button">{t('К оформлению заказа')}</Link>}
    </aside>
  </div>;
}

export function Checkout() {
  const { t } = useShopText();
  const { user, ready } = useStore();
  if (!ready) return <p role="status">{t('Загружается заказ…')}</p>;
  return <CheckoutForm key={user?.id} customerEmail={user?.role === 'customer' ? user.email : ''} />;
}

function DeliveryAddress({ address }: { address?: string }) {
  const { text } = useShopText();
  const [open, setOpen] = useState(false);
  const help = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!help.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return <div className="field">
    <div className="address-label">
      <label htmlFor="delivery-address">{text('Адрес доставки в России', 'Address in Russia')}</label>
      <span className="address-help" ref={help}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true); }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setOpen(false); }}>
        <button type="button" aria-label={text('Как выбирается пункт выдачи?', 'How is the pickup point selected?')}
          aria-describedby="address-hint" aria-expanded={open}
          onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setOpen(true); }}
          onBlur={() => setOpen(false)} onClick={() => setOpen(value => !value)}>
          <CircleQuestionMark size={17} aria-hidden />
        </button>
        <span role="tooltip" id="address-hint" aria-hidden={!open}>
          {text('Менеджер выберет ближайший к адресу пункт выдачи.', 'We’ll choose the collection point nearest this address.')}
        </span>
      </span>
    </div>
    <textarea id="delivery-address" required rows={2} name="address" defaultValue={address} autoComplete="street-address" maxLength={350}
      placeholder={text('Индекс, город, улица, дом, квартира', 'Postcode, city, street, building, apartment')} />
  </div>;
}

const draftKey = 'alifba-checkout-language';
type CheckoutDraft = Details & { owner: string; reviewed: string; expires: number };

function checkoutDraft(owner: string, locale: string) {
  try {
    const draft: CheckoutDraft = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
    if (draft && draft.owner === owner && draft.locale !== locale && draft.expires > Date.now()
        && Array.isArray(JSON.parse(draft.reviewed)?.[2])) return draft;
  } catch { /* An incomplete draft can be ignored. */ }
}

function CheckoutForm({ customerEmail }: { customerEmail: string }) {
  const { t, text, href, money, locale } = useShopText();
  const { db, run, user } = useStore();
  const { lines, total, shortage, empty } = useCart();
  const router = useRouter();
  const { busy, submit } = useAction();
  const form = useRef<HTMLFormElement>(null);
  const owner = user?.id ?? 'guest';
  const [draft] = useState(() => checkoutDraft(owner, locale));
  // Orders are newest first. Capture the recipient once so tab updates never overwrite edits.
  const [recipient] = useState(() => {
    if (draft) return draft;
    const last = db.orders.find(order => user
      ? user.role === 'customer' && order.userId === user.id
      : sessionStorage.getItem('alifba-guest-' + order.id) === order.key);
    return { name: last?.name ?? '', phone: last?.phone ?? '' };
  });
  const [method, setMethod] = useState<Details['method']>(draft?.method === 'delivery' ? 'delivery' : 'pickup');
  const [store, setStore] = useState(draft && db.stores[draft.store] ? draft.store : 0);
  const [error, setError] = useState('');
  const [created, setCreated] = useState('');
  const delivery = method === 'delivery';
  const tariff = delivery ? db.tariff : 0;
  const quote = getQuote(db, method);
  const [reviewed, setReviewed] = useState(draft?.reviewed ?? quote);
  const changed = quote !== reviewed;
  const requestId = useRef('');
  const stores = db.stores.map(item => localizeStore(item, locale));

  useEffect(() => {
    sessionStorage.removeItem(draftKey);
    function save() {
      if (!form.current || busy || created) return;
      const data = Object.fromEntries(new FormData(form.current));
      sessionStorage.setItem(draftKey, JSON.stringify({
        ...data, owner, locale, method, store, reviewed, expires: Date.now() + 60000,
      }));
    }
    window.addEventListener('alifba-language', save);
    return () => window.removeEventListener('alifba-language', save);
  }, [owner, locale, method, store, reviewed, busy, created]);

  // If the tab was reloaded after the write but before navigation, resume the same order.
  useEffect(() => {
    const key = sessionStorage.getItem('alifba-submitting');
    if (!key) return;
    const saved = db.orders.find(order => order.key === key);
    if (saved) {
      sessionStorage.setItem('alifba-guest-' + saved.id, key);
      router.replace(href(paymentPath(saved.id)));
    }
    sessionStorage.removeItem('alifba-submitting');
  }, []);

  function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) || '').trim();
    const details: Details = {
      name: field('name'), phone: field('phone'), email: field('email'), method, store, locale,
      carrier: field('carrier') === 'СДЭК' ? 'СДЭК' : 'Почта России',
      address: delivery ? field('address') : '',
    };
    const invalid = recipientError(details);
    if (invalid) return setError(invalid);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) return setError(t('Введите корректную электронную почту.'));
    if (changed || shortage || empty) return;
    setError('');
    submit(async () => {
      const key = requestId.current ||= uid();
      sessionStorage.setItem('alifba-submitting', key);
      const order = await run((draft, actor) => createOrder(draft, actor, details, key, reviewed));
      setCreated(order.id);
      if (!customerEmail) sessionStorage.setItem('alifba-guest-' + order.id, key);
      sessionStorage.removeItem('alifba-submitting');
      router.replace(href(paymentPath(order.id)));
    });
  }

  if (created) return <p role="status">{text('Оформляем заказ…', 'Placing your order…')}</p>;
  if (!lines.length) return <>
    {changed && <p role="alert" className="field-error">{lostStock(db, reviewed)
      ? text('Заказ не создан. Товар закончился.', 'Order not placed. The item is out of stock.')
      : text('Корзина изменилась в другой вкладке. Проверьте заказы.', 'Basket changed in another tab. Check your orders.')}</p>}
    <EmptyCart />
  </>;
  return <form ref={form} className="order-layout checkout-form" onSubmit={placeOrder} onInput={() => setError('')}>
    <section className="surface order-step">
      <h2>{text('Получатель', 'Recipient')}</h2>
      <label className="field">
        {text('ФИО', 'Full name')}
        <input required name="name" autoComplete="name" defaultValue={recipient.name} maxLength={120} />
      </label>
      <div className="checkout-pair">
        <label className="field">
          {t('Электронная почта')}
          <input required type="email" name="email" autoComplete="email" defaultValue={customerEmail || draft?.email} readOnly={!!customerEmail} maxLength={254} />
        </label>
        <label className="field">
          {text('Телефон', 'Phone')}
          <input required type="tel" name="phone" autoComplete="tel" defaultValue={recipient.phone} maxLength={25} />
        </label>
      </div>
      <h2>{t('Получение заказа')}</h2>
      <fieldset className="checkout-pair">
        <legend className="sr-only">{t('Способ получения')}</legend>
        {(['pickup', 'delivery'] as const).map(option =>
          <label key={option} className="choice">
            <input type="radio" name="method" value={option} checked={method === option}
              onChange={() => { setMethod(option); if (!changed) setReviewed(getQuote(db, option)); }} />
            <span>{option === 'pickup' ? t('Самовывоз') : t('Доставка')}
              <small>{option === 'pickup' ? text('Бесплатно', 'Free') : money(db.tariff)}</small>
            </span>
          </label>)}
      </fieldset>
      {delivery ? <>
        <label className="field">
          {text('Перевозчик', 'Carrier')}
          <select name="carrier" defaultValue={draft?.carrier}>
            <option value="Почта России">{text('Почта России', 'Russian Post')}</option>
            <option value="СДЭК">{text('СДЭК', 'CDEK')}</option>
          </select>
        </label>
        <DeliveryAddress address={draft?.address} />
      </> : <>
        <label className="field">
          {t('Пункт самовывоза')}
          <select value={store} onChange={event => setStore(Number(event.target.value))}>
            {stores.map((item, index) => <option key={index} value={index}>{item.address}</option>)}
          </select>
        </label>
        <p className="muted">{stores[store].address}<br />{stores[store].hours}</p>
      </>}
    </section>
    <aside className="surface summary">
      <h2>{t('Состав заказа')}</h2>
      <ul>{lines.filter(line => line.stock > 0).map(({ product, quantity }) =>
        <li key={product.id}>
          <div>{product.name}<small>{money(product.price)} × {quantity}</small></div>
          <span>{money(product.price * quantity)}</span>
        </li>)}
        <li>{delivery ? t('Доставка') : t('Самовывоз')}<span>{tariff ? money(tariff) : text('Бесплатно', 'Free')}</span></li>
      </ul>
      <div className="total"><span>{t('Итого')}</span><strong>{money(total + tariff)}</strong></div>
      <p>{delivery
        ? text('Оплатите заказ через ЮKassa в течение часа после оформления.', 'Pay via YooKassa within an hour of placing your order.')
        : text('Оплата в магазине при получении. Заберите заказ в течение 7 дней после уведомления о готовности.', 'Pay in store on collection. Collect within 7 days of the ready notification.')}</p>
      <p className="checkout-terms">
        <Link href={href('/terms/')} target="_blank">{text('Условия покупки', 'Terms of sale')}</Link> · <Link href={href('/privacy/')} target="_blank">{text('Конфиденциальность', 'Privacy')}</Link>
      </p>
      {error && <p className="field-error" role="alert">{error}</p>}
      {shortage || empty
        ? <p className="field-error" role="alert">{text('Заказ не создан. Изменилось наличие. ', 'Order not placed. Stock has changed. ')}<Link href={href('/cart/')} className="text-link">{text('Проверьте корзину', 'Check basket')}</Link></p>
        : changed
          ? <><p className="field-error" role="alert">{lostStock(db, reviewed)
            ? text('Заказ не создан. Товара не хватает. Проверьте состав и итоговую сумму.', 'Order not placed. Insufficient stock. Review the items and total.')
            : text('Заказ изменился. Проверьте состав и итоговую сумму.', 'Your order has changed. Review the items and total.')}</p>
            <button type="button" key="review" className="button button-outline" onClick={() => setReviewed(quote)}>{text('Принять изменения', 'Accept changes')}</button></>
          : <button type="submit" key="place" className="button" disabled={busy}>{text('Оформить заказ', 'Place order')}</button>}
    </aside>
  </form>;
}
