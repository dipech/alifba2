import { memo, useMemo, type ReactNode } from 'react';
import { Link2 } from 'lucide-react';
import type { Note } from '../../lib/requirements/annotations';
import { blocks, number, sections } from './document';

type Highlight = { start: number; end: number; id: string };

export const Reader = memo(function Reader({ notes, inspect }: {
  notes: Note[]; inspect: (ids: string[]) => void;
}) {
  const highlights = useMemo(() => {
    const byBlock = new Map<string, Highlight[]>();
    for (const note of notes) {
      for (const { block, start, end } of note.fragments) {
        const list = byBlock.get(block) ?? [];
        list.push({ start, end, id: note.id });
        byBlock.set(block, list);
      }
    }
    return byBlock;
  }, [notes]);

  // Split at all boundaries so overlapping annotations stay independently accessible.
  function render(id: string) {
    const text = blocks.get(id)!.text;
    const marks = highlights.get(id);
    if (!marks) return text;
    const offsets = [...new Set([0, ...marks.flatMap(m => [m.start, m.end]), text.length])].sort((a, b) => a - b);
    const parts: ReactNode[] = [];
    for (let i = 1; i < offsets.length; i++) {
      const start = offsets[i - 1], end = offsets[i];
      const ids = marks.filter(m => m.start <= start && m.end >= end).map(m => m.id);
      const slice = text.slice(start, end);
      parts.push(!ids.length ? slice :
        <mark key={start} data-notes={ids.join(' ')} role="button" tabIndex={0}
          aria-label={'Открыть комментарии к фрагменту «' + slice + '»'}
          onClick={() => { if (window.getSelection()?.isCollapsed) inspect(ids); }}
          onKeyDown={e => {
            if (!e.ctrlKey && !e.metaKey && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              inspect(ids);
            }
          }}>{slice}</mark>);
    }
    return parts;
  }

  return sections.map((section, n) =>
    <section key={section.id} id={section.id} className="chapter">
      <h2><a href={'#' + section.id} aria-label={'Раздел ' + (n + 1)}>{number(n)}</a>
        <span data-block={section.id}>{render(section.id)}</span></h2>
      {section.items.map((item, i) =>
        <article key={item.id} id={item.id} tabIndex={-1}>
          <h3>
            <a href={'#' + item.id} title="Ссылка на пункт" aria-label={'Перейти к пункту ' + (n + 1) + '.' + (i + 1)}>
              <span>{n + 1}.{i + 1}</span><Link2 size={16} aria-hidden />
            </a>
            <span data-block={item.id}>{render(item.id)}</span>
          </h3>
          {item.blocks.map((block, j) => {
            const id = item.id + '.' + (j + 1);
            if (typeof block === 'string') return <p key={id} data-block={id}>{render(id)}</p>;
            const row = (cells: string[], r: number) => <tr key={r}>
              {cells.map((_, c) => {
                const key = id + '.' + r + '.' + c;
                return !r ? <th scope="col" key={key} data-block={key}>{render(key)}</th>
                  : <td key={key} data-block={key}>{render(key)}</td>;
              })}
            </tr>;
            return <div key={id} className="table-scroll" tabIndex={0} role="region" aria-label={item.title}>
              <table><thead>{row(block.headers, 0)}</thead>
                <tbody>{block.rows.map((cells, k) => row(cells, k + 1))}</tbody></table>
            </div>;
          })}
        </article>)}
    </section>);
});
