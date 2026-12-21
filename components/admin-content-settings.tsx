'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useStore } from './store';
import { field } from './admin-ui';
import { ContentForm, Field, Pictures, Translation } from './admin-content-fields';
import { asMoney, pageNames, saveSettings, type PageKey } from '../lib/content';
import { check, type Database, type User } from '../lib/model';

const sections = { tariff: 'Тариф доставки', contact: 'Контакты', stores: 'Магазины', socials: 'Соцсети и Ozon', ...pageNames };
type Section = keyof typeof sections;

const links: Record<PageKey, string> = {
  about: '/about/', terms: '/terms/', privacy: '/privacy/', payment: '/delivery/#payment',
  returns: '/delivery/#returns', delivery: '/delivery/', seller: '/contacts/',
};

export function ContentSettings({ id }: { id?: string }) {
  const section = id && Object.hasOwn(sections, id) ? id as Section : 'tariff';
  return <div className="admin-stack">
    <h1>Страницы и настройки</h1>
    <div className="ac-settings">
      <nav className="admin-panel ac-menu" aria-label="Настройки витрины">
        {Object.entries(sections).map(([key, title]) => <a href={'#settings/' + key} key={key}
          aria-current={section === key ? 'page' : undefined}>{title}</a>)}
      </nav>
      <SettingsEditor key={section} section={section} />
    </div>
  </div>;
}

function tel(value: string) {
  const number = value.replace(/[()\s-]/g, '');
  check(/^\+?\d{7,15}$/.test(number), 'Проверьте номер телефона.');
  return number;
}

function SettingsEditor({ section }: { section: Section }) {
  const { db } = useStore();
  const [{ contact, stores, socials, ozonStoreUrl, tariff, pages }, setInitial] = useState(db);
  const page = Object.hasOwn(pageNames, section) ? section as PageKey : undefined;
  const [images, setImages] = useState<string[]>(page && pages[page].image ? [pages[page].image] : []);
  const [uploading, setUploading] = useState(false);
  const [changedPhoto, setChangedPhoto] = useState(false);

  function save(form: FormData) {
    const value = (key: string) => field(form, key);
    return (current: Database, actor: User | undefined) => {
      if (section === 'tariff') saveSettings(current, actor, 'tariff', tariff, asMoney(value('tariff')));
      if (section === 'contact') {
        const phone = value('phone');
        saveSettings(current, actor, 'contact', contact, { phone, tel: tel(phone), email: value('email') });
      }
      if (section === 'socials') {
        saveSettings(current, actor, 'socials', socials, socials.map(([name], i) => [name, value('network' + i)]));
        saveSettings(current, actor, 'ozonStoreUrl', ozonStoreUrl, value('ozon'));
      }
      if (section === 'stores') {
        const next = stores.map((store, i) => {
          const name = value('name' + i);
          const address = value('address' + i);
          const phone = value('phone' + i);
          check(name && address, 'Укажите название и адрес магазина.');
          return {
            ...store, name, address, phone, tel: tel(phone), hours: value('hours' + i),
            en: { name: value('nameEn' + i), address: value('addressEn' + i), hours: value('hoursEn' + i) },
          };
        });
        saveSettings(current, actor, 'stores', stores, next);
      }
      if (page) {
        const ru = value('ru');
        check(ru, 'Укажите русский текст.');
        saveSettings(current, actor, 'pages', pages, { ...pages, [page]: { ru, en: value('en'), image: images[0] } });
      }
      return current;
    };
  }
  return <section className="admin-panel admin-stack">
    <div className="admin-row">
      <h2>{sections[section]}</h2>
      {page && <Link className="admin-btn small" href={links[page]} target="_blank" rel="noopener">
        На витрине <ExternalLink size={14} /></Link>}
    </div>
    <ContentForm save={save} done={updated => {setInitial(updated); setChangedPhoto(false);}} uploading={uploading} edited={changedPhoto}>
      {section === 'tariff' && <>
        <p>Одна стоимость доставки по России для Почты России и СДЭК. Самовывоз бесплатный.</p>
        <Field label="Стоимость доставки, ₽" name="tariff" type="money" value={tariff / 100} />
        <p className="admin-notice">Новый тариф применяется только к будущим заказам. Для оформленных заказов сохранится прежняя сумма.</p>
      </>}
      {section === 'contact' && <div className="ac-pair">
        <Field label="Телефон магазина" type="tel" name="phone" value={contact.phone} max={30} />
        <Field label="Электронная почта" type="email" name="email" value={contact.email} />
      </div>}
      {section === 'socials' && <>
        {socials.map(([name, url], i) => <Field label={name} type="url" key={name} name={'network' + i} value={url} />)}
        <Field label="Магазин на Ozon" type="url" name="ozon" value={ozonStoreUrl} />
        <small>Ссылка на магазин появится на странице «Где купить». У товаров свои ссылки.</small>
      </>}
      {section === 'stores' && stores.map((store, index) => <div key={index} className="admin-stack ac-point">
        <h3>Точка самовывоза {index + 1}</h3>
        <div className="ac-pair">
          <Field label="Название" name={'name' + index} value={store.name} />
          <Field label="Телефон" type="tel" name={'phone' + index} value={store.phone} max={30} />
        </div>
        <Field label="Адрес" name={'address' + index} value={store.address} />
        <Field label="Часы работы · необязательно" name={'hours' + index} value={store.hours} optional />
        <Translation>
          <Field label="Название · EN" name={'nameEn' + index} value={store.en.name} optional />
          <Field label="Адрес · EN" name={'addressEn' + index} value={store.en.address} optional />
          <Field label="Часы работы · EN" name={'hoursEn' + index} value={store.en.hours} optional />
        </Translation>
      </div>)}
      {page && <>
        <Field label="Текст на русском" name="ru" value={pages[page].ru} rows={9} />
        <Translation><Field label="Текст · EN" name="en" value={pages[page].en} rows={8} optional /></Translation>
        <Pictures images={images} change={list => {setImages(list); setChangedPhoto(true);}} limit={1} loading={uploading} setLoading={setUploading} />
        {changedPhoto && <small>Сохраните изменения, чтобы обновить изображение.</small>}
      </>}
    </ContentForm>
  </section>;
}
