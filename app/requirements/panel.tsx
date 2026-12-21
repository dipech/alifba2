import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Check, Copy, MessageSquareText, Pencil, Trash2, X } from 'lucide-react';
import { exportYaml, type Fragment, type Note } from '../../lib/requirements/annotations';
import { storageMessage, writeNote } from '../../lib/requirements/storage';
import { blocks } from './document';

export type Panel = { kind: 'contents' } | { kind: 'notes'; ids?: string[] } |
  { kind: 'compose'; fragments: Fragment[] };

function Quotation({ fragments }: { fragments: Fragment[] }) {
  const block = blocks.get(fragments[0].block)!;
  return <>
    <div className="note-section">{block.number}. {block.title}</div>
    <blockquote>{fragments.map(f => f.quote).join('\n')}</blockquote>
  </>;
}

export function ReviewPanel({ panel, close, notes, refresh, goTo, contents, error }: {
  panel: Panel; close: () => void; notes: Note[]; refresh: () => void;
  goTo: (id: string) => void; contents: ReactNode; error: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState<Note>();
  const [deleting, setDeleting] = useState<Note>();
  const [feedback, setFeedback] = useState('');
  const [manual, setManual] = useState('');
  const [copied, setCopied] = useState<Note[]>();
  const [all, setAll] = useState(false);
  const creating = panel.kind === 'compose';
  const ids = !all && panel.kind === 'notes' ? panel.ids : undefined;
  const list = ids ? notes.filter(n => ids.includes(n.id)) : notes;
  const title = creating ? 'Новый комментарий' : editing ? 'Изменить комментарий' :
    deleting ? 'Удалить комментарий?' : panel.kind === 'contents' ? 'Содержание' :
    ids ? 'К выделенному тексту' : 'Комментарии';

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useLayoutEffect(() => {
    if (creating || editing || manual) input.current?.focus();
    else dialog.current?.querySelector('button')?.focus({ preventScroll: true });
    if (manual) input.current?.select();
    dialog.current?.scrollTo(0, 0);
  }, [creating, editing, deleting, manual, all]);

  function back() {
    setFeedback('');
    if (editing) setEditing(undefined);
    else if (deleting) setDeleting(undefined);
    else if (manual) setManual('');
    else close();
  }
  function save(next: Note | null) {
    try {
      writeNote(localStorage, editing ?? deleting ?? null, next);
      refresh();
      if (creating || (deleting && ids && list.length === 1)) close();
      else back();
    } catch (e) {
      setFeedback(storageMessage(e));
    }
  }
  async function copy() {
    const yaml = exportYaml(notes, blocks);
    try {
      await navigator.clipboard.writeText(yaml);
      setCopied(notes);
    } catch {
      setManual(yaml);
    }
  }

  return <dialog ref={dialog} aria-labelledby="panel-title" className={creating || editing || deleting ? 'editor' : 'drawer'}
    onCancel={event => { event.preventDefault(); back(); }}
    onClick={event => {
      if (event.target !== dialog.current || creating || editing) return;
      const rect = dialog.current.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) back();
    }}>
    <div className="panel-heading">
      <h2 id="panel-title">{title}</h2>
      <button className="icon" aria-label="Закрыть" onClick={back}><X size={21}/></button>
    </div>
    <div className="panel-content">
      {(feedback || error) && <p role="alert">{feedback || error}</p>}
      {panel.kind === 'contents' ? contents : creating || editing ? (
        <form onSubmit={event => {
          event.preventDefault();
          const comment = input.current!.value.trim();
          if (!comment) return setFeedback('Введите текст комментария.');
          save({ id: editing?.id ?? crypto.randomUUID(), fragments: creating ? panel.fragments : editing!.fragments, comment });
        }}>
          <Quotation fragments={creating ? panel.fragments : editing!.fragments}/>
          <label>Комментарий
            <textarea required ref={input} rows={5} defaultValue={editing?.comment} placeholder="Что вы хотите уточнить или изменить?"
              onChange={() => setFeedback('')}
              onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit(); }}/>
          </label>
          <div className="actions">
            <button type="button" className="secondary" onClick={back}>Отмена</button>
            <button className="primary" type="submit">Сохранить</button>
          </div>
        </form>
      ) : deleting ? <>
        <p className="note-body">{deleting.comment}</p>
        <div className="actions">
          <button type="button" className="secondary" onClick={back}>Отмена</button>
          <button className="primary" onClick={() => save(null)}>Удалить</button>
        </div>
      </> : manual ? <>
        <label>Браузер не разрешил автоматическое копирование. Скопируйте выделенный текст и отправьте разработчику.
          <textarea ref={input} rows={14} readOnly value={manual} onClick={e => e.currentTarget.select()}/>
        </label>
        <button className="secondary" onClick={back}>К комментариям</button>
      </> : <>
        {ids && <button className="text-button" onClick={() => setAll(true)}>Все комментарии ({notes.length})</button>}
        {!list.length && <div className="empty">
          <MessageSquareText size={30}/>
          <h3>Комментариев пока нет</h3>
          <p>Выделите фрагмент документа и нажмите «Комментировать». Замечания сохраняются в этом браузере до смены редакции.</p>
          <button className="secondary" onClick={close}>К документу</button>
        </div>}
        {list.map(note => <div key={note.id} className="note">
          <Quotation fragments={note.fragments}/>
          <p className="note-body">{note.comment}</p>
          <div className="note-actions">
            <button className="text-button" onClick={() => goTo(note.id)}>К тексту <ArrowUpRight size={16}/></button>
            <button className="icon" aria-label="Изменить" title="Изменить" onClick={() => setEditing(note)}><Pencil size={17}/></button>
            <button className="icon" aria-label="Удалить" title="Удалить" onClick={() => setDeleting(note)}><Trash2 size={17}/></button>
          </div>
        </div>)}
      </>}
    </div>
    {panel.kind === 'notes' && !ids && !editing && !deleting && !manual && notes.length > 0 &&
      <footer className="export">
        {copied === notes && <p className="success" role="status"><Check size={16}/> Скопировано в формате YAML</p>}
        <button className="primary" onClick={copy}><Copy size={17}/> Скопировать комментарии</button>
      </footer>}
  </dialog>;
}
