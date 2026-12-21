'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Pencil, Plus } from 'lucide-react';
import { useStore } from './store';
import { AdminDialog, AdminSearch, Blank, field, money, type AdminForm } from './admin-ui';
import { Editor, StockNotice, names, type Entry, type StoreSection } from './admin-content-editor';
import { ContentSettings } from './admin-content-settings';
import { available, reserved } from '../lib/model';
import { eventPath, media, productPath } from '../lib/shop';
import { reorder, saveItem, saveNews, saveSlide, selectNews, type Item } from '../lib/content';
import './admin-content.css';

function SmallBanner() {
  const { db, run } = useStore();
  const [saved, setSaved] = useState(false);
  return <section className="admin-panel ac-news">
    <div><h2>Малый баннер</h2><p className="admin-sub">Анонс новости на главной странице</p></div>
    <div>
      <select aria-label="Новость для малого баннера" value={db.newsBannerSlug} onChange={event => {
        const slug = event.target.value;
        setSaved(false);
        run((current, actor) => selectNews(current, actor, slug)).then(() => setSaved(true)).catch(() => {});
      }}>
        <option value="">Не показывать</option>
        {db.events.filter(e => !e.hidden).map(e => <option value={e.slug} key={e.slug}>{e.name}</option>)}
      </select>
      {saved && <small className="ac-saved" role="status">Баннер обновлён</small>}
    </div>
  </section>;
}

function stockForm(item: Item): AdminForm {
  return {
    title: 'Изменить остаток', submit: 'Сохранить',
    fields: <>
      <div><strong>{item.name}</strong><small className="admin-sub">Артикул {item.id}</small></div>
      <StockNotice item={item} />
      <label className="admin-field">Фактический остаток, шт.
        <input type="number" min="0" required defaultValue={item.stock} name="stock" inputMode="numeric" />
        <small>Включите единицы, отложенные для заказов. Резерв вычитается автоматически.</small>
      </label>
    </>,
    command: data => (db, actor) => saveItem(db, actor, item, { ...item, stock: Number(field(data, 'stock')) }),
  };
}

const keyOf = (entry: Entry) => 'slug' in entry ? entry.slug : entry.id;
const titleOf = (entry: Entry) => 'name' in entry ? entry.name : entry.title;
const createLabel = { products: 'Добавить товар', events: 'Добавить новость', banners: 'Добавить баннер' };

export function AdminContent({ section, id }: { section: StoreSection | 'settings'; id?: string }) {
  const { db, run } = useStore();
  const [dialog, setDialog] = useState<AdminForm>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [saved, setSaved] = useState('');
  if (section === 'settings') return <ContentSettings id={id} />;
  const kind = section === 'banners' ? 'slides' : section;
  const list: Entry[] = db[kind];
  const product = section === 'products';
  const event = section === 'events';
  const path = '#' + section;
  if (id) {
    const current = list.find(e => keyOf(e) === id);
    if (!current && id !== 'new') return <Blank>Запись не найдена. <a className="ac-order" href={path}>К списку</a></Blank>;
    return <Editor key={id} section={section} current={current} onSave={() => {
      setQuery('');
      setFilter('');
      setSaved(current ? 'Изменения сохранены' : 'Запись добавлена');
      window.location.hash = path;
    }} />;
  }

  function toggle(entry: Entry) {
    const linked = 'label' in entry && db.newsBannerSlug === entry.slug;
    setDialog({
      title: entry.hidden ? 'Опубликовать на витрине?' : 'Скрыть с витрины?',
      submit: entry.hidden ? 'Опубликовать' : 'Скрыть', danger: !entry.hidden,
      fields: <>
        <strong>{titleOf(entry)}</strong>
        {linked && <p>Анонс этой новости также исчезнет с главной. После публикации его нужно будет выбрать заново.</p>}
        {'stock' in entry && !entry.hidden && <p>Товар исчезнет из корзины и поиска. В оформленных заказах он сохранится.</p>}
      </>,
      command: () => (current, actor) => {
        const hidden = !entry.hidden;
        if ('stock' in entry) saveItem(current, actor, entry, { ...entry, hidden });
        else if ('label' in entry) saveNews(current, actor, entry, { ...entry, hidden });
        else saveSlide(current, actor, entry, { ...entry, hidden });
      },
    });
  }
  const normalized = query.toLowerCase().trim().replaceAll('ё', 'е');
  const results = list.filter(entry => {
    const text = [titleOf(entry), 'stock' in entry ? entry.id : '', 'title' in entry ? entry.en.title : entry.en.name].join(' ');
    if (!text.toLowerCase().replaceAll('ё', 'е').includes(normalized)) return false;
    if (filter === 'hidden') return entry.hidden;
    if (filter === 'shown') return !entry.hidden;
    if (filter === 'empty') return 'stock' in entry && !entry.hidden && !available(db, entry.id);
    if (filter === 'short') return 'stock' in entry && entry.stock < reserved(db, entry.id);
    return true;
  });
  const conflicts = product ? db.products.filter(p => p.stock < reserved(db, p.id)) : [];
  return <div className="admin-stack">
    <div className="admin-title">
      <h1>{names[section]}</h1>
      <a href={path + '/new'} className="admin-btn primary" onClick={() => setSaved('')}><Plus size={18}/>{createLabel[section]}</a>
    </div>
    {saved && <p className="admin-notice" role="status">{saved}</p>}
    {!!conflicts.length && <div className="admin-notice alert admin-row">
      <span>Резерв превышает фактический остаток. Позиций с расхождением — {conflicts.length}.</span>
      <button className="admin-btn small" onClick={() => {setQuery(''); setFilter('short');}}>Проверить</button>
    </div>}
    {section === 'banners' && <><SmallBanner /><h2>Большой баннер</h2></>}
    <section className="admin-panel ac-list">
      <div className="ac-toolbar">
        <AdminSearch label={product ? 'Название или артикул' : 'Поиск по заголовку'} query={query} setQuery={setQuery} />
        <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Фильтр записей">
          <option value="">Все записи</option><option value="shown">На витрине</option><option value="hidden">Скрытые</option>
          {product && <><option value="empty">Нет в наличии</option><option value="short">Расхождения</option></>}
        </select>
        <small role="status">{results.length} из {list.length}</small>
      </div>
      {!results.length && <Blank>Нет подходящих записей</Blank>}
      {results.map((entry, n) => {
        const key = keyOf(entry);
        const title = titleOf(entry);
        const edit = path + '/' + key;
        const stock = 'stock' in entry ? entry : undefined;
        const locked = stock ? reserved(db, stock.id) : 0;
        const preview = stock ? productPath(stock.slug) : ('label' in entry ? eventPath(entry.slug) : '/');
        const image = 'image' in entry ? entry.image : entry.images[0];
        const move = (offset: number) => {
          const delta = list.indexOf(results[n + offset]) - list.indexOf(entry);
          run((current, actor) => reorder(current, actor, kind, key, delta)).catch(() => {});
        };
        return <article className={'ac-entry' + (product ? ' ac-stock' : '')} key={key}>
          <div className="ac-position">
            <button type="button" className="admin-icon" disabled={!n} onClick={() => move(-1)} title="Выше" aria-label={'Выше · ' + title}><ChevronUp size={17} /></button>
            <button type="button" className="admin-icon" disabled={n === results.length - 1} onClick={() => move(1)} title="Ниже" aria-label={'Ниже · ' + title}><ChevronDown size={17} /></button>
          </div>
          <a className="ac-entry-main" href={edit} onClick={() => setSaved('')}>
            <img src={media(image)} alt="" />
            <div>
              <strong>{title}</strong>
              <div className="ac-meta">
                {stock ? <small>{stock.id} · {money(stock.price)}</small> : 'label' in entry && <small>{entry.label}</small>}
                <span className={entry.hidden ? 'ac-muted' : 'ac-live'}>{entry.hidden ? 'Скрыто' : 'На витрине'}</span>
                {event && key === db.newsBannerSlug && <small>Малый баннер</small>}
              </div>
            </div>
          </a>
          {stock && <button className={'ac-stock-btn' + (locked > stock.stock ? ' ac-conflict' : '')}
            title="Изменить остаток" onClick={() => setDialog(stockForm(stock))}>
            <span>{locked > stock.stock ? 'Расхождение' : `Доступно: ${available(db, stock.id)}`} <Pencil size={13} /></span>
            <small>Факт {stock.stock} · Резерв {locked}</small>
          </button>}
          <div className="ac-entry-actions">
            {!entry.hidden && <Link className="admin-icon" title="Открыть на витрине" aria-label={'На витрине · ' + title}
              href={preview} target="_blank" rel="noopener"><ExternalLink size={16}/></Link>}
            <a href={edit} className="admin-btn small" onClick={() => setSaved('')}>Изменить</a>
            <button type="button" className="admin-btn small" onClick={() => toggle(entry)}>{entry.hidden ? 'Опубликовать' : 'Скрыть'}</button>
          </div>
        </article>;
      })}
    </section>
    {dialog && <AdminDialog form={dialog} close={() => setDialog(undefined)} />}
  </div>;
}
