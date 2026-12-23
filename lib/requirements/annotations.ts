import { stringify } from 'yaml';
import type { Section } from './types';

// Increase only when publishing a new round of review, never on a routine build.
export const revision = 2;
export const sourceVersion = '1.5';
export const documentId = 'alifba-requirements';
export const sourceFile = 'documents/Alifba_требования_и_реализованные_доработки_2026-11-25.md';

export type Block = {
  id: string;
  number: string;
  section: string;
  requirement: string;
  title: string;
  sources: string[];
  text: string;
  position: number;
  row?: string;
  column?: string;
};

export type Fragment = { block: string; start: number; end: number; quote: string };
export type Note = { id: string; fragments: Fragment[]; comment: string };

// Index the same plain text the reader sees. Numbering, controls and notes are outside the anchors.
export function indexSections(sections: Section[]) {
  const blocks = new Map<string, Block>();
  for (const [n, section] of sections.entries()) {
    blocks.set(section.id, {
      id: section.id, number: String(n + 1), section: section.title, requirement: section.id,
      title: section.title, text: section.title, position: blocks.size,
      sources: [...new Set(section.items.flatMap(item => item.sources))],
    });
    for (const [index, item] of section.items.entries()) {
      function add(id: string, text: string, row?: string, column?: string) {
        if (blocks.has(id)) throw new Error('Повторяется код пункта ' + id);
        blocks.set(id, {
          id, text, row, column, section: section.title, position: blocks.size,
          number: (n + 1) + '.' + (index + 1), requirement: item.id, title: item.title, sources: item.sources,
        });
      }
      add(item.id, item.title);
      item.blocks.forEach((value, i) => {
        const key = item.id + '.' + (i + 1);
        if (typeof value === 'string') add(key, value);
        else {
          value.headers.forEach((title, col) => add(key + '.0.' + col, title, undefined, title));
          value.rows.forEach((row, n) => row.forEach((cell, col) =>
            add(key + '.' + (n + 1) + '.' + col, cell, row[0], value.headers[col])));
        }
      });
    }
  }
  return blocks;
}

export type Index = ReturnType<typeof indexSections>;

export function selectedFragments(root: HTMLElement, range: Range) {
  const fragments: Fragment[] = [];
  if (range.collapsed || !root.contains(range.commonAncestorContainer)) return fragments;
  for (const el of root.querySelectorAll<HTMLElement>('[data-block]')) {
    if (!range.intersectsNode(el)) continue;
    const prefix = document.createRange();
    prefix.selectNodeContents(el);
    const text = el.textContent ?? '';
    // A previous highlight may have split the text into multiple text nodes.
    function offset(node: Node, index: number, fallback: number) {
      if (!el.contains(node)) return fallback;
      prefix.setEnd(node, index);
      return prefix.toString().length;
    }
    const from = offset(range.startContainer, range.startOffset, 0);
    const to = offset(range.endContainer, range.endOffset, text.length);
    const raw = text.slice(from, to);
    const quote = raw.trim();
    if (!quote) continue;
    const start = from + raw.indexOf(quote);
    fragments.push({ block: el.dataset.block!, start, end: start + quote.length, quote });
  }
  return fragments;
}

export function exportYaml(notes: Note[], index: Index) {
  return stringify({
    document: documentId,
    revision,
    source_file: sourceFile,
    source_version: sourceVersion,
    offsets: 'UTF-16, zero-based, end exclusive',
    comments: notes.map(note => ({
      id: note.id,
      fragments: note.fragments.map(fragment => {
        const { block, start, end, quote } = fragment;
        const { section, number, requirement, title, sources, text, row, column } = index.get(block)!;
        return {
          section, number, requirement, title, source: sources, block, row, column,
          start, end, quote,
          before: Array.from(text.slice(0, start)).slice(-64).join(''),
          after: Array.from(text.slice(end)).slice(0, 64).join(''),
        };
      }),
      comment: note.comment,
    })),
  }, { lineWidth: 0 });
}
