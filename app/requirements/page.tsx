'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { List, MessageSquareText, TextSelect } from 'lucide-react';
import { sourceVersion, type Note, type Fragment } from '../../lib/requirements/annotations';
import { isReviewKey, outdated, readNotes, storageMessage } from '../../lib/requirements/storage';
import { blocks, number, sections } from './document';
import { ReviewPanel, type Panel } from './panel';
import { Reader } from './reader';
import { SelectionButton } from './selection';

function Contents({ close }: { close?: () => void }) {
  const [active, setActive] = useState(sections[0].id);
  const links = useRef<HTMLElement>(null);
  useEffect(() => {
    const chapters = [...document.querySelectorAll<HTMLElement>('.chapter')];
    function update() {
      const current = chapters.filter(c => c.getBoundingClientRect().top <= 148).at(-1);
      setActive(current?.id ?? sections[0].id);
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    const nav = links.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !link || nav.scrollHeight <= nav.clientHeight) return;
    if (link.offsetTop < nav.scrollTop || link.offsetTop + link.offsetHeight > nav.scrollTop + nav.clientHeight)
      nav.scrollTop = link.offsetTop - nav.clientHeight / 2;
  }, [active]);
  return <nav ref={links} aria-label="Содержание">
    {sections.map((s, i) => <a key={s.id} href={'#' + s.id} aria-current={active === s.id ? 'location' : undefined}
      onClick={close}><span>{number(i)}</span>{s.title}</a>)}
  </nav>;
}

export default function Requirements() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState<Panel>();
  const root = useRef<HTMLDivElement>(null);
  const refresh = useCallback(() => {
    try {
      setNotes(readNotes(localStorage, blocks));
      setError('');
    } catch (e) {
      setError(storageMessage(e));
    }
  }, []);
  useEffect(() => {
    function sync(e: StorageEvent) { if (isReviewKey(e.key)) refresh(); }
    refresh();
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', refresh);
    };
  }, [refresh]);
  const inspect = useCallback((ids: string[]) => setPanel({ kind: 'notes', ids }), []);
  const compose = useCallback((fragments: Fragment[]) => {
    document.getSelection()?.removeAllRanges();
    setPanel({ kind: 'compose', fragments });
  }, []);
  function close() { setPanel(undefined); }
  function goTo(id: string) {
    close();
    requestAnimationFrame(() => {
      const target = root.current?.querySelector<HTMLElement>('mark[data-notes~="' + CSS.escape(id) + '"]');
      target?.scrollIntoView({ block: 'center', inline: 'nearest' });
      target?.focus({ preventScroll: true });
    });
  }

  return <>
    <header>
      <div className="wrap toolbar">
        <a href="#start" aria-label="Alifba · В начало документа">
          <Image unoptimized src={(process.env.NEXT_PUBLIC_BASE_PATH ?? '') + '/media/logo.png'} alt="Alifba" width={143} height={33} priority/>
        </a>
        <span className="brand-caption">Интернет-магазин</span>
        <button className="mobile-toc icon" aria-label="Содержание" onClick={() => setPanel({ kind: 'contents' })}>
          <List size={23}/>
        </button>
        <button className="comments" onClick={() => setPanel({ kind: 'notes' })}>
          <MessageSquareText size={18}/><span>Комментарии</span><strong>{notes.length}</strong>
        </button>
      </div>
    </header>
    <div id="start" className="wrap layout">
      <aside><h2>Содержание</h2><Contents/></aside>
      <main>
        <div className="intro">
          <div className="meta">ТЗ версии {sourceVersion} <span>·</span> 21 декабря 2026 года</div>
          <h1>Бизнес-требования</h1>
          <div className="hint"><TextSelect size={18}/> <span>Выделите фрагмент текста, чтобы оставить комментарий.</span></div>
        </div>
        {error && <div role="alert">{error} <button className="text-button" onClick={() =>
          error === outdated ? location.reload() : refresh()}>{error === outdated ? 'Обновить' : 'Повторить'}</button></div>}
        <div ref={root} className="document"><Reader notes={notes} inspect={inspect}/></div>
      </main>
    </div>
    {panel ? <ReviewPanel panel={panel} close={close} notes={notes} refresh={refresh} error={error}
      goTo={goTo} contents={<Contents close={close}/>}/> : <SelectionButton root={root} compose={compose}/>}
  </>;
}
