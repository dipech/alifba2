import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { parse } from 'yaml';

const base = (process.env.ALIFBA_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '');
const url = base + '/requirements/';
const engines = { chrome: chromium, firefox, webkit };
const browsers = (process.env.REQUIREMENTS_BROWSERS || 'chrome,firefox,webkit').split(',');
const screenshots = process.env.SCREENSHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });

const button = (root, name) => root.getByRole('button', { name, exact: typeof name === 'string' });
const editor = page => page.locator('dialog[open] textarea:not([readonly])');
const caption = '30 дней';
const message = 'Проверить срок: «30 дней»\nНужно ли уточнение? #вход 👋';
const other = 'Проверить условие завершения сеанса.';
const tableMessage = 'Уточнить срок проверки платежа.';

// Use the browser's real selection, including text split into several nodes by earlier highlights.
async function selectText(page, first, from, last = first, to = from) {
  const block = id => page.locator('[data-block="' + id + '"]');
  await block(first).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.evaluate(({ first, from, last, to }) => {
    function endpoint(id, phrase, atEnd) {
      const element = document.querySelector('[data-block="' + id + '"]');
      const index = element.textContent.indexOf(phrase);
      if (index < 0) throw new Error('Missing phrase in ' + id + ': ' + phrase);
      let offset = index + (atEnd ? phrase.length : 0);
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (offset <= node.length) return [node, offset];
        offset -= node.length;
      }
      throw new Error('Offset out of range in ' + id);
    }
    const range = document.createRange();
    range.setStart(...endpoint(first, from, false));
    range.setEnd(...endpoint(last, to, true));
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }, { first, from, last, to });
  await button(page, 'Комментировать').waitFor();
}

async function capture(page, name) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, name + ' exceeds the viewport by ' + overflow + 'px');
  if (screenshots) await page.screenshot({ path: screenshots + '/' + name + '.png' });
}

// Exercise the fine pointer layout independently of the touch-enabled context.
async function desktopSelection(browser, name) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
  page.setDefaultTimeout(7500);
  try {
    await page.goto(url + '#AUTH-02');
    await page.waitForFunction(() => localStorage.getItem('alifba-requirements:revision'));
    await page.evaluate(() => document.fonts.ready);
    const position = await page.locator('[data-block="AUTH-02.2"]').evaluate(el => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const range = document.createRange();
      range.setStart(el.firstChild, 0);
      range.setEnd(el.firstChild, el.firstChild.textContent.indexOf('.'));
      const rect = range.getBoundingClientRect();
      return { x: rect.x + 1, y: rect.y + rect.height / 2, end: rect.right - 1 };
    });
    await page.mouse.move(position.x, position.y);
    await page.mouse.down();
    await page.mouse.move(position.end, position.y, { steps: 10 });
    await page.mouse.up();
    await button(page, 'Комментировать').waitFor();
    await capture(page, name + '-selection');
    await button(page, 'Комментировать').click();
    assert.match(await page.locator('dialog blockquote').innerText(), /30 дней/);
    await button(page, 'Отмена').click();
    assert.equal(await page.locator('mark').count(), 0);
  } finally {
    await page.close();
  }
}

async function save(page, value) {
  await editor(page).fill(value);
  await button(page, 'Сохранить').click();
  await editor(page).waitFor({ state: 'hidden' });
}

async function checkExportPosition(page, longList = false) {
  const copy = button(page, 'Скопировать комментарии');
  await copy.waitFor();
  const before = await copy.boundingBox();
  assert.ok(Math.abs(page.viewportSize().height - before.y - before.height - 16) < 2);
  if (longList) {
    const scroll = await page.locator('dialog .panel-content').evaluate(el => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop;
    });
    assert.ok(scroll > 0);
    assert.equal((await copy.boundingBox()).y, before.y);
  }
}

async function checkExport(page) {
  await button(page, 'Скопировать комментарии').click();
  await page.waitForFunction(() => window.copiedYaml);
  const data = parse(await page.evaluate(() => window.copiedYaml));
  assert.equal(data.document, 'alifba-requirements');
  assert.equal(data.source_version, '1.5');
  assert.equal(data.revision, 2);
  assert.equal(data.comments.length, 3);
  assert.deepEqual(data.comments.map(c => c.comment), [other, message, tableMessage]);
  assert.equal(new Set(data.comments.map(c => c.id)).size, 3);
  assert.ok(!JSON.stringify(data).match(/"(author|role|email|userId|cart|orders)":/));
  const [overlap, single, table] = data.comments;
  assert.equal(overlap.fragments[0].quote, 'действует 30');
  const fragment = single.fragments[0];
  assert.equal(fragment.requirement, 'AUTH-02');
  assert.ok(fragment.source.includes('§12:566'));
  assert.equal(fragment.quote, caption);
  assert.equal(fragment.before, 'Сеанс действует ');
  assert.ok(fragment.after.startsWith('.'));
  assert.equal(table.fragments.length, 2);
  assert.equal(table.fragments[0].row, table.fragments[1].row);
  assert.notEqual(table.fragments[0].column, table.fragments[1].column);
  assert.equal(table.fragments[0].quote, 'нет ответа или данные расходятся');
  assert.equal(table.fragments[1].quote, 'Товар остаётся в резерве');
  for (const note of data.comments) {
    for (const f of note.fragments) {
      const text = await page.locator('[data-block="' + f.block + '"]').textContent();
      assert.equal(text.slice(f.start, f.end), f.quote);
    }
  }
  await page.evaluate(() => { window.denyCopy = true; });
  await button(page, 'Скопировать комментарии').click();
  const manual = page.locator('dialog textarea[readonly]');
  assert.deepEqual(parse(await manual.inputValue()), data);
  await button(page, 'К комментариям').click();
}

async function mobile(page, name) {
  await page.evaluate(() => scrollTo(0, 0));
  for (const width of [320, 375, 390, 768]) {
    await page.setViewportSize({ width, height: 812 });
    await capture(page, name + '-width-' + width);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await button(page, 'Содержание').tap();
  await page.locator('dialog nav a[href="#payments"]').tap();
  await page.waitForURL(url + '#payments');
  await selectText(page, 'AUTH-02.1', 'одноразовый код');
  await button(page, 'Комментировать').tap();
  const mobileText = 'Дополнительная проверка с телефона';
  await editor(page).fill(mobileText);
  await capture(page, name + '-mobile-editor');
  await button(page, 'Сохранить').tap();
  const mark = page.locator('#AUTH-02 mark').filter({ hasText: 'одноразовый код' });
  await mark.tap();
  await page.getByText(mobileText).waitFor();
  await capture(page, name + '-mobile-note');
  await button(page, 'Удалить').tap();
  await button(page, 'Отмена').tap();
  await page.getByText(mobileText).waitFor();
  await button(page, 'Удалить').tap();
  await button(page, 'Удалить').tap();
  await mark.waitFor({ state: 'detached' });
  await page.reload();
  await page.locator('#PAY-03 td mark').first().waitFor();
  assert.equal(await mark.count(), 0);
}

async function run(browser, name) {
  const context = await browser.newContext({
    locale: 'ru-RU', hasTouch: true, viewport: { width: 1366, height: 860 },
  });
  context.setDefaultTimeout(7500);
  // Capture YAML without replacing the user's clipboard. Also exercise the permission-denied path.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(yaml) {
          if (window.denyCopy) throw new DOMException('Denied', 'NotAllowedError');
          window.copiedYaml = yaml;
        },
      },
    });
  });
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.status() + ' ' + r.url());
  });
  const auth = 'AUTH-02.2';
  const session = page.locator('[data-block="' + auth + '"]');
  const marks = session.locator('mark[data-notes]');
  const overlap = session.locator('mark[data-notes*=" "]');
  try {
    assert.equal((await page.goto(url)).status(), 200);
    await page.waitForFunction(() => localStorage.getItem('alifba-requirements:revision'));
    assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
    await capture(page, name + '-intro');
    await button(page, /^Комментарии/).click();
    await page.getByText('Комментариев пока нет').waitFor();
    await button(page, 'К документу').click();
    await selectText(page, auth, caption);
    await button(page, 'Комментировать').click();
    await save(page, 'Первая редакция');
    await marks.waitFor();
    assert.equal(await marks.textContent(), caption);
    await button(page, /^Комментарии/).click();
    await checkExportPosition(page);
    await button(page, 'Закрыть').click();
    await marks.focus();
    await page.keyboard.press('Enter');
    await button(page, 'Изменить').click();
    await save(page, message);
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({ state: 'detached' });
    await marks.focus();
    await selectText(page, auth, 'действует 30');
    await page.keyboard.press('Control+Enter');
    await save(page, other);
    await overlap.waitFor();
    assert.equal(await overlap.textContent(), '30');
    await page.reload();
    await overlap.waitFor();
    const viewer = await context.newPage();
    await viewer.goto(url + '#AUTH-02');
    await viewer.locator('mark[data-notes*=" "]').waitFor();
    await page.bringToFront();
    await overlap.click();
    await page.getByText(other).waitFor();
    await page.getByText(message).waitFor();
    await capture(page, name + '-overlap');
    await page.keyboard.press('Escape');

    await selectText(page, 'PAY-03.2.2.0', 'нет ответа', 'PAY-03.2.2.1', 'в резерве');
    await button(page, 'Комментировать').click();
    await save(page, tableMessage);
    await page.locator('#PAY-03 td mark').first().waitFor();
    await viewer.locator('#PAY-03 td mark').first().waitFor();
    await viewer.close();
    await button(page, /^Комментарии/).click();
    await page.setViewportSize({ width: 375, height: 600 });
    await checkExportPosition(page, true);
    await page.setViewportSize({ width: 1366, height: 860 });
    await checkExport(page);
    await button(page.locator('.note').filter({ hasText: tableMessage }), 'К тексту').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' });
    await page.locator('#PAY-03 mark:focus').waitFor();
    await mobile(page, name);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(name, page.url(), await page.locator('dialog[open]').allInnerTexts(), errors);
    if (screenshots) await page.screenshot({ path: screenshots + '/' + name + '-failure.png' });
    throw error;
  } finally {
    await context.close();
  }
}

async function checkStorage(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(7500);
  try {
    await page.goto(url);
    await page.waitForFunction(() => localStorage.getItem('alifba-requirements:revision'));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['alifba-requirements:revision']);
    await page.evaluate(() => {
      localStorage.setItem('alifba-store-v1', 'store');
      sessionStorage.setItem('alifba-session', 'session');
      localStorage.setItem('alifba-requirements:revision', '0');
      localStorage.setItem('alifba-requirements:notes:0:test', 'old');
    });
    await page.reload();
    await page.waitForFunction(() => !localStorage.getItem('alifba-requirements:notes:0:test'));
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('alifba-store-v1'), sessionStorage.getItem('alifba-session')]),
      ['store', 'session']);
    await selectText(page, 'AUTH-02.1', 'покупатель', 'AUTH-02.2', '30 дней');
    await button(page, 'Комментировать').click();
    await editor(page).fill(message);
    await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key.startsWith('alifba-requirements:notes:')) throw new DOMException('Full', 'QuotaExceededError');
        set.call(this, key, value);
      };
    });
    await button(page, 'Сохранить').click();
    await page.getByText(/Недостаточно места/).waitFor();
    assert.equal(await editor(page).inputValue(), message);
    await page.evaluate(() => localStorage.setItem('alifba-requirements:revision', '9999'));
    await button(page, 'Сохранить').click();
    await page.getByText(/Доступна новая редакция/).waitFor();
    assert.equal(await editor(page).inputValue(), message);
    assert.equal(await page.evaluate(() => localStorage.getItem('alifba-requirements:revision')), '9999');
  } finally {
    await page.close();
  }
}

for (const name of browsers) {
  const browser = await engines[name].launch(name === 'chrome' ? { channel: 'chrome' } : {});
  try {
    await desktopSelection(browser, name);
    await run(browser, name);
    await checkStorage(browser);
    console.log(name + ' ✓');
  } finally {
    await browser.close();
  }
}
