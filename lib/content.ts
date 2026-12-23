import { translate } from './i18n';
import { audit, check, requireManager, type Database, type Log, type User } from './model';
import {
  assortmentSlides, contact, events, newsBannerSlug, ozonProductLink, ozonStoreUrl, products, socials, stores,
  type Product, type ShopEvent,
} from './shop';

export type Item = Product & { stock: number; hidden: boolean; images: string[] };
export type News = ShopEvent & { hidden: boolean };
type SlideText = { title: string; kicker: string; text: string };
export type Slide = SlideText & { id: string; images: string[]; hidden: boolean; en: SlideText };
export const pageNames = {
  about: 'О нас', delivery: 'Доставка и самовывоз', payment: 'Оплата', returns: 'Возврат и обмен',
  terms: 'Условия покупки', privacy: 'Конфиденциальность', seller: 'Сведения о продавце',
};
export type PageKey = keyof typeof pageNames;
export type PageInfo = { ru: string; en: string; image?: string };
export type Settings = {
  contact: typeof contact; stores: typeof stores; socials: string[][]; ozonStoreUrl: string;
  tariff: number; pages: Record<PageKey, PageInfo>;
};
export type Content = Settings & {
  products: Item[]; events: News[]; slides: Slide[]; newsBannerSlug: string;
};

const defaultPages = {
  privacy: {
    ru: 'Электронная почта нужна для входа в личный кабинет и получения уведомлений о заказе. По телефону мы можем уточнить детали заказа.\n\nЕсли вы выбрали доставку, мы используем указанный адрес, чтобы подобрать ближайшее отделение или пункт выдачи.',
    en: 'We use your email address to sign you in and send order updates. We may call you to confirm order details.\n\nIf you choose delivery, we use your address to find the nearest post office or pickup point.',
  },
  seller: {
    ru: 'Alifba — оптово-розничная сеть в Махачкале и Каспийске.',
    en: 'Alifba is a wholesale and retail chain in Makhachkala and Kaspiysk.',
  },
};

// Match each original translation exactly so edits and optional photos survive upgrades.
const previousPages = {
  privacy: {
    ru: 'В этой демонстрационной версии данные покупателей и заказы остаются в текущем браузере. Вводите только вымышленные контакты и адреса. Письма не отправляются, оплата имитируется. Очистка данных сайта удалит сохранённые изменения.',
    en: 'This demo stores customer information and orders in this browser. Use fictitious contact details and addresses only. Emails and payments are simulated. Clearing site data removes your changes.',
  },
  seller: {
    ru: 'Alifba, Махачкала и Каспийск. Демонстрационная витрина. Реальные покупки и платежи недоступны.',
    en: 'Alifba, Makhachkala and Kaspiysk. This is a demo store. Real purchases and payments are unavailable.',
  },
};

const updatedPages = ['privacy', 'seller'] as const;
export function updateDefaultPages(pages: Settings['pages']) {
  for (const key of updatedPages) {
    for (const locale of ['ru', 'en'] as const) {
      if (pages[key][locale] === previousPages[key][locale]) pages[key][locale] = defaultPages[key][locale];
    }
  }
}

// Historical entries contain shortened previews. Keep the saved audit trail intact.
export function pageLogPreview(log: Log): Log {
  if (log.action !== 'Страницы сайта') return log;
  const key = updatedPages.find(page => pageNames[page] === log.target);
  if (!key) return log;
  const original = previousPages[key];
  const preview = (value: string) => value.split(' · ').map(part => {
    if (part === original.ru.slice(0, 130)) return 'Исходный текст (RU)';
    if (part === original.en.slice(0, 90)) return 'Исходный текст (EN)';
    return part;
  }).join(' · ');
  return { ...log, before: preview(log.before), after: preview(log.after) };
}

export function initialContent(): Content {
  const about = 'Alifba — оптово-розничная сеть в Махачкале и Каспийске. В ассортименте книги, канцелярские товары, игры, игрушки и материалы для творчества.';
  return {
    contact: { ...contact }, stores: structuredClone(stores), socials: structuredClone(socials), ozonStoreUrl,
    products: structuredClone(products).map((p, index) => ({ ...p, images: [p.image], stock: 20 + index % 12, hidden: false })),
    events: structuredClone(events).map(e => ({ ...e, hidden: false })),
    slides: assortmentSlides.map(s => ({
      ...s, images: [...s.images], hidden: false,
      en: { title: translate('en', s.title), kicker: translate('en', s.kicker), text: translate('en', s.text) },
    })),
    newsBannerSlug, tariff: 30000,
    pages: {
      about: { ru: about, en: translate('en', about) },
      delivery: {
        ru: 'Укажите точный адрес. Менеджер выберет ближайшее отделение или пункт выдачи. После отправки трек-номер появится в личном кабинете.\n\nЗабрать заказ бесплатно можно в Махачкале и Каспийске. Срок хранения — 7 дней с момента готовности. Если не успеваете, позвоните нам.',
        en: 'Enter your full address. Our team will choose the nearest collection point. You will find the tracking number in your account once the order ships.\n\nFree collection is available in Makhachkala and Kaspiysk. We hold your order for 7 days once it is ready. Please call us if you need more time.',
      },
      payment: {
        ru: 'Заказ с доставкой оплатите онлайн через ЮKassa в течение часа после оформления. Заказ с самовывозом оплатите в магазине при получении.\n\nЕсли результат оплаты неизвестен, дождитесь проверки. Не оплачивайте заказ повторно. При необходимости свяжитесь с магазином и назовите номер заказа.',
        en: 'For delivery, pay online via YooKassa within an hour of placing your order. For collection, pay in store.\n\nIf a payment is pending, wait for confirmation. Do not pay again. Contact us with your order number if you need help.',
      },
      returns: {
        ru: 'До отправки или выдачи откройте заказ в личном кабинете и запросите отмену. Если посылка в пути, позвоните в магазин.\n\nПосле получения откройте заказ и укажите причину возврата и описание. Для обмена или претензии напишите нам либо позвоните. Менеджер уточнит детали и сообщит, как передать товар.',
        en: 'Before dispatch or collection, request a cancellation in your account. If the parcel has shipped, call the store.\n\nAfter receipt, open the order and describe the reason for your return. For exchanges or complaints, write to us or call. Our team will explain how to return the item.',
      },
      terms: {
        ru: 'Магазин принимает розничные заказы по России. Цены указаны в рублях. Проверьте состав заказа и итоговую сумму перед подтверждением. После оформления изменить состав или способ получения нельзя. Для другой покупки отмените заказ до отправки или выдачи и оформите новый.',
        en: 'Retail orders are available in Russia. Prices are in roubles. Check your items and total before confirming. Items and delivery methods cannot be changed after checkout. To make changes, cancel before dispatch or collection and place a new order.',
      },
      privacy: { ...defaultPages.privacy },
      seller: { ...defaultPages.seller },
    },
  };
}

export function asMoney(value: string) {
  check(/^\d{1,9}([,.]\d{1,2})?$/.test(value), 'Укажите сумму в рублях с точностью до копейки.');
  return Math.round(Number(value.replace(',', '.')) * 100);
}

function unchanged(current: unknown, original: unknown) {
  check(JSON.stringify(current) === JSON.stringify(original), 'Запись уже изменилась. Откройте её заново и проверьте данные.');
}

export function saveItem(db: Database, actor: User | undefined, previous: Item | undefined, next: Item) {
  const user = requireManager(actor);
  check(/^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,59}$/u.test(next.id) && !Object.hasOwn(Object.prototype, next.id),
    'Для артикула используйте буквы, цифры, дефис, точку или подчёркивание. Начните с буквы или цифры.');
  check(next.name && next.description, 'Укажите название и описание товара.');
  check(next.price > 0 && Number.isSafeInteger(next.price), 'Укажите цену больше нуля.');
  check(Number.isSafeInteger(next.stock) && next.stock >= 0, 'Остаток должен быть целым неотрицательным числом.');
  check(!next.ozonUrl || ozonProductLink(next.ozonUrl), 'Укажите ссылку на карточку товара вида https://www.ozon.ru/product/123456/.');
  check(next.images.length > 0 && next.images.length <= 10, 'Добавьте от 1 до 10 фотографий.');
  check(next.characteristics.every(entry => entry.name && entry.value), 'Заполните название и значение каждой характеристики.');
  const index = db.products.findIndex(p => p.id.toLowerCase() === next.id.toLowerCase());
  if (previous) {
    check(next.id === previous.id && next.slug === previous.slug, 'Артикул и адрес существующей карточки нельзя изменить.');
    unchanged(db.products[index], previous);
    db.products[index] = next;
  } else {
    check(index < 0 && !db.products.some(p => p.slug === next.slug), 'Этот артикул уже используется.');
    db.products.unshift(next);
  }
  const summary = (item: Item) => `${item.name} · ${item.price / 100} ₽ · ${item.hidden ? 'скрыт' : 'опубликован'}`;
  if (!previous || JSON.stringify({ ...previous, stock: next.stock }) !== JSON.stringify(next)) {
    audit(db, user, previous ? 'Изменение товара' : 'Новый товар', next.id, previous ? summary(previous) : '', summary(next));
  }
  if (previous?.stock !== next.stock) audit(db, user, 'Фактический остаток', next.id, String(previous?.stock ?? 0), String(next.stock));
}

export function saveNews(db: Database, actor: User | undefined, previous: News | undefined, next: News) {
  const user = requireManager(actor);
  check(next.name && next.label && next.text && next.image, 'Заполните русские поля и выберите изображение новости.');
  const index = db.events.findIndex(e => e.slug === next.slug);
  unchanged(db.events[index], previous);
  if (previous) db.events[index] = next;
  else db.events.unshift(next);
  if (next.hidden && db.newsBannerSlug === next.slug) selectNews(db, user, '');
  audit(db, user, previous ? 'Изменение новости' : 'Новая новость', next.name, previous?.name || '', next.hidden ? 'Скрыта' : 'Опубликована');
}

export function saveSlide(db: Database, actor: User | undefined, previous: Slide | undefined, next: Slide) {
  const user = requireManager(actor);
  check(next.kicker && next.title && next.text && next.images.length && next.images.length <= 3,
    'Заполните русские поля и добавьте от 1 до 3 изображений.');
  const index = db.slides.findIndex(s => s.id === next.id);
  unchanged(db.slides[index], previous);
  if (previous) db.slides[index] = next;
  else db.slides.unshift(next);
  audit(db, user, previous ? 'Изменение баннера' : 'Новый баннер', next.title, previous?.title || '', next.hidden ? 'Скрыт' : 'Опубликован');
}

export function selectNews(db: Database, actor: User | undefined, slug: string) {
  const user = requireManager(actor);
  check(!slug || db.events.some(e => !e.hidden && e.slug === slug), 'Выберите опубликованную новость.');
  audit(db, user, 'Малый баннер', 'Главная', db.events.find(e => e.slug === db.newsBannerSlug)?.name || 'Выключен',
    db.events.find(e => e.slug === slug)?.name || 'Выключен');
  db.newsBannerSlug = slug;
}

export type Collection = 'products' | 'events' | 'slides';
export function reorder(db: Database, actor: User | undefined, collection: Collection, id: string, delta: number) {
  const user = requireManager(actor);
  const items: (Item | News | Slide)[] = db[collection];
  const index = items.findIndex(entry => ('slug' in entry ? entry.slug : entry.id) === id);
  check(index >= 0 && items[index + delta], 'Порядок записей уже изменился.');
  const [entry] = items.splice(index, 1);
  items.splice(index + delta, 0, entry);
  audit(db, user, 'Порядок на витрине', 'name' in entry ? entry.name : entry.title, String(index + 1), String(index + 1 + delta));
}

function validURL(text: string) {
  try {
    const url = new URL(text);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function saveSettings<K extends keyof Settings>(
  db: Database, actor: User | undefined, key: K, original: Settings[K], next: Settings[K],
) {
  const user = requireManager(actor);
  unchanged(db[key], original);
  if (JSON.stringify(original) === JSON.stringify(next)) return;
  if (key === 'tariff') {
    check(typeof next === 'number' && next >= 0 && Number.isSafeInteger(next), 'Проверьте стоимость доставки.');
    audit(db, user, 'Тариф доставки', 'По России', `${db.tariff / 100} ₽`, `${next / 100} ₽`);
  } else {
    if (key === 'socials') check((next as string[][]).every(([, url]) => validURL(url)), 'Для социальных сетей нужны ссылки https://');
    if (key === 'ozonStoreUrl') {
      check(typeof next === 'string' && validURL(next) && /^(www\.)?ozon\.ru$/.test(new URL(next).hostname), 'Укажите адрес магазина на Ozon.');
    }
    const names = { contact: 'Контакты', stores: 'Магазины', socials: 'Социальные сети', ozonStoreUrl: 'Магазин на Ozon', pages: 'Страницы сайта' };
    const label = names[key as keyof typeof names];
    if (key === 'pages') {
      const updated = next as Content['pages'];
      for (const page of Object.keys(pageNames) as PageKey[]) {
        const before = db.pages[page];
        const after = updated[page];
        if (JSON.stringify(before) === JSON.stringify(after)) continue;
        const describe = (info: PageInfo) => [info.ru.slice(0, 130), info.en.slice(0, 90), info.image ? 'С фото' : 'Без фото'].filter(Boolean).join(' · ');
        audit(db, user, label, pageNames[page], describe(before), describe(after));
      }
    } else {
      function describe(value: Settings[K]) {
        if (typeof value === 'string') return value;
        if (Array.isArray(value)) return value.map(entry => Array.isArray(entry) ? entry.join(' · ') :
          [entry.name, entry.address, entry.phone, entry.hours, entry.en.name, entry.en.address, entry.en.hours].filter(Boolean).join(' · ')).join(' / ');
        if (typeof value === 'object' && 'phone' in value) return value.phone + ' · ' + value.email;
        return '';
      }
      audit(db, user, 'Настройки витрины', label, describe(original), describe(next));
    }
  }
  (db as Settings)[key] = next;
}
