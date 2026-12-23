import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { storefront } from '../lib/requirements/storefront';
import { operations } from '../lib/requirements/operations';

const sections = [...storefront, ...operations];
const source = 'Alifba_требования_и_реализованные_доработки_2026-11-25.md';
const audit = 'qa-audit/01-requirements-matrix.md';
const report = 'documents/requirements-coverage.md';
const spec = readFileSync('documents/' + source, 'utf8').split(/\r?\n/);
const matrix = readFileSync('documents/' + audit, 'utf8').split(/\r?\n/);
assert.match(spec[4], /Версия 1\.5 /, 'Сверьте границы редакции при смене версии ТЗ');

// One unit here is a source paragraph or a table row, not an individual product feature.
const rows = new Map<number, { chapter: number; subject: string; items: Set<string>; qa: Set<string> }>();
let chapter = 0;
let topic = '';
for (const [index, line] of spec.entries()) {
  if (line.startsWith('## ')) chapter = Number(line.split(' ')[1]);
  if (line.startsWith('##')) topic = line.replace(/^#+ (\d+ )?/, '');
  if (![3, 4, 5, 6, 10, 11, 12].includes(chapter) || !line.trim() || line.startsWith('#')) continue;
  if (line.startsWith('| ---') || spec[index + 1]?.startsWith('| ---')) continue;
  const subject = line.startsWith('|') ? line.split('|')[1].trim().replace(/\[(.+?)\]\(.+?\)/g, '$1') : topic;
  rows.set(index + 1, { chapter, subject, items: new Set(), qa: new Set() });
}

const excluded = new Map([
  [163, 'Прежний платёжный экран. Создание заказа и очистка корзины теперь регулируются §10, оплата — §11.'],
  [171, 'Общая ссылка на одну книгу отменена. Действует §10, строка 449.'],
  [181, 'Информационный экран входа заменён личным кабинетом по §10, строки 403–409.'],
  [185, 'История публикации правок адресов. Действующие контакты приведены ниже.'],
  [553, 'Служебные телефоны поставщиков не относятся к требованиям магазина.'],
]);

const ids = new Set<string>();
for (const section of sections) {
  assert(section.items.length && section.title && !ids.has(section.id), section.id);
  ids.add(section.id);
  for (const item of section.items) {
    assert(item.title && item.blocks.length && item.sources.length && !ids.has(item.id), item.id);
    ids.add(item.id);
    for (const block of item.blocks) {
      if (typeof block === 'string') assert(block.trim(), item.id);
      else assert(block.headers.length && block.rows.length && block.rows.every(row => row.length === block.headers.length), item.id);
    }
    for (const ref of item.sources) {
      const match = /^§(\d+):(\d+)(?:[-–](\d+))?$/.exec(ref);
      assert(match, item.id + ' — проверьте формат ' + ref);
      const start = Number(match[2]);
      const end = Number(match[3] ?? start);
      assert(start <= end && end <= spec.length, ref);
      let found = false;
      for (let n = start; n <= end; n++) {
        const row = rows.get(n);
        if (!row) continue;
        assert.equal(row.chapter, Number(match[1]), item.id + ' — неверный раздел ' + ref);
        row.items.add(item.id);
        found = true;
      }
      assert(found, item.id + ' — нет содержательных строк ' + ref);
    }
  }
}

// The audit uses several reference formats, including «§10–12 строки 352, 417, 571».
// Source lines start at 97. Shorter numbers denote chapters or discussion items.
const extra: string[] = [];
const qaIds = new Set<string>();
for (const line of matrix) {
  if (!line.startsWith('| <a id=')) continue;
  const [label, refs] = line.split('|')[1].split('<br>');
  const id = label.split('**')[1];
  assert(id && refs && !qaIds.has(id), line);
  qaIds.add(id);
  let attached = false;
  for (const match of refs.matchAll(/\b(97|\d{3})(?:[–-](\d{3}))?\b/g)) {
    for (let i = Number(match[1]); i <= Number(match[2] ?? match[1]); i++) {
      const row = rows.get(i);
      if (row) {
        row.qa.add(id);
        attached = true;
      }
    }
  }
  if (!attached) extra.push(id);
}
assert.equal(qaIds.size, 177, 'Проверьте новую версию матрицы аудита');
const missing = [...rows].filter(([n, row]) => !row.items.size && !excluded.has(n)).map(([n]) => n);
assert(!missing.length, 'Нет связи с пунктом редакции для строк ТЗ ' + missing.join(', '));
// Include the cross-references that the audit lists separately against each acceptance case.
const acceptance = new Set<number>();
for (const line of matrix) {
  const entry = /^\| (\d{3}) \|/.exec(line);
  if (!entry) continue;
  const n = Number(entry[1]);
  const row = rows.get(n);
  assert(row?.chapter === 12 && spec[n - 1].startsWith('|'), 'Нет сценария приёмки в строке ' + n);
  for (const [, id] of line.matchAll(/\[([A-Z]\d+)\]/g)) {
    assert(qaIds.has(id), 'Нет строки аудита ' + id);
    row.qa.add(id);
  }
  assert(row.qa.size && row.items.size, 'Нет связи с критерием приёмки ' + n);
  acceptance.add(n);
}
assert.equal(acceptance.size, 28, 'Проверьте соответствие строк приёмки §12 и матрицы аудита');

const qaLinks = (keys: Iterable<string>) => [...keys].map(id => '[' + id + '](' + audit + '#' + id.toLowerCase() + ')').join(', ');
const mapped = [...rows.values()].filter(row => row.items.size).length;
const out = [
  '# Alifba · Сверка бизнес-требований с ТЗ',
  '',
  'Основа — [ТЗ 1.5 от 23 декабря 2026 года](' + source + '). Из §§3–6 сохранены действующие правила витрины. При расхождениях приоритет у §§10–12. §§1–2 и 7–9 содержат историю, технические сведения о макете и прежние варианты решений.',
  '',
  'Коды пунктов совпадают с идентификаторами в выгрузке комментариев. Номера строк относятся к исходному Markdown. В таблице каждая непустая строка с текстом или данными учитывается один раз, заголовки и разделители пропущены.',
  '',
  `В редакции ${sections.length} разделов. Пунктов — ${ids.size - sections.length}. Из ${rows.size} строк ТЗ сопоставлено ${mapped}, для остальных указаны причины исключения. Проверены ссылки на все 28 сценариев приёмки из §12.`,
  '',
  `В [матрице QA](${audit}) ${qaIds.size - extra.length} из ${qaIds.size} проверок ссылаются на строки этих разделов. Связи для §12 дополнены из таблицы приёмки аудита. Совпадение ссылки помогает найти материал, но само по себе не доказывает полноту формулировки.`,
  '',
  '## Границы редакции',
  '',
  '- Примеры наполнения описывают стартовый ассортимент. Число публикаций и товаров не задаёт лимита. Для переводов и Ozon действуют строки 449–451 вместо старых формулировок §§3–5.',
  '- Форма обратной связи (§5) и вход по почте (§10) — разные сценарии. Получатель обращений и отправка писем определены в строке 423.',
  '- Автозаполнение получателя из последнего заказа учтено в ТЗ 1.5 и BUY-01 (' + qaLinks(['C30']) + '). Перенос полей незавершённого оформления при смене языка описан в LANG-01 (' + qaLinks(['C57']) + '). Матрица QA отражает прошлую редакцию. Для кассира и возвратов действуют обновлённые критерии §12.',
  '- Пункты о запуске сохраняют требования к нагрузке, проверке реквизитов и договоров. Исключены бюджет, имена участников, закрытые реквизиты и пути к служебным файлам.',
  '- [Вопросы 14–22](Alifba_вопросы_к_ТЗ_2026-12-14.md) уточняют условия запуска. Выбор кассы, регламент возвратов и условия поставщиков требуют согласования.',
  '- Отдельные проверки прототипа без прямой ссылки на §§3–6 и 10–12 не создают обязательств для коммерческой версии. Это ' + qaLinks(extra) + '.',
  '',
  '## Справочник пунктов',
  '',
  '| Раздел | Код для YAML | Пункт | Источники в ТЗ |',
  '| --- | --- | --- | --- |',
];
for (const section of sections) {
  for (const item of section.items) {
    out.push(`| ${section.title} | ${item.id} | ${item.title} | ${item.sources.join(', ')} |`);
  }
}
let last = 0;
for (const [n, row] of rows) {
  if (row.chapter !== last) {
    last = row.chapter;
    out.push('', '## §' + last + ' · ' + spec.find(l => l.startsWith('## ' + last + ' '))!.split(' ').slice(2).join(' '), '',
      '| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |', '| --- | --- | --- | --- |');
  }
  out.push('| ' + n + ' | ' + row.subject + ' | ' + ([...row.items].join(', ') || excluded.get(n)) + ' | ' + (qaLinks(row.qa) || '—') + ' |');
}
out.push('', 'Сформировано командой `node --import tsx tests/requirements-coverage.ts --write`. Проверка без перезаписи — та же команда без `--write`.', '');
const markdown = out.join('\n');
if (process.argv.includes('--write')) writeFileSync(report, markdown);
else assert(readFileSync(report, 'utf8') === markdown, 'Пересоберите таблицу с --write и проверьте изменения');
console.log('Проверено строк ТЗ: %d, сценариев приёмки: %d, строк аудита: %d.', rows.size, acceptance.size, qaIds.size);
