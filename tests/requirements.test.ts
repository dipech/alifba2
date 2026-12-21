import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'yaml';
import { blocks, sections } from '../app/requirements/document';
import { documentId, exportYaml, revision, type Note } from '../lib/requirements/annotations';
import { readNotes, writeNote, outdated } from '../lib/requirements/storage';

function store() {
  const values: Record<string, string> = {};
  return Object.defineProperties(values, {
    getItem: { value: (k: string) => values[k] ?? null },
    setItem: { value: (k: string, value: string) => { values[k] = value; } },
    removeItem: { value: (k: string) => { delete values[k]; } },
  }) as unknown as Storage;
}

const first: Note = {
  id: 'one',
  fragments: [{ block: 'AUTH-02.2', quote: '30 дней', start: 16, end: 23 }],
  comment: 'Срок: «30 дней»?\n# При входе с чужого компьютера 📱',
};
const second = { ...first, id: 'two', comment: 'Как завершить сеанс?' };

test('Новая редакция удаляет только предыдущие замечания к ТЗ', () => {
  const storage = store();
  storage.setItem(documentId + ':revision', String(revision - 1));
  storage.setItem(documentId + ':notes:' + (revision - 1) + ':one', JSON.stringify(first));
  storage.setItem('alifba-store-v1', 'данные магазина');
  storage.setItem('other-app', 'данные другого проекта');
  assert.deepEqual(readNotes(storage, blocks), []);
  assert.equal(storage.getItem(documentId + ':notes:' + (revision - 1) + ':one'), null);
  assert.equal(storage.getItem('alifba-store-v1'), 'данные магазина');
  assert.equal(storage.getItem('other-app'), 'данные другого проекта');
  writeNote(storage, null, first);
  assert.deepEqual(readNotes(storage, blocks), [first]);
  assert.deepEqual(readNotes(storage, blocks), [first]);
  storage.setItem(documentId + ':revision', String(revision + 1));
  const snapshot = JSON.stringify(storage);
  assert.throws(() => readNotes(storage, blocks), { message: outdated });
  assert.throws(() => writeNote(storage, first, null), { message: outdated });
  assert.equal(JSON.stringify(storage), snapshot);
});

test('Отдельные комментарии к одной цитате и защита от устаревшей правки', () => {
  const storage = store();
  writeNote(storage, null, second);
  writeNote(storage, null, first);
  assert.deepEqual(readNotes(storage, blocks), [first, second]);
  const edited = { ...first, comment: 'Изменено в соседней вкладке' };
  writeNote(storage, first, edited);
  assert.throws(() => writeNote(storage, first, null), /другой вкладке/);
  writeNote(storage, second, null);
  assert.deepEqual(readNotes(storage, blocks), [edited]);
});

test('YAML сохраняет порядок, точный текст и координаты без сведений об авторе', () => {
  const storage = store();
  assert.ok(sections.length >= 12);
  for (const [id, block] of [...blocks].reverse()) {
    assert.ok(block.text.trim() && block.sources.length, id);
    writeNote(storage, null, { id, comment: first.comment,
      fragments: [{ block: id, start: 0, end: block.text.length, quote: block.text }] });
  }
  const doc = parse(exportYaml(readNotes(storage, blocks), blocks));
  assert.deepEqual(doc.comments.map((n: Note) => n.id), [...blocks.keys()]);
  for (const note of doc.comments) {
    const original = blocks.get(note.id)!;
    assert.equal(note.comment, first.comment);
    assert.deepEqual(Object.keys(note), ['id', 'fragments', 'comment']);
    assert.equal(note.fragments[0].quote, original.text);
    assert.deepEqual(note.fragments[0].source, original.sources);
  }
});
