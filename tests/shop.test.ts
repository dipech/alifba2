import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../lib/seed';
import { available, DAY, HOUR, reserved, shopDay, type Details } from '../lib/model';
import {
  advance,
  blockEmployee,
  cancel,
  changeEmail,
  correct,
  createEmployee,
  createOrder,
  decide,
  getQuote,
  payment,
  processDue,
  recordTransit,
  recheck,
  repeat,
  requestReturn,
  restock,
  retryReceipt,
} from '../lib/operations';
import { saveNews, saveItem, saveSettings } from '../lib/content';

function setup() {
  const db = seed();
  const [admin, manager, client] = db.users;
  const item = db.products[27];
  const details: Details = {
    name: 'Тестовый покупатель',
    email: 'guest@example.com',
    phone: '+70000000000',
    locale: 'ru',
    method: 'delivery',
    carrier: 'СДЭК',
    address: 'Казань, ул. Примерная 1',
    store: 1,
  };
  const get = (id: number) => db.orders.find((o) => o.id === String(id))!;
  db.cart[item.id] = 2;
  const place = (key = 'one') => createOrder(db, undefined, details, key, getQuote(db, details.method));
  return { db, admin, manager, client, item, get, details, place };
}
test('Данные при первом запуске и проверка прав', () => {
  const { db, manager, admin, client, get } = setup();
  assert.equal(db.orders.length, 24);
  for (const u of db.users.filter(u => u.role === 'customer')) assert.equal(db.orders.filter((o) => o.userId === u.id).length, 8);
  assert.throws(() => createEmployee(db, manager, 'mgr@example.com', 'manager'));
  assert.throws(() => advance(db, client, '1004', 'pack'));
  assert.throws(() => cancel(db, client, '1009', 'Ошибка'));
  createEmployee(db, admin, 'mgr@example.com', 'manager');
  db.sessions = ['a', 'b'].map((id) => ({ id, userId: manager.id, expires: Date.now() + DAY }));
  blockEmployee(db, admin, manager.id, true);
  assert.equal(db.sessions.length, 0);
  assert.throws(() => advance(db, manager, '1004', 'pack'));
  blockEmployee(db, admin, manager.id, false);
  changeEmail(db, manager, client.id, 'new@example.com');
  assert.equal(client.verified, false);
  assert.equal(get(1001).userId, client.id);
  assert.throws(() => changeEmail(db, manager, client.id, admin.email));
});
test('Гостевой заказ создаётся один раз, недоступные позиции остаются, сумма фиксируется', () => {
  const { db, manager, item, place, details } = setup();
  const other = db.products[26];
  db.cart[other.id] = 2;
  other.stock = 0;
  const before = available(db, item.id);
  const oldQuote = getQuote(db, 'delivery');
  item.price += 100;
  assert.throws(() => createOrder(db, undefined, details, 'one', oldQuote));
  const order = place();
  assert.equal(place().id, order.id);
  assert.equal(db.orders.length, 25);
  assert.deepEqual(db.cart, { [other.id]: 2 });
  assert.equal(available(db, item.id), before - 2);
  assert.equal(order.total, item.price * 2 + 30000);
  const total = order.total;
  item.price += 10000;
  db.tariff = 50000;
  assert.equal(order.total, total);
  assert.equal(db.users.find((u) => u.id === order.userId)?.verified, false);
  correct(db, manager, order.id, {
    name: 'Иное имя',
    address: order.address,
    phone: order.phone,
    note: 'Служебное',
  });
  assert.equal(
    db.mail.some((m) => m.body.includes('Служебное')),
    false,
  );
  assert.equal(db.mail.filter((m) => m.subject.includes('оформлен')).length, 1);
});
test('Последняя единица, повтор и освобождение резерва без увеличения остатка', () => {
  const { db, manager, item, place } = setup();
  item.stock = reserved(db, item.id) + 1;
  assert.throws(() => place());
  db.cart[item.id] = 1;
  const o = place();
  assert.equal(available(db, item.id), 0);
  db.cart[item.id] = 1;
  assert.throws(() => place('other'));
  delete db.cart[item.id];
  assert.equal(repeat(db, manager, o.id).length, 1);
  cancel(db, manager, o.id, 'Передумал');
  assert.equal(available(db, item.id), 1);
  repeat(db, manager, o.id);
  repeat(db, manager, o.id);
  assert.equal(db.cart[item.id], 1);
  assert.equal(place('other').userId, o.userId);
});
test('Продолжение платежа, позднее подтверждение и защита от дублей', () => {
  const { db, place, manager, item } = setup();
  const o = place();
  o.created -= 59 * 60000;
  payment(db, o.id, o.key, 'open');
  const attempt = o.paymentId;
  payment(db, o.id, o.key, 'open');
  assert.equal(o.paymentId, attempt);
  payment(db, o.id, o.key, 'pay', o.paymentId);
  payment(db, o.id, o.key, 'pay', o.paymentId);
  assert.throws(() => advance(db, manager, o.id, 'pack'));
  o.created -= 120000;
  processDue(db);
  assert.equal(o.payment, 'pending');
  assert.ok(reserved(db, item.id) >= 2);
  db.tasks.push({ ...db.tasks.find((t) => t.orderId === o.id)! });
  processDue(db, Date.now() + 3000);
  assert.equal(o.payment, 'paid');
  assert.equal(o.receipt, 'pending');
  processDue(db, Date.now() + 6000);
  assert.equal(o.receipt, 'issued');
  assert.equal(db.mail.filter((m) => m.subject.includes(o.id) && m.subject.includes('Оплата')).length, 1);
  advance(db, manager, o.id, 'pack');
  assert.throws(() => advance(db, manager, o.id, 'ship'));
  const remaining = available(db, item.id);
  advance(db, manager, o.id, 'ship', { track: 'MY1', point: 'Отделение 2' });
  assert.equal(available(db, item.id), remaining);
  assert.throws(() => cancel(db, manager, o.id, 'Отмена'));
  advance(db, manager, o.id, 'deliver');
  assert.equal(o.status, 'done');
});
test('Отказ в оплате и истечение срока', () => {
  const { db, place } = setup();
  const o = place();
  payment(db, o.id, o.key, 'open');
  payment(db, o.id, o.key, 'fail', o.paymentId);
  const first = o.paymentId;
  payment(db, o.id, o.key, 'open');
  assert.notEqual(o.paymentId, first);
  payment(db, o.id, o.key, 'fail', o.paymentId);
  processDue(db, o.created + HOUR);
  assert.equal(o.status, 'cancelled');
  assert.throws(() => payment(db, o.id, o.key, 'open'));
});
test('Отмена во время оплаты блокирует отправку и запускает один возврат', () => {
  const { db, manager, place } = setup();
  const o = place();
  const customer = db.users.find((u) => u.id === o.userId);
  payment(db, o.id, o.key, 'open');
  payment(db, o.id, o.key, 'pay', o.paymentId);
  cancel(db, customer, o.id, 'Отказ');
  processDue(db, Date.now() + 2000);
  assert.equal(o.payment, 'paid');
  assert.throws(() => advance(db, manager, o.id, 'pack'));
  cancel(db, manager, o.id, 'Подтверждаю');
  assert.equal(o.status, 'cancelled');
  assert.equal(o.returns[0].amount, o.total);
  assert.equal(o.returns[0].state, 'processing');
  assert.throws(() => cancel(db, manager, o.id, 'Повтор'));
  processDue(db, Date.now() + 6000);
  assert.equal(o.returns[0].state, 'refunded');
  assert.equal(o.returns.length, 1);
  assert.throws(() => restock(db, manager, o.id, o.returns[0].id));
});
test('Самовывоз без онлайн-оплаты с хранением после седьмого дня', () => {
  const { db, manager, details, place } = setup();
  details.method = 'pickup';
  const o = place();
  assert.equal(o.tariff, 0);
  assert.throws(() => payment(db, o.id, o.key, 'open'));
  advance(db, manager, o.id, 'pack');
  advance(db, manager, o.id, 'ready');
  processDue(db, Date.now() + 10 * DAY);
  assert.equal(o.status, 'ready');
  assert.throws(() => advance(db, manager, o.id, 'issue'));
  advance(db, manager, o.id, 'collect');
  advance(db, manager, o.id, 'issue');
  assert.equal(o.status, 'done');
});
test('Частичный возврат, проверка товара и независимая сверка чека', () => {
  const { db, manager, get } = setup();
  const o = get(1022),
    r = o.returns[0],
    l = o.lines[0];
  const item = db.products.find((p) => p.id === l.id)!;
  const stock = item.stock;
  const data = {
    approve: true,
    decision: 'Одобрено',
    demandDate: r.demandDate,
    items: { [l.id]: 1 },
    amount: l.price,
  };
  assert.throws(() => decide(db, manager, o.id, r.id, { ...data, amount: o.total + 1 }));
  decide(db, manager, o.id, r.id, data);
  assert.equal(item.stock, stock);
  processDue(db, Date.now() + 5000);
  assert.equal(r.state, 'refunded');
  assert.equal(o.status, 'done');
  restock(db, manager, o.id, r.id);
  assert.equal(item.stock, stock + 1);
  assert.throws(() => restock(db, manager, o.id, r.id));
  requestReturn(db, manager, o.id, 'Возврат', 'Ещё один');
  assert.throws(() => decide(db, manager, o.id, o.returns[0].id, { ...data, items: { [l.id]: 2 } }));
  retryReceipt(db, manager, '1008');
  processDue(db, Date.now() + 9000);
  assert.equal(get(1008).receipt, 'issued');
});
test('Скрытие связанной новости, фотографии и тариф', () => {
  const { db, manager, item } = setup();
  const news = db.events.find((e) => e.slug === db.newsBannerSlug)!;
  saveNews(db, manager, news, { ...news, hidden: true });
  assert.equal(db.newsBannerSlug, '');
  assert.throws(() => saveItem(db, manager, item, { ...item, images: Array(11).fill(item.image) }));
  saveSettings(db, manager, 'tariff', 30000, 40000);
  assert.equal(db.tariff, 40000);
});
test('Сверка незавершённой оплаты отличает закрытую вкладку от списания', () => {
  const { db, place } = setup();
  const o = place();
  payment(db, o.id, o.key, 'open');
  processDue(db, o.created + HOUR + 1);
  assert.equal(o.status, 'new');
  assert.equal(o.payment, 'active');
  processDue(db, o.created + HOUR + 5 * 60000);
  assert.equal(o.status, 'cancelled');
  assert.equal(o.payment, 'failed');
});
test('Отказ в пути и доставка без вручения не увеличивают склад', () => {
  const { db, get, manager } = setup();
  const order = get(1006);
  const stock = db.products.map((p) => p.stock);
  advance(db, manager, order.id, 'refuse', { reason: 'Покупатель отказался' });
  advance(db, manager, order.id, 'undelivered');
  assert.equal(order.status, 'cancelled');
  assert.equal(order.returns.length, 0);
  requestReturn(db, manager, order.id, 'Не вручён', 'Отказ в пути');
  const r = order.returns[0];
  const items = Object.fromEntries(order.lines.map((l) => [l.id, l.quantity]));
  decide(db, manager, order.id, r.id, {
    approve: true,
    decision: 'Одобрено',
    demandDate: r.demandDate,
    items,
    amount: order.total,
  });
  processDue(db, Date.now() + 5000);
  assert.deepEqual(
    db.products.map((p) => p.stock),
    stock,
  );
  restock(db, manager, order.id, r.id, { [order.lines[0].id]: 1 });
  assert.equal(db.products.find((p) => p.id === order.lines[0].id)?.stock, stock[5] + 1);
  assert.equal(db.mail.filter((m) => m.subject.includes('Refund confirmed')).length, 1);
});

test('После отмены подтверждение из старой вкладки не создаёт и не оплачивает попытку', () => {
  const { db, place } = setup();
  const o = place();
  payment(db, o.id, o.key, 'open');
  const first = o.paymentId!;
  payment(db, o.id, o.key, 'fail', first);
  assert.throws(() => payment(db, o.id, o.key, 'pay', first));
  assert.equal(o.paymentId, first);
  assert.equal(o.payment, 'failed');
  payment(db, o.id, o.key, 'open');
  const second = o.paymentId!;
  assert.notEqual(first, second);
  assert.throws(() => payment(db, o.id, o.key, 'pay', first));
  assert.throws(() => payment(db, o.id, o.key, 'fail', first));
  payment(db, o.id, o.key, 'pay', second);
  payment(db, o.id, o.key, 'fail', second);
  processDue(db, Date.now() + 3000);
  assert.equal(o.paymentId, second);
  assert.equal(o.payment, 'paid');
  assert.equal(db.logs.filter(x => x.target === o.id && x.action === 'Оплата').length, 1);
});

test('Самовывоз при нехватке не объявляется готовым, после сверки возможна одна выдача', () => {
  const {db, manager, details, item, place} = setup();
  details.method = 'pickup';
  const o = place();
  advance(db, manager, o.id, 'pack');
  item.stock = 0;
  const mails = db.mail.length;
  assert.throws(() => advance(db, manager, o.id, 'ready'));
  assert.equal(o.readyAt, undefined);
  assert.equal(db.mail.length, mails);
  item.stock = 2;
  advance(db, manager, o.id, 'ready');
  item.stock = 0;
  assert.throws(() => advance(db, manager, o.id, 'collect'));
  assert.equal(o.payment, 'unpaid');
  item.stock = 2;
  advance(db, manager, o.id, 'collect');
  advance(db, manager, o.id, 'issue');
  assert.throws(() => advance(db, manager, o.id, 'issue'));
  assert.equal(item.stock, 0);
});

test('Зарубежный адрес не создаёт заказ, резерв и аккаунт у обоих перевозчиков', () => {
  for (const carrier of ['Почта России','СДЭК'] as const) {
    const {db, details, place, item} = setup();
    details.carrier = carrier;
    for (const address of ['Казахстан, Алматы, Абая 5','Almaty, Kazakhstan','Paris, France','Беларусь, Минск','New York, USA']) {
      details.address = address;
      assert.throws(() => place());
    }
    assert.equal(db.orders.length, 24);
    assert.equal(db.users.length, 6);
    assert.equal(reserved(db,item.id), 0);
    assert.equal(db.cart[item.id], 2);
    details.address = 'Россия, Казань, ул. Примерная 10';
    assert.equal(place().tariff, 30000);
  }
});

test('Даты возврата по Москве, журнал и защита от недействительных значений', () => {
  assert.equal(shopDay(Date.parse('2026-12-21T21:15:00Z')), '2026-12-22');
  const { db, manager, get } = setup();
  const o = get(1022);
  const r = o.returns[0];
  const initial = structuredClone(r);
  const decision = {
    approve: true, decision: 'Принято', demandDate: '2024-02-29',
    amount: o.lines[0].price, items: { [o.lines[0].id]: 1 },
  };
  for (const demandDate of ['2025-02-29', '203-01-03', shopDay(Date.now() + DAY)]) {
    assert.throws(() => decide(db, manager, o.id, r.id, { ...decision, demandDate }));
    assert.deepEqual(r, initial);
  }
  decide(db, manager, o.id, r.id, decision);
  const log = db.logs.find(x => x.target === o.id && x.action === 'Решение по возврату')!;
  assert.ok(log.before.includes(initial.demandDate));
  for (const token of [r.id, o.lines[0].id + ' × 1', decision.demandDate, decision.decision]) assert.ok(log.after.includes(token));
  const dates = { returnSentDate: '2024-03-01', returnReceivedDate: '2024-03-05' };
  recordTransit(db, manager, o.id, r.id, dates);
  assert.throws(() => recordTransit(db, manager, o.id, r.id, { ...dates, returnSentDate: '2024-03-06' }));
  assert.equal(r.returnSentDate, dates.returnSentDate);
  assert.equal(r.returnReceivedDate, dates.returnReceivedDate);
  assert.equal(db.tasks.filter(t => t.ref === r.id).length, 1);
});

test('Несогласованный платёж не заменяет проверку по ID, повтор не создаёт чек', () => {
  const { db, manager, get } = setup();
  const o = get(1018);
  const task = db.tasks.find(t => t.orderId === o.id)!;
  task.amount = o.total + 1;
  processDue(db, task.due);
  assert.ok(o.dispute);
  assert.equal(o.payment, 'pending');
  assert.equal(o.receipt, 'none');
  assert.throws(() => advance(db, manager, o.id, 'pack'));
  recheck(db, manager, o.id);
  assert.equal(o.dispute, undefined);
  assert.equal(o.payment, 'paid');
  assert.throws(() => recheck(db, manager, o.id));
  assert.equal(db.tasks.filter(t => t.ref === task.ref && t.type === 'receipt').length, 1);
});

test('Пропуск чека или возврата восстанавливается из записи без повторной выплаты', () => {
  const { db, manager, get } = setup();
  const o = get(1020);
  const r = o.returns[0];
  db.tasks = db.tasks.filter(t => t.orderId !== o.id);
  recheck(db, manager, o.id, 'refund', r.id);
  assert.throws(() => recheck(db, manager, o.id, 'refund', r.id));
  assert.equal(r.state, 'refunded');
  db.tasks = db.tasks.filter(t => t.orderId !== o.id);
  recheck(db, manager, o.id, 'refundReceipt', r.id);
  assert.equal(r.receipt, 'issued');
  assert.throws(() => recheck(db, manager, o.id, 'refundReceipt', r.id));
  assert.equal(db.mail.filter(m => m.id.startsWith(o.id)).length, 2);
  assert.equal(o.returns.length, 1);
  const pending = get(1018);
  pending.provider = [];
  db.tasks = [];
  recheck(db, manager, pending.id);
  assert.equal(db.tasks.length, 0);
  assert.equal(pending.payment, 'pending');
  assert.equal(pending.receipt, 'none');
  assert.ok(pending.lastCheck);
});

test('Дефицит после готовности позволяет сверить проведённую оплату и вернуть её только раз', () => {
  const { db, manager, get } = setup();
  const o = get(1011);
  const sku = db.products.find(p => p.id === o.lines[0].id)!;
  sku.stock = 0;
  assert.throws(() => advance(db, manager, o.id, 'collect'));
  assert.throws(() => advance(db, manager, o.id, 'reconcileCash', { reason: ' ' }));
  advance(db, manager, o.id, 'reconcileCash', { reason: 'Чек 77' });
  assert.throws(() => advance(db, manager, o.id, 'issue'));
  assert.throws(() => advance(db, manager, o.id, 'reconcileCash', { reason: 'Чек 77' }));
  cancel(db, manager, o.id, 'Нет товара');
  assert.equal(o.returns.length, 1);
  assert.equal(o.returns[0].amount, o.total);
  assert.equal(sku.stock, 0);
});

test('Невалидная правка получателя не меняет заказ, отправку писем и журнал', () => {
  const { db, manager, get } = setup();
  const o = get(1001);
  const before = structuredClone(db);
  for (const patch of [{ phone: 'нет' }, { address: 'Алматы, Казахстан' }, { name: ' ' }]) {
    assert.throws(() => correct(db, manager, o.id, { ...o, ...patch }));
    assert.deepEqual(db, before);
  }
});
