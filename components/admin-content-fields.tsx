'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Images, Upload, X } from 'lucide-react';
import { events, media, products } from '../lib/shop';
import { check, type Database, type User } from '../lib/model';
import { useStore } from './store';

export function ContentForm<T = void>({ edited, children, save, done, back, uploading = false, submit = 'Сохранить' }: {
  edited?: boolean;
  children: ReactNode;
  save: (data: FormData) => (db: Database, actor: User | undefined) => T;
  done?: (result: T) => void;
  back?: string;
  uploading?: boolean;
  submit?: string;
}) {
  const { run } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (edited) setSaved(false); }, [edited]);
  return <form className="admin-stack ac-form" onChange={() => { setError(''); setSaved(false); }}
    onSubmit={async e => {
      e.preventDefault();
      if (busy || uploading) return;
      setBusy(true);
      try {
        const result = await run(save(new FormData(e.currentTarget)), true);
        setSaved(true);
        setError('');
        done?.(result);
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : 'Не удалось сохранить изменения';
        const quota = reason instanceof Error && reason.cause instanceof DOMException && reason.cause.name === 'QuotaExceededError';
        setError(quota && edited ? message + ' Попробуйте уменьшить фотографии.' : message);
      } finally { setBusy(false); }
    }}>
    {children}
    <div className="ac-commit">
      {error && <div role="alert" className="admin-notice alert">{error}</div>}
      <div className="admin-actions">
        <button className="admin-btn primary" type="submit" disabled={busy || uploading}>{busy ? 'Сохраняем…' : submit}</button>
        {back && <a className="admin-btn" href={back}>Отмена</a>}
        {saved && <span className="ac-saved" role="status">Изменения сохранены</span>}
      </div>
    </div>
  </form>;
}

export function Field({ label, name, value, optional, rows, type = 'text', max, placeholder, readOnly }: {
  label: string; name: string; value?: string | number; optional?: boolean; rows?: number;
  type?: 'text' | 'url' | 'email' | 'tel' | 'number' | 'money'; max?: number; placeholder?: string; readOnly?: boolean;
}) {
  const common = { name, defaultValue: value, required: !optional, maxLength: max ?? (rows ? 20000 : 255), placeholder, readOnly };
  return <label className="admin-field">{label}
    {rows ? <textarea {...common} rows={rows} /> : <input {...common} type={type === 'money' ? 'text' : type}
      inputMode={type === 'money' ? 'decimal' : type === 'number' ? 'numeric' : undefined}
      min={type === 'number' ? 0 : undefined} step={type === 'number' ? 1 : undefined} />}
  </label>;
}

export function Translation({ children }: { children: ReactNode }) {
  return <details className="ac-translation">
    <summary>Английский перевод <small>Необязательно</small></summary>
    <div className="admin-stack">
      <small>Для каждого пустого поля на английской витрине появится русский текст.</small>
      {children}
    </div>
  </details>;
}

// Limit dimensions before encoding to keep uploads small enough for localStorage.
async function shrink(file: File) {
  check(['image/jpeg', 'image/png', 'image/webp'].includes(file.type), 'Подойдут изображения в формате JPG, PNG или WebP.');
  check(file.size <= 16 * 1024 * 1024, 'Выберите изображение размером до 16 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const source = new Image();
    source.src = url;
    await source.decode();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    check(ctx, 'Не удалось обработать фото.');
    for (const width of [1200, 960, 720, 560]) {
      const ratio = Math.min(1, width / Math.max(source.naturalWidth, source.naturalHeight));
      canvas.width = Math.max(1, Math.round(ratio * source.naturalWidth));
      canvas.height = Math.max(1, Math.round(ratio * source.naturalHeight));
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      let result = canvas.toDataURL('image/webp', .79);
      if (!result.startsWith('data:image/webp')) {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';
        result = canvas.toDataURL('image/jpeg', .77);
      }
      if (result.length < 190000) return result;
    }
    throw new Error('Изображение слишком большое. Попробуйте уменьшить его перед загрузкой.');
  } finally { URL.revokeObjectURL(url); }
}

const library = [...products, ...events].map(p => ({ image: p.image, title: p.name }));
export function Pictures({ images, change, limit, loading, setLoading }: {
  images: string[]; change: (list: string[]) => void; limit: number;
  loading: boolean; setLoading: (flag: boolean) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [browse, setBrowse] = useState(false);
  const [error, setError] = useState('');
  function update(list: string[]) {
    setError('');
    if (limit === 1) list = list.slice(-1);
    if (list.length > limit) { setError(`Можно добавить не более ${limit} фото.`); return; }
    change(list);
    if (limit === list.length) setBrowse(false);
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    if (limit > 1 && files.length + images.length > limit) {
      setError(`Можно добавить не более ${limit} фото. Осталось мест: ${limit - images.length}.`); return;
    }
    setLoading(true);
    try {
      const result = [...images];
      for (const image of files) result.push(await shrink(image));
      update(result);
    } catch (e) {
      setError(e instanceof Error && !(e instanceof DOMException) ? e.message : 'Не удалось прочитать изображение. Выберите другой файл.');
    } finally { setLoading(false); }
  }
  function move(index: number, direction: number) {
    const copy = [...images];
    const [image] = copy.splice(index, 1);
    copy.splice(index + direction, 0, image);
    update(copy);
  }
  return <div className="admin-stack">
    <div className="admin-row">
      <h3>{limit === 1 ? 'Изображение' : `Фотографии · ${images.length} из ${limit}`}</h3>
      <div className="admin-actions">
        <input ref={file} type="file" className="ac-file" aria-label="Загрузить изображения"
          accept="image/jpeg,image/png,image/webp" multiple={limit > 1}
          onChange={event => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            void upload(files);
          }} />
        <button disabled={loading} type="button" className="admin-btn small" onClick={() => file.current?.click()}>
          <Upload size={15} />{loading ? 'Обработка…' : limit === 1 && images.length ? 'Заменить' : 'Загрузить'}
        </button>
        <button type="button" className="admin-btn small" disabled={loading} aria-expanded={browse}
          onClick={() => setBrowse(!browse)}><Images size={15} />Из библиотеки</button>
      </div>
    </div>
    {browse && <div className="ac-library">
      {library.map(({ image, title }) => <button key={image} type="button" title={title} aria-label={title} disabled={loading}
        onClick={() => update([...images, image])}><img src={media(image)} alt="" /></button>)}
    </div>}
    {error && <p className="admin-notice alert" role="alert">{error}</p>}
    {!!images.length && <div className="ac-pictures">
      {images.map((image, i) => <div key={i}>
        <img src={media(image)} alt={`Фотография ${i + 1}`} />
        <div>
          {limit > 1 && <button className="admin-icon" disabled={loading || i === 0} type="button" aria-label={`Фото ${i + 1} влево`} onClick={() => move(i, -1)}><ArrowLeft size={16} /></button>}
          <button className="admin-icon" type="button" disabled={loading} aria-label={`Убрать фото ${i + 1}`} onClick={() => update(images.filter((_, n) => n !== i))}><X size={17} /></button>
          {limit > 1 && <button className="admin-icon" disabled={loading || i === images.length - 1} type="button" aria-label={`Фото ${i + 1} вправо`} onClick={() => move(i, 1)}><ArrowRight size={16} /></button>}
        </div>
      </div>)}
    </div>}
    <small>JPG, PNG или WebP до 16 МБ. {limit === 10 && 'Первое фото станет обложкой.'}</small>
  </div>;
}
