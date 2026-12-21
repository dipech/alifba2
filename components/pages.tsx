'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useStore } from './store';
import { available } from '../lib/model';
import type { PageKey, Item } from '../lib/content';
import './storefront.css';
import { MapPin } from 'lucide-react';
import { AddToCart } from './cart';
import { CartContents, Checkout } from './order';
import { Feedback } from './feedback';
import { Banners } from './banners';
import { Carousel } from './carousel';
import { Breadcrumbs, EventCard, ProductCard } from './cards';
import { SearchResults } from './search-results';
import { useLocale } from './locale';
import { media, localizeProduct, localizeEvent, localizeStore, ozonProductLink } from '../lib/shop';

export { LoginPage } from './account';

export function HomePage() {
  const { t, locale } = useLocale();
  const { db, ready } = useStore();
  if (!ready) return <LoadingPage />;
  const products = db.products.filter(p => !p.hidden);
  const events = db.events.filter(e => !e.hidden);
  return <div className="container home">
    <Banners />
    <div id="products">{products.length ? <Carousel key={products.length} title={t('Товары')}>
      {products.map(product => <ProductCard key={product.id} product={product} />)}
    </Carousel> : <p className="surface empty">{locale === 'ru' ? 'Пока нет товаров' : 'No products yet'}</p>}</div>
    {!!events.length && <Carousel key={events.length} title={t('События')}>{events.map(event => <EventCard key={event.slug} event={event} />)}</Carousel>}
  </div>;
}

export function LocalEntry({ kind }: { kind: 'product' | 'event' }) {
  const slug = useSearchParams().get('slug') ?? '';
  return kind === 'product' ? <ProductPage slug={slug} /> : <EventPage slug={slug} />;
}

function ProductGallery({ product }: { product: Item }) {
  const [selected, setSelected] = useState(0);
  const { locale } = useLocale();
  const { db } = useStore();
  const stock = available(db, product.id);
  const current = Math.min(selected, product.images.length - 1);
  return <div className="product-gallery">
    <div className="detail-image">
      <Image src={media(product.images[current])} alt={product.name} fill priority sizes="(max-width: 760px) 90vw, 560px" />
    </div>
    {product.images.length > 1 && <div className="product-previews">
      {product.images.map((image, index) => <button key={index} type="button" aria-pressed={current === index}
        onClick={() => setSelected(index)} aria-label={`${locale === 'ru' ? 'Фото' : 'Photo'} ${index + 1}`}>
        <Image alt="" src={media(image)} width={54} height={54} />
      </button>)}
    </div>}
    <div className={stock ? 'product-available' : 'product-sold'} role="status">
      {locale === 'ru' ? `Доступно: ${stock} шт.` : `In stock: ${stock}`}
    </div>
  </div>;
}

function useEntryTitle(ready: boolean, name?: string) {
  const { locale } = useLocale();
  useEffect(() => {
    if (ready) document.title = (name || (locale === 'ru' ? 'Страница не найдена' : 'Page not found')) + ' | Alifba';
  }, [ready, name, locale]);
}

export function ProductPage({ slug }: { slug: string }) {
  const { locale, t, href, money } = useLocale();
  const { db, ready } = useStore();
  const item = db.products.find(product => product.slug === slug && !product.hidden);
  useEntryTitle(ready, item && localizeProduct(item, locale).name);
  if (!ready) return <LoadingPage />;
  if (!item) return <NotFoundPage />;
  const product = localizeProduct(item, locale);
  const ozon = ozonProductLink(product.ozonUrl);
  return <div className="container inner">
    <Breadcrumbs current={product.name} />
    <article>
      <div className="product-detail">
        <ProductGallery key={product.slug} product={product} />
        <div className="detail-copy">
          <h1>{product.name}</h1><p className="muted">{t('Артикул')} {product.id}</p>
          <p className="detail-price">{money(product.price)}</p>
          <div className="detail-actions">
            <AddToCart id={product.id} />
            {ozon && <a className="ozon-secondary" href={ozon}>{locale === 'ru' ? 'Купить на Ozon' : 'Buy on Ozon'}</a>}
          </div>
          <Link className="text-link detail-delivery" href={href('/delivery/')}>{t('Доставка и самовывоз')}</Link>
        </div>
      </div>
      <div className="product-information">
        <section><h2>{t('Описание')}</h2><p className="shop-copy">{product.description}</p></section>
        <section><h2>{t('Характеристики')}</h2>
          <dl className="specifications">
            <div><dt>{t('Артикул')}</dt><dd>{product.id}</dd></div>
            {product.characteristics.map((item, index) => <div key={index}><dt>{item.name}</dt><dd>{item.value}</dd></div>)}
          </dl>
        </section>
      </div>
    </article>
  </div>;
}

export function EventPage({ slug }: { slug: string }) {
  const { locale } = useLocale();
  const { db, ready } = useStore();
  const item = db.events.find(event => event.slug === slug && !event.hidden);
  useEntryTitle(ready, item && localizeEvent(item, locale).name);
  if (!ready) return <LoadingPage />;
  if (!item) return <NotFoundPage />;
  const event = localizeEvent(item, locale);
  return <div className="container inner">
    <Breadcrumbs current={event.name} />
    <article className="reading">
      <span className="card-label">{event.label}</span><h1>{event.name}</h1>
      <div className={`event-image event-detail ${event.imageFit === 'contain' ? 'contain' : ''}`}>
        <Image src={media(event.image)} alt={event.name} fill sizes="(max-width: 760px) 95vw, 740px" priority />
      </div>
      <p className="shop-copy">{event.text}</p>
    </article>
  </div>;
}

export function SearchPage() {
  const { t } = useLocale();
  return <div className="container inner">
    <Breadcrumbs current={t('Поиск')} /><h1>{t('Поиск')}</h1>
    <Suspense><SearchResults /></Suspense>
  </div>;
}

export function StoresPage() {
  const { db: { stores, ozonStoreUrl } } = useStore();
  const { locale, t } = useLocale();
  return <div className="container inner">
    <Breadcrumbs current={t('Где купить')} /><h1>{t('Где купить')}</h1>
    <div className="store-grid">
      {stores.map((original, index) => {
        const store = localizeStore(original, locale);
        return <article className="surface store" key={index}>
          <MapPin size={24} aria-hidden /><h2>{store.name}</h2>
          <p>{store.address}</p>{store.hours && <p className="muted">{store.hours}</p>}
          <a className="text-link" href={`tel:${store.tel}`}>{store.phone}</a>
        </article>;
      })}
    </div>
    <a href={ozonStoreUrl} className="button store-ozon">{t('Магазин на Ozon')}</a>
  </div>;
}

export function CartPage() {
  const { t } = useLocale();
  return <div className="container inner"><Breadcrumbs current={t('Корзина')} /><h1>{t('Корзина')}</h1><CartContents /></div>;
}

export function CheckoutPage() {
  const { t } = useLocale();
  return <div className="container inner">
    <Breadcrumbs current={t('Оформление заказа')} parent={{ name: t('Корзина'), href: '/cart/' }} />
    <h1>{t('Оформление заказа')}</h1><Checkout />
  </div>;
}

export function ContactsPage() {
  const { db: { contact } } = useStore();
  const { t, href, locale } = useLocale();
  return <div className="container inner">
    <Breadcrumbs current={t('Контакты')} /><h1>{t('Контакты')}</h1>
    <p><a className="text-link" href={`tel:${contact.tel}`}>{contact.phone}</a> · <Link className="text-link" href={href('/stores/')}>{t('Адреса магазинов')}</Link></p>
    <p><a className="text-link" href={`mailto:${contact.email}`}>{contact.email}</a></p>
    <section className="reading info-section"><h2>{locale === 'ru' ? 'Сведения о продавце' : 'Seller information'}</h2>
      <PageCopy page="seller" />
    </section>
    <section id="feedback" className="reading info-section"><h2>{t('Напишите нам')}</h2><Suspense><Feedback /></Suspense></section>
  </div>;
}

function LoadingPage() {
  const { locale } = useLocale();
  return <p className="container inner" role="status">{locale === 'ru' ? 'Загрузка…' : 'Loading…'}</p>;
}

function PageCopy({ page }: { page: PageKey }) {
  const { locale } = useLocale();
  const { db } = useStore();
  const info = db.pages[page];
  return <>
    {info.image && <Image className="shop-copy-photo" alt="" src={media(info.image)} width={740} height={340} />}
    <p className="shop-copy">{locale === 'en' && info.en || info.ru}</p>
  </>;
}

export function AboutPage() {
  const { t, href } = useLocale();
  return <div className="container inner"><Breadcrumbs current={t('О нас')} />
    <div className="reading"><h1>{t('О нас')}</h1>
      <PageCopy page="about" />
      <Link className="text-link" href={href('/stores/')}>{t('Адреса магазинов')}</Link>
    </div>
  </div>;
}

export function DeliveryPage() {
  const { t, href, locale, money } = useLocale();
  const { db } = useStore();
  return <div className="container inner"><Breadcrumbs current={t('Доставка и оплата')} />
    <div className="reading"><h1>{t('Доставка и оплата')}</h1>
      <section className="info-section"><h2>{t('Доставка и самовывоз')}</h2>
        <p><strong>{locale === 'ru' ? 'Почта России или СДЭК' : 'Russian Post or CDEK'} · {money(db.tariff)}</strong></p>
        <PageCopy page="delivery" />
        <Link className="text-link" href={href('/stores/')}>{t('Адреса и часы работы')}</Link>
      </section>
      <section id="payment" className="info-section"><h2>{locale === 'ru' ? 'Оплата' : 'Payment'}</h2>
        <PageCopy page="payment" />
      </section>
      <section id="returns" className="info-section"><h2>{locale === 'ru' ? 'Возврат и обмен' : 'Returns and exchanges'}</h2>
        <PageCopy page="returns" />
        <Link className="text-link" href={href('/contacts/')}>{t('Контакты')}</Link>
      </section>
      <section id="ozon" className="info-section"><h2>{t('Доставка через Ozon')}</h2>
        <p>{t('Ссылка Ozon в карточке товара открывает маркетплейс. Сроки и стоимость доставки показывает Ozon.')}</p>
      </section>
    </div>
  </div>;
}

export function PolicyPage({ page }: { page: 'terms' | 'privacy' }) {
  const { locale, t, href } = useLocale();
  const title = page === 'terms' ? (locale === 'ru' ? 'Условия покупки' : 'Terms of sale')
    : (locale === 'ru' ? 'Конфиденциальность' : 'Privacy');
  return <div className="container inner"><Breadcrumbs current={title} />
    <div className="reading"><h1>{title}</h1>
      <PageCopy page={page} />
      <div className="shop-copy-links">
        <Link className="text-link" href={href('/delivery/')}>{t('Доставка и оплата')}</Link>
        <Link className="text-link" href={href('/contacts/')}>{t('Контакты')}</Link>
      </div>
    </div>
  </div>;
}

export function NotFoundPage() {
  const { t, href } = useLocale();
  return <div className="container inner"><h1>{t('Страница не найдена')}</h1>
    <p>{t('Попробуйте найти товар или вернитесь на главную.')}</p><Link className="button" href={href('/')}>{t('На главную')}</Link>
  </div>;
}
