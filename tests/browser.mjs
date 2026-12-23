import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base = (process.env.ALIFBA_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
const context = await browser.newContext({ locale: 'ru-RU', hasTouch: true, viewport: { width: 1366, height: 880 } });
context.setDefaultTimeout(9000);
const errors = [];
const screenshots = process.env.SCREENSHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });
context.on('page', (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.status() + ' ' + r.url());
  });
});
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const see = (page, text) =>
  page
    .getByText(text, { exact: typeof text === 'string' })
    .first()
    .waitFor();
const go = (page, path) => page.goto(base + path, { waitUntil: 'domcontentloaded' });
const input = (page, name) => page.locator(':is(input,textarea,select)[name="' + name + '"]');
async function checkRecipient(page, name, phone) {
  assert.equal(await input(page, 'name').inputValue(), name);
  assert.equal(await input(page, 'phone').inputValue(), phone);
}
const click = (page, text) => button(page, text).click();
async function checkQueue(page, title, ids) {
  const tab = page.locator('.admin-tabs button').filter({ hasText: new RegExp('^' + title) });
  await tab.click();
  assert.equal(await tab.getAttribute('aria-pressed'), 'true');
  assert.equal(await tab.locator('span').innerText(), String(ids.length));
  const rows = await page.locator('a.admin-order-row').evaluateAll(links => links.map(a => Number(a.hash.split('/')[1])));
  assert.deepEqual(rows.sort(), ids, title);
}
const noDemoCopy = async page =>
  assert.doesNotMatch(await page.locator('body').innerText(), /демонстрац|вымышленные|деньги не спишутся|\bdemo\b|simulated|won’t be charged/i);
async function checkAddressHint(page, visible) {
  const hint = page.locator('#address-hint');
  await hint.waitFor({ state: visible ? 'visible' : 'hidden' });
  const opacity = await hint.evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished));
    const tail = getComputedStyle(el.previousElementSibling, '::after');
    return [getComputedStyle(el).opacity, tail.opacity];
  });
  assert.deepEqual(opacity, visible ? ['1', '1'] : ['0', '0']);
}
async function capture(page, name) {
  await page.evaluate(() => document.fonts.ready);
  const delta = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (screenshots) await page.screenshot({ path: screenshots + '/' + name + '.png' });
  assert.ok(delta <= 1, name + ': overflow by ' + delta);
}
async function login(page, address) {
  await go(page, '/login/');
  await input(page, 'email').fill(address);
  await click(page, 'Получить код');
  const code = input(page, 'code');
  await code.waitFor();
  assert.doesNotMatch(await page.locator('.account-login').innerText(), /123456|Письмо не отправляется/);
  assert.equal(await page.locator('.account-code span').count(), 6);
  if (address.startsWith('client1')) {
    await capture(page, 'code');
    await code.pressSequentially('6a54');
    assert.equal(await code.inputValue(), '654');
    assert.ok(await button(page, 'Войти').isDisabled());
    await code.press('Backspace');
    await code.pressSequentially('4321');
    assert.equal(await code.inputValue(), '654321');
  } else await code.fill('654321');
  await click(page, 'Войти');
  await see(page, /Неверный код/);
  await code.pressSequentially('123456');
  await click(page, 'Войти');
  await page
    .locator('h1')
    .filter({ hasText: /^(Мои заказы|Заказы|Самовывоз)$/ })
    .waitFor();
}
const client = await context.newPage(),
  manager = await context.newPage(),
  owner = await context.newPage(),
  cashier = await context.newPage();
try {
  await Promise.all([
    login(client, 'client1@gmail.com'),
    login(manager, 'manager@gmail.com'),
    login(owner, 'admin@gmail.com'),
    login(cashier, 'cashier@gmail.com'),
  ]);
  assert.equal(await client.locator('.account-item').count(), 8);
  assert.equal(await manager.locator('a.admin-order-row').count(), 24);
  assert.equal(await manager.locator('a[href="#staff"]').count(), 0);
  await checkQueue(cashier, 'Все', [1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016]);
  await capture(cashier, 'cashier');
  const point = cashier.getByLabel('Точка выдачи');
  await point.selectOption('0');
  await checkQueue(cashier, 'Все', [1009, 1011, 1013, 1015]);
  await point.selectOption('1');
  await checkQueue(cashier, 'Все', [1010, 1012, 1014, 1016]);
  await point.selectOption('');
  await cashier.getByLabel('Номер заказа').fill('1003');
  await see(cashier, 'Заказы не найдены');
  await click(cashier, 'Сбросить фильтры');
  await go(cashier, '/admin/#orders/1003');
  await see(cashier, 'Заказ не найден');
  for (const section of ['staff', 'products', 'customers', 'journal', 'settings']) {
    await go(cashier, '/admin/#' + section);
    await see(cashier, 'Раздел недоступен');
  }
  for (const id of [1009, 1010, 1014, 1015]) {
    await go(cashier, '/admin/#orders/' + id);
    await see(cashier, 'Заказ № ' + id);
    assert.equal(await cashier.locator('a[href^="#customers"]').count(), 0);
    const labels = await cashier.locator('main button').allTextContents();
    assert.deepEqual(labels, id === 1014 ? ['Выдать заказ'] : id === 1015 ? [] : ['Отменить заказ']);
  }
  await cashier.setViewportSize({ width: 375, height: 812 });
  await go(cashier, '/admin/#orders');
  await see(cashier, 'Самовывоз');
  await capture(cashier, 'cashier-mobile');
  await go(cashier, '/admin/#orders/1013');
  await see(cashier, /Срок хранения истёк/);
  await button(cashier, 'Отметить оплату').waitFor();
  await capture(cashier, 'cashier-ready-mobile');
  console.log('Cashier filters, permissions, direct links and overdue pickup ✓');
  for (const prefix of ['', '/en']) {
    for (const path of ['/privacy/', '/contacts/']) {
      await go(client, prefix + path);
      await client.locator('.shop-copy').waitFor();
      await noDemoCopy(client);
    }
    await go(client, prefix + '/payment/?order=1001');
    await click(client, prefix ? /Try again/ : /Перейти к оплате/);
    const cancel = prefix ? 'Cancel payment' : 'Отменить оплату';
    await see(client, cancel);
    await noDemoCopy(client);
    await click(client, cancel);
    await button(client, prefix ? /Try again/ : /Повторить попытку/).waitFor();
  }
  await go(client, '/account/');
  await see(client, 'Мои заказы');
  console.log('RU/EN storefront, payment attempt and cancellation ✓');
  await capture(owner, 'admin');
  for (const [title, ids] of [
    ['Новые', [1001, 1002, 1003, 1004, 1009, 1018]],
    ['В сборке', [1005, 1008, 1010]],
    ['К выдаче', [1011, 1012, 1013, 1014]],
    ['Отправленные', [1006]],
    ['Выполненные', [1007, 1015, 1023, 1024]],
    ['Отменённые', [1016, 1017, 1020]],
    ['На отмену', [1019]],
    ['На возврат', [1022]],
    ['Срок хранения истёк', [1013]],
    ['Нужна сверка', [1008, 1018]],
    ['Отказы в пути', [1021]],
  ]) await checkQueue(owner, title, ids);
  await capture(owner, 'refusals');
  await owner.locator('a.admin-order-row').click();
  await owner.getByText('К списку заказов').click();
  await see(owner, '№ 1021');
  assert.equal(await owner.locator('a.admin-order-row').count(), 1);
  await owner.getByLabel('Способ получения').selectOption('delivery');
  await checkQueue(owner, 'К выдаче', []);
  await owner.getByLabel('Номер заказа').fill('№1006');
  await checkQueue(owner, 'Все', [1006]);
  await click(owner, 'Сбросить фильтры');
  assert.equal(await owner.locator('a.admin-order-row').count(), 24);
  for (const width of [800, 1011, 1150, 1200, 1366]) {
    await owner.setViewportSize({ width, height: 880 });
    assert.ok(await owner.locator('.admin-tabs').evaluateAll(tabs => tabs.every(t => t.scrollWidth <= t.clientWidth)));
  }
  console.log('Order queues, counts, filters, navigation and tablet layouts ✓');
  await capture(client, 'account');
  await go(client, '/account/?order=1011');
  await see(client, 'Заказ недоступен');
  await go(client, '/product/six-of-crows/');
  await click(client, 'Купить на сайте');
  await see(client, /Ещё · 1/);
  await go(client, '/cart/');
  await see(client, 'К оформлению заказа');
  const summary = await client.locator('.summary').innerText();
  assert.match(summary, /Самовывоз\s+Бесплатно/);
  assert.match(summary, /Доставка\s+300/);
  await capture(client, 'cart');
  await client.getByRole('link', { name: 'К оформлению заказа' }).click();
  await checkRecipient(client, 'Амина Алиева', '+7 000 000-00-01');
  await input(client, 'name').fill('Тестовый покупатель');
  assert.equal(await client.getByText('Изменить корзину').count(), 0);
  assert.equal(await client.locator('.breadcrumbs a[href$="/cart/"]').count(), 1);
  await input(client, 'phone').fill('+70000000000');
  await client.locator('[value="delivery"]').check();
  const help = button(client, 'Как выбирается пункт выдачи?');
  await help.waitFor();
  await checkAddressHint(client, false);
  await help.hover();
  await checkAddressHint(client, true);
  await capture(client, 'address-hint');
  await input(client, 'address').hover();
  await checkAddressHint(client, false);
  await input(client, 'address').focus();
  await client.keyboard.press('Shift+Tab');
  await checkAddressHint(client, true);
  await client.keyboard.press('Escape');
  await checkAddressHint(client, false);
  await input(client, 'address').fill('г. Казань, ул. Примерная 10');
  await capture(client, 'checkout');
  await click(client, 'Оформить заказ');
  await click(client, /Перейти к оплате/);
  await click(client, /^Оплатить ·/);
  await see(client, 'Проверяем оплату');
  await client.reload();
  await see(client, 'Оплата прошла');
  await client.getByText('Открыть заказ').click();
  await manager.locator('a[href="#orders/1025"]').click();
  await click(manager, 'Взять в работу');
  await client.locator('[aria-current=step]').filter({ hasText: 'В сборке' }).waitFor();
  await capture(client, 'buyer-order');
  await capture(manager, 'order');
  await click(client, 'Запросить отмену');
  await click(client, 'Отправить запрос');
  await see(manager, 'Запрос на отмену');
  await checkQueue(owner, 'На отмену', [1019, 1025]);
  assert.equal(await button(manager, 'Отправить заказ').count(), 0);
  await click(manager, 'Подтвердить отмену');
  await click(manager.locator('dialog'), 'Подтвердить отмену');
  await see(client, 'Отменён');
  await see(client, /Деньги возвращены/);
  await checkQueue(owner, 'На отмену', [1019]);
  await checkQueue(owner, 'Отменённые', [1016, 1017, 1020, 1025]);
  console.log('Four independent sessions, checkout, payment, cancellation, refund ✓');
  await go(manager, '/admin/#orders/1022');
  await click(manager, 'Рассмотреть возврат');
  await manager.locator('dialog input[name^=qty]').first().fill('1');
  await input(manager, 'decision').fill('Возврат согласован');
  await click(manager, 'Одобрить возврат');
  await click(manager, 'Приёмка на склад');
  await manager.locator('dialog input[name^=qty]').first().fill('1');
  await manager.locator('dialog input[type=checkbox]').check();
  await click(manager, 'Завершить проверку');
  await manager.locator('dialog').waitFor({ state: 'hidden' });
  console.log('Partial return and restocking ✓');
  const pickupBuyer = await context.newPage();
  await login(pickupBuyer, 'client2@gmail.com');
  await go(pickupBuyer, '/account/?order=1010');
  await go(cashier, '/admin/#orders/1010');
  await go(manager, '/admin/#orders/1010');
  await click(manager, 'Готов к выдаче');
  await click(manager, 'Подтвердить готовность');
  await click(cashier, 'Отметить оплату');
  // A stale payment dialog cannot override a cancellation in a second tab.
  await click(pickupBuyer, 'Отменить заказ');
  await click(pickupBuyer, 'Подтвердить отмену');
  await see(pickupBuyer, 'Отменён');
  await click(cashier, 'Подтвердить оплату');
  await cashier.locator('dialog [role=alert]').waitFor();
  await click(cashier, 'Назад');
  await see(cashier, 'Не оплачен');
  await go(pickupBuyer, '/account/?order=1014');
  await go(cashier, '/admin/#orders/1014');
  await go(manager, '/admin/#orders/1014');
  await click(pickupBuyer, 'Запросить отмену');
  await click(pickupBuyer, 'Отправить запрос');
  await see(cashier, /Выдача приостановлена/);
  assert.equal(await cashier.locator('main button').count(), 0);
  await click(manager, 'Подтвердить отмену');
  await click(manager.locator('dialog'), 'Подтвердить отмену');
  await see(pickupBuyer, /Возврат денег в обработке/);
  await pickupBuyer.reload();
  await see(pickupBuyer, /Деньги возвращены/);
  await see(cashier, 'Деньги возвращены');
  await pickupBuyer.close();
  console.log('Concurrent pickup cancellation and automatic cash refund after reload ✓');
  await go(manager, '/admin/#products');
  await see(manager, 'Товары и остатки');
  await capture(manager, 'products');
  await manager.getByText('Добавить товар').click();
  for (const [name, value] of Object.entries({
    name: 'Демо Книга',
    sku: 'TEST-101',
    stock: '8',
    price: '240',
    body: 'Проверка публикации',
  }))
    await input(manager, name).fill(value);
  await manager.locator('input[type=file]').setInputFiles('public/media/six-of-crows.webp');
  await manager.locator('.ac-pictures img').first().waitFor();
  await click(manager, 'Сохранить');
  await see(manager, 'Демо Книга');
  await go(client, '/en/');
  await client.getByText('Демо Книга').first().click();
  await client.waitForURL(/product\/\?slug=/);
  await client.reload();
  await see(client, 'Демо Книга');
  await manager.locator('.ac-entry').filter({ hasText: 'Демо Книга' }).getByText('Скрыть').click();
  await click(manager.locator('dialog'), 'Скрыть');
  await client.getByRole('heading', { name: 'Демо Книга' }).waitFor({ state: 'hidden' });
  console.log('Product upload, EN fallback, static URL, hide ✓');
  await go(owner, '/admin/#staff');
  await click(owner, 'Добавить сотрудника');
  await input(owner, 'email').fill('new-manager@example.com');
  await click(owner, 'Создать сотрудника');
  await see(owner, 'new-manager@example.com');
  await owner.locator('.admin-person').filter({ hasText: 'manager@gmail.com' }).getByText('Заблокировать').click();
  await click(owner.locator('dialog'), 'Заблокировать');
  await see(manager, 'Управление магазином');
  await go(client, '/account/');
  await see(client, 'Мои заказы');
  console.log('Staff management, session revocation ✓');
  for (const page of [client, owner]) await page.setViewportSize({ width: 375, height: 812 });
  for (const [p, path, title, file] of [
    [client, '/', 'Товары', 'home-mobile'],
    [client, '/account/', 'Мои заказы', 'account-mobile'],
    [owner, '/admin/#orders', 'Заказы', 'admin-mobile'],
    [owner, '/admin/#orders/1013', 'Срок хранения истёк', 'order-mobile'],
    [owner, '/admin/#products', 'Товары и остатки', 'products-mobile'],
    [owner, '/admin/#products/new', 'Новый товар', 'editor-mobile'],
  ]) {
    await go(p, path);
    await p.getByText(title, { exact: false }).filter({ visible: true }).first().waitFor();
    if (file === 'admin-mobile') {
      await p.getByLabel('Группа заказов').selectOption('refusal');
      await see(p, '№ 1021');
      assert.equal(await p.locator('a.admin-order-row').count(), 1);
    }
    await capture(p, file);
  }
  const guest = await context.newPage();
  await guest.setViewportSize({ width: 375, height: 812 });
  await go(guest, '/en/product/1984/');
  await click(guest, 'Buy on our website');
  await see(guest, /Add more/);
  await go(guest, '/en/cart/');
  await guest.getByRole('link', { name: 'Proceed to checkout' }).click();
  await checkRecipient(guest, '', '');
  await guest.locator('[value="delivery"]').check();
  await button(guest, 'How is the pickup point selected?').tap();
  await checkAddressHint(guest, true);
  await capture(guest, 'address-mobile');
  await input(guest, 'address').tap();
  await checkAddressHint(guest, false);
  await guest.locator('[value="pickup"]').check();
  await input(guest, 'name').fill('Test Guest');
  await input(guest, 'phone').fill('+70000000002');
  await input(guest, 'email').fill('guest@example.com');
  await capture(guest, 'pickup-mobile');
  await click(guest, 'Place order');
  await see(guest, 'Order placed');
  const guestOrder = guest.url();
  await go(client, '/product/six-of-crows/');
  await click(client, 'Купить на сайте');
  await see(client, /Ещё · 1/);
  await go(client, '/checkout/');
  await checkRecipient(client, 'Тестовый покупатель', '+70000000000');
  await go(guest, '/en/checkout/');
  await checkRecipient(guest, 'Test Guest', '+70000000002');
  await go(owner, '/checkout/');
  await checkRecipient(owner, '', '');
  await guest.goto(guestOrder);
  console.log('Recipient defaults, edited details and tab isolation ✓');
  await guest.getByText('Sign in to track your order').click();
  await input(guest, 'email').fill('guest@example.com');
  await click(guest, 'Get code');
  await input(guest, 'code').waitFor();
  await guest.keyboard.insertText('123 456');
  assert.equal(await input(guest, 'code').inputValue(), '123456');
  await capture(guest, 'code-mobile');
  await click(guest, 'Sign in');
  await see(guest, 'Order #1026');
  await go(owner, '/admin/#orders/1026');
  await click(owner, 'Взять в работу');
  await click(owner, 'Готов к выдаче');
  await click(owner, 'Подтвердить готовность');
  await guest.locator('[aria-current=step]').filter({ hasText: 'Ready for collection' }).waitFor();
  await capture(guest, 'ready-mobile');
  await go(cashier, '/admin/#orders/1026');
  await click(cashier, 'Отметить оплату');
  await click(cashier, 'Подтвердить оплату');
  await button(cashier, 'Выдать заказ').waitFor();
  assert.equal(await button(cashier, 'Отменить заказ').count(), 0);
  await click(cashier, 'Выдать заказ');
  await click(cashier, 'Подтвердить выдачу');
  await guest.locator('[aria-current=step]').filter({ hasText: 'Completed' }).waitFor();
  await click(guest, 'Request a return');
  await input(guest, 'reason').fill('Damaged cover');
  await input(guest, 'description').fill('Please check the cover');
  await click(guest, 'Submit request');
  await see(owner, 'Damaged cover');
  await click(owner, 'Отклонить');
  await input(owner, 'decision').fill('Please contact us');
  await click(owner, 'Отклонить заявку');
  await see(guest, 'Return declined');
  await see(cashier, 'Выполнен');
  assert.equal(await cashier.locator('main button').count(), 0);
  await go(owner, '/admin/#staff');
  await click(owner, 'Добавить сотрудника');
  await input(owner, 'email').fill('new-cashier@example.com');
  await input(owner, 'role').selectOption('cashier');
  await click(owner, 'Создать сотрудника');
  await see(owner.locator('.admin-person').filter({ hasText: 'new-cashier@example.com' }), 'Кассир');
  const cashierRow = owner.locator('.admin-person').filter({ hasText: 'cashier@gmail.com' });
  await click(cashierRow, 'Заблокировать');
  await click(owner.locator('dialog'), 'Заблокировать');
  await see(cashier, 'Управление магазином');
  await click(cashierRow, 'Разблокировать');
  await click(owner.locator('dialog'), 'Восстановить доступ');
  await login(cashier, 'cashier@gmail.com');
  await go(cashier, '/admin/#orders/1009');
  await click(cashier, 'Отменить заказ');
  await input(cashier, 'reason').fill('По просьбе покупателя');
  await click(cashier, 'Подтвердить отмену');
  await see(cashier, 'Отменён');
  console.log('Cashier payment, handover, revocation, reactivation and cancellation ✓');
  const second = await browser.newContext();
  const isolated = await second.newPage();
  await login(isolated, 'admin@gmail.com');
  assert.equal(await isolated.locator('a.admin-order-row').count(), 24);
  // Reopen a store where a manager had edited only the Russian translation.
  await isolated.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('alifba-store-v1'));
    db.users = db.users.filter(u => u.role !== 'cashier');
    db.pages.privacy.ru = 'Текст сотрудника';
    db.pages.privacy.en = 'This demo stores customer information and orders in this browser. Use fictitious contact details and addresses only. Emails and payments are simulated. Clearing site data removes your changes.';
    db.pages.seller.ru = 'Alifba, Махачкала и Каспийск. Демонстрационная витрина. Реальные покупки и платежи недоступны.';
    db.logs.unshift({ id: 'legacy', actor: 'admin@gmail.com', time: Date.now(), action: 'Страницы сайта',
      target: 'Конфиденциальность', before: db.pages.privacy.en.slice(0, 90), after: db.pages.privacy.ru });
    localStorage.setItem('alifba-store-v1', JSON.stringify(db));
  });
  await isolated.reload();
  await isolated.locator('a.admin-order-row').first().waitFor();
  const migrated = await isolated.evaluate(() => JSON.parse(localStorage.getItem('alifba-store-v1')));
  assert.deepEqual(migrated.users.filter(u => u.role === 'cashier').map(u => u.email), ['cashier@gmail.com']);
  assert.equal(migrated.orders.length, 24);
  await go(isolated, '/admin/#settings/privacy');
  await input(isolated, 'ru').waitFor();
  assert.equal(await input(isolated, 'ru').inputValue(), 'Текст сотрудника');
  assert.match(await input(isolated, 'en').inputValue(), /We use your email address/);
  await go(isolated, '/admin/#journal');
  await see(isolated, 'Исходный текст (EN)');
  await noDemoCopy(isolated);
  await go(isolated, '/contacts/');
  await see(isolated, /Alifba — оптово-розничная сеть/);
  await noDemoCopy(isolated);
  await go(isolated, '/privacy/');
  await see(isolated, 'Текст сотрудника');
  await go(isolated, '/en/privacy/');
  await see(isolated, /We use your email address/);
  await noDemoCopy(isolated);
  console.log('Existing store, translations, session and journal ✓');
  // Exhaust storage only in the isolated disposable profile.
  await go(isolated, '/admin/#settings/tariff');
  const tariff = input(isolated, 'tariff');
  await tariff.fill('410');
  await isolated.evaluate(() => {
    let remaining = 6 * 1024 * 1024;
    let used = 0;
    while (remaining > 0) {
      try {
        localStorage.setItem('test-padding', 'x'.repeat(used + remaining));
        used += remaining;
      } catch (e) {
        if (e.name !== 'QuotaExceededError') throw e;
      }
      remaining = Math.floor(remaining / 2);
    }
  });
  await click(isolated, 'Сохранить');
  await isolated.locator('.ac-commit [role=alert]').filter({ hasText: 'Недостаточно места' }).waitFor();
  assert.equal(await isolated.locator('.store-alert').count(), 0);
  await isolated.evaluate(() => localStorage.removeItem('test-padding'));
  await isolated.reload();
  await tariff.waitFor();
  assert.equal(await tariff.inputValue(), '300');
  await second.close();
  console.log('Storage quota handling, original settings preserved ✓');
  console.log('Mobile guest, EN, collection and return, separate profile ✓');
  assert.deepEqual(errors, []);
  console.log('Mobile layouts, no runtime errors ✓');
} catch (error) {
  console.error(errors);
  for (const p of context.pages())
    console.error(
      'session',
      await p.evaluate(() => {
        const db = JSON.parse(localStorage.getItem('alifba-store-v1') || 'null');
        return [
          !!navigator.locks,
          db?.sessions.length,
          db?.sessions.some((s) => s.id === sessionStorage.getItem('alifba-session')),
          db?.users.map((u) => u.verified),
        ];
      }),
    );
  for (const p of context.pages()) console.error(p.url(), (await p.locator('body').innerText()).slice(0, 390));
  throw error;
} finally {
  await browser.close();
}
