'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { categories, type Category } from '../lib/shop';
import { uid, reserved } from '../lib/model';
import { asMoney, saveItem, saveNews, saveSlide, type Item, type News, type Slide } from '../lib/content';
import { useStore } from './store';
import { field, type Command } from './admin-ui';
import { ContentForm, Field, Pictures, Translation } from './admin-content-fields';

export type Entry = Item | News | Slide;
export type StoreSection = 'products' | 'events' | 'banners';
export const names = { products: 'Товары и остатки', events: 'Новости', banners: 'Баннеры' };

export function StockNotice({ item }: { item: Item }) {
  const { db } = useStore();
  const locked = reserved(db, item.id);
  if (!locked) return null;
  const orders = db.orders.filter(order => !order.shipped && !['done', 'cancelled'].includes(order.status) &&
    order.lines.some(line => line.id === item.id));
  const short = locked > item.stock;
  return <div className={short ? 'admin-notice alert' : 'admin-notice'}>
    {short && <p>Остаток меньше резерва на {locked - item.stock} шт. Новые продажи остановлены. Проверьте заказы.</p>}
    В резерве {locked} шт. {orders.map(order => <a className="ac-order" key={order.id} href={'#orders/' + order.id}>№{order.id}</a>)}
  </div>;
}

function Specifications({ item }: { item?: Item }) {
  const [rows, setRows] = useState(() => item?.characteristics.map((ru, i) => ({
    id: String(i), ru, en: item.en.characteristics[i],
  })) ?? []);
  return <section className="admin-panel admin-stack">
    <div className="admin-row">
      <h2>Характеристики</h2>
      <button type="button" className="admin-btn small" onClick={() => {
        const blank = { name: '', value: '' };
        setRows([...rows, { id: uid(), ru: blank, en: blank }]);
      }}><Plus size={16}/>Добавить</button>
    </div>
    {rows.map(({ id, ru, en }, index) => <div key={id} className="ac-specification">
      <input type="hidden" name="spec" value={id} />
      <div className="ac-pair">
        <Field label="Название характеристики" name={'key' + id} value={ru.name} placeholder="Автор" />
        <Field label="Значение" name={'value' + id} value={ru.value} placeholder="Ли Бардуго" />
      </div>
      <button type="button" className="admin-icon" aria-label={`Убрать характеристику ${index + 1}`}
        onClick={() => setRows(rows.filter(r => r.id !== id))}><X size={18}/></button>
      <Translation>
        <div className="ac-pair">
          <Field label="Название · EN" name={'keyEn' + id} value={en?.name} optional />
          <Field label="Значение · EN" name={'valueEn' + id} value={en?.value} optional />
        </div>
      </Translation>
    </div>)}
    {!rows.length && <small>Здесь можно указать автора, издательство, размер или материал.</small>}
  </section>;
}

export function Editor({ section, current, onSave }: {
  section: StoreSection; current?: Entry; onSave: () => void;
}) {
  const [original] = useState(current);
  const item = original && 'stock' in original ? original : undefined;
  const news = original && 'label' in original ? original : undefined;
  const banner = original && 'title' in original ? original : undefined;
  const [images, setImages] = useState<string[]>(item?.images ?? banner?.images ?? (news ? [news.image] : []));
  const [loading, setLoading] = useState(false);
  const product = section === 'products';
  const event = section === 'events';
  const title = original ? (product ? 'Редактировать товар' : event ? 'Редактировать новость' : 'Редактировать баннер')
    : (product ? 'Новый товар' : event ? 'Новая новость' : 'Новый баннер');
  const label = product ? 'Название товара' : 'Заголовок';
  const text = product ? 'Описание' : event ? 'Текст новости' : 'Подпись';
  const secondary = event ? 'Рубрика' : 'Надзаголовок';
  const back = '#' + section;

  function save(form: FormData): Command {
    const value = (key: string) => field(form, key);
    const hidden = !form.has('published');
    if (product) {
      const pairs = (key: string) => form.getAll('spec').map(id => ({
        name: value('key' + key + id), value: value('value' + key + id),
      }));
      const next: Item = {
        id: value('sku'), slug: item?.slug || uid(), category: value('category') as Category,
        price: asMoney(value('price')), stock: Number(value('stock')), images, image: images[0],
        name: value('name'), description: value('body'), characteristics: pairs(''), ozonUrl: value('ozon'), hidden,
        en: { name: value('nameEn'), description: value('bodyEn'), characteristics: pairs('En') },
      };
      return (db, actor) => saveItem(db, actor, item, next);
    }
    if (event) {
      const next: News = {
        slug: news?.slug || uid(), image: images[0], imageFit: form.has('contain') ? 'contain' : undefined,
        name: value('name'), label: value('secondary'), text: value('body'), hidden,
        en: { name: value('nameEn'), label: value('secondaryEn'), text: value('bodyEn') },
      };
      return (db, actor) => saveNews(db, actor, news, next);
    }
    const next: Slide = {
      id: banner?.id || uid(), title: value('name'), text: value('body'), kicker: value('secondary'), images, hidden,
      en: { title: value('nameEn'), text: value('bodyEn'), kicker: value('secondaryEn') },
    };
    return (db, actor) => saveSlide(db, actor, banner, next);
  }

  return <div className="admin-stack ac-edit">
    <a className="ac-back" href={back}>← {names[section]}</a>
    <h1>{title}</h1>
    <ContentForm save={save} done={onSave} back={back} uploading={loading}>
      <section className="admin-panel admin-stack">
        <Field label={label} name="name" value={item?.name ?? news?.name ?? banner?.title} max={product ? 180 : 100} />
        {product ? <>
          <div className="ac-pair">
            <Field label="Артикул" name="sku" value={item?.id} max={60} readOnly={!!item} />
            <label className="admin-field">Категория
              <select name="category" defaultValue={item?.category}>
                {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <div className="ac-pair">
            <Field label="Цена, ₽" name="price" type="money" value={item && item.price / 100} />
            <Field label="Фактический остаток, шт." name="stock" type="number" value={item?.stock ?? 0} />
          </div>
          <small>Укажите общее количество для обеих точек, включая товар в резерве.</small>
          {item && <StockNotice item={item} />}
          <Field label="Ссылка на этот товар на Ozon · необязательно" type="url" name="ozon" value={item?.ozonUrl} optional max={2048} placeholder="https://www.ozon.ru/product/…" />
        </> : <Field label={secondary} name="secondary" value={news?.label ?? banner?.kicker} max={90} />}
        <Field label={text} name="body" value={item?.description ?? news?.text ?? banner?.text} rows={product ? 5 : event ? 9 : 3} max={section === 'banners' ? 170 : 20000} />
        <Translation>
          <Field label={label + ' · EN'} name="nameEn" optional value={item?.en.name ?? news?.en.name ?? banner?.en.title} max={product ? 180 : 100} />
          {!product && <Field label={secondary + ' · EN'} name="secondaryEn" optional value={news?.en.label ?? banner?.en.kicker} max={90} />}
          <Field label={text + ' · EN'} name="bodyEn" optional value={item?.en.description ?? news?.en.text ?? banner?.en.text}
            rows={event ? 7 : 4} max={section === 'banners' ? 170 : 20000} />
        </Translation>
      </section>
      <section className="admin-panel admin-stack">
        <Pictures images={images} change={setImages} limit={product ? 10 : event ? 1 : 3} loading={loading} setLoading={setLoading} />
        {event && <label className="admin-check"><input name="contain" type="checkbox" defaultChecked={news?.imageFit === 'contain'} />Показывать фото в новости целиком, без обрезки</label>}
      </section>
      {product && <Specifications item={item} />}
      <label className="admin-panel admin-check">
        <input type="checkbox" name="published" defaultChecked={!original?.hidden} />
        <span>Показывать на витрине<small className="admin-sub">Снимите отметку, чтобы сохранить запись скрытой.</small></span>
      </label>
    </ContentForm>
  </div>;
}
