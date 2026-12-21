import { documentId, revision, type Index, type Note, type Fragment } from './annotations';

const versionKey = documentId + ':revision';
const prefix = documentId + ':notes:';
const current = prefix + revision + ':';
export const outdated = 'Доступна новая редакция. Обновите страницу, чтобы продолжить.';
export const unavailable = 'Нет доступа к комментариям. Проверьте настройки хранения данных в браузере.';

export function isReviewKey(key: string | null) {
  return key === null || key === versionKey || key.startsWith(prefix);
}

// Each note has its own key. Simultaneous additions in two tabs cannot overwrite one another.
function checkEdition(storage: Storage) {
  const saved = Number(storage.getItem(versionKey));
  if (saved > revision) throw new Error(outdated);
  if (!Number.isSafeInteger(saved) || saved < 0) throw new Error(unavailable);
  if (saved < revision) {
    for (const key of Object.keys(storage)) {
      if (key.startsWith(prefix) && Number(key.slice(prefix.length).split(':')[0]) < revision) storage.removeItem(key);
    }
    storage.setItem(versionKey, String(revision));
  }
}

function validFragment(f: Fragment, index: Index) {
  const block = index.get(f?.block);
  return block && Number.isInteger(f.start) && Number.isInteger(f.end) &&
    f.start >= 0 && f.end > f.start && f.end <= block.text.length &&
    block.text.slice(f.start, f.end) === f.quote;
}

export function readNotes(storage: Storage, index: Index) {
  checkEdition(storage);
  const notes: Note[] = [];
  for (const key of Object.keys(storage)) {
    if (!key.startsWith(current)) continue;
    const raw = storage.getItem(key);
    if (!raw) continue;
    const note: Note = JSON.parse(raw);
    if (typeof note?.id !== 'string' || current + note.id !== key || typeof note.comment !== 'string' ||
      !Array.isArray(note.fragments) || !note.fragments.length || !note.fragments.every(f => validFragment(f, index))) {
      throw new Error('Не удалось сопоставить сохранённые замечания с текстом. Проверьте версию страницы.');
    }
    notes.push(note);
  }
  return notes.sort((a, b) => {
    const x = a.fragments[0], y = b.fragments[0];
    return index.get(x.block)!.position - index.get(y.block)!.position || x.start - y.start || a.id.localeCompare(b.id);
  });
}

export function writeNote(storage: Storage, previous: Note | null, next: Note | null) {
  checkEdition(storage);
  const key = current + (previous ?? next)!.id;
  if (storage.getItem(key) !== (previous && JSON.stringify(previous))) {
    throw new Error('Комментарий изменён в другой вкладке. Скопируйте свой текст и откройте комментарий заново.');
  }
  if (next) storage.setItem(key, JSON.stringify(next));
  else storage.removeItem(key);
}

export function storageMessage(error: unknown) {
  if (error instanceof DOMException) return error.name === 'QuotaExceededError'
    ? 'Недостаточно места в браузере. Скопируйте текст и освободите место.' : unavailable;
  return error instanceof Error && !(error instanceof SyntaxError) ? error.message : unavailable;
}
