import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureCashier, seed } from '../lib/seed';
import { saveItem } from '../lib/content';
import { DAY, available, type Database } from '../lib/model';
import {
  advance, blockEmployee, cancel, changeEmail, correct, createEmployee, decide, processDue,
  recheck, repeat, requestReturn, restock, retryReceipt,
} from '../lib/operations';

function setup() {
  const db = seed();
  const user = (role: 'admin' | 'manager' | 'cashier') => db.users.find(u => u.role === role)!;
  const order = (id: string) => db.orders.find(o => o.id === id)!;
  return { db, order, admin: user('admin'), manager: user('manager'), cashier: user('cashier') };
}

test('При обновлении сохраняются покупатель с занятой почтой, заказы, сеансы и ожидающие операции', () => {
  const { db, manager } = setup();
  db.users = db.users.filter(u => u.role !== 'cashier');
  const customer = db.users.find(u => u.role === 'customer')!;
  customer.email = 'cashier@gmail.com';
  db.cart[db.products[0].id] = 3;
  db.sessions.push({ id: 'active', userId: manager.id, expires: Date.now() + DAY });
  const before = structuredClone(db);
  ensureCashier(db);
  ensureCashier(db);
  const added = db.users.pop()!;
  assert.equal(added.email, 'cashier2@gmail.com');
  assert.equal(added.role, 'cashier');
  assert.deepEqual(db, before);
});

test('Администратор создаёт и блокирует кассира. При повторном открытии доступ не возвращается', () => {
  const { db, admin, manager, cashier } = setup();
  assert.throws(() => createEmployee(db, manager, 'other@example.com', 'cashier'));
  assert.throws(() => blockEmployee(db, manager, cashier.id, true));
  assert.throws(() => blockEmployee(db, admin, admin.id, true));
  createEmployee(db, admin, 'other@example.com', 'cashier');
  assert.equal(db.users.at(-1)?.role, 'cashier');
  db.sessions = [cashier, manager, cashier].map((u, i) => ({ id: String(i), userId: u.id, expires: Date.now() + DAY }));
  blockEmployee(db, admin, cashier.id, true);
  ensureCashier(db);
  assert.deepEqual(db.sessions.map(s => s.userId), [manager.id]);
  assert.throws(() => advance(db, cashier, '1011', 'collect'));
  assert.throws(() => cancel(db, cashier, '1011', 'Отмена'));
  assert.equal(db.users.filter(u => u.email === cashier.email).length, 1);
  blockEmployee(db, admin, cashier.id, false);
  assert.equal(db.sessions.length, 1);
  assert.equal(db.logs.filter(log => log.action === 'Доступ кассира' && log.actor === admin.email).length, 2);
});

test('Ограничения кассира действуют и при прямом вызове операций', () => {
  const { db, order, cashier } = setup();
  const snapshot = structuredClone(db);
  const pickup = order('1011');
  const item = db.products[0];
  const r = order('1022').returns[0];
  assert.throws(() => cancel(db, cashier, '1001', 'Доставка'));
  assert.throws(() => cancel(db, cashier, '1014', 'Оплачено'));
  assert.throws(() => advance(db, cashier, '1004', 'pack'));
  assert.throws(() => advance(db, cashier, '1005', 'ship', { track: '123', point: 'Почта' }));
  assert.throws(() => advance(db, cashier, '1009', 'pack'));
  assert.throws(() => advance(db, cashier, '1010', 'ready'));
  assert.throws(() => advance(db, cashier, pickup.id, 'reconcileCash', { reason: 'Чек' }));
  assert.throws(() => correct(db, cashier, pickup.id, { ...pickup, note: 'Изменено' }));
  assert.throws(() => changeEmail(db, cashier, pickup.userId, 'other@example.com'));
  assert.throws(() => saveItem(db, cashier, item, { ...item, stock: 0 }));
  assert.throws(() => repeat(db, cashier, '1015'));
  assert.throws(() => requestReturn(db, cashier, '1015', 'Брак', 'Ошибка'));
  assert.throws(() => decide(db, cashier, '1022', r.id, { ...r, decision: 'Отказ', approve: false }));
  assert.throws(() => recheck(db, cashier, '1018'));
  assert.throws(() => retryReceipt(db, cashier, '1008'));
  assert.deepEqual(db, snapshot);
});

test('Самовывоз обеих точек можно выдать только один раз, в том числе после семи дней', () => {
  const { db, order, cashier, manager } = setup();
  for (const id of ['1012', '1013']) {
    const o = order(id);
    const line = o.lines[0];
    const product = db.products.find(p => p.id === line.id)!;
    const stock = product.stock;
    const free = available(db, line.id);
    assert.throws(() => advance(db, cashier, id, 'issue'));
    advance(db, cashier, id, 'collect');
    assert.throws(() => advance(db, manager, id, 'collect'));
    assert.throws(() => cancel(db, cashier, id, 'Устаревшая форма'));
    advance(db, cashier, id, 'issue');
    assert.throws(() => advance(db, manager, id, 'issue'));
    assert.equal(o.status, 'done');
    assert.equal(product.stock, stock - line.quantity);
    assert.equal(available(db, line.id), free);
  }
  cancel(db, cashier, '1011', 'Отказ до оплаты');
  assert.throws(() => advance(db, cashier, '1011', 'collect'));
  assert.equal(order('1011').returns.length, 0);
});

test('После оплаты самовывоза запрос покупателя блокирует выдачу до решения менеджера', () => {
  const { db, order, cashier, manager } = setup();
  const o = order('1014');
  cancel(db, db.users.find(u => u.id === o.userId), o.id, 'Отказ');
  assert.throws(() => advance(db, cashier, o.id, 'issue'));
  assert.throws(() => cancel(db, cashier, o.id, 'Подтверждение'));
  assert.equal(o.returns.length, 0);
  cancel(db, manager, o.id, 'Согласовано');
  processDue(db, Date.now() + 5000);
  assert.equal(o.returns[0].state, 'refunded');
  assert.equal(o.returns[0].amount, o.total);
});

test('Частичный возврат на кассе после перезагрузки подтверждается один раз и не меняет склад', () => {
  const { db, order, cashier, manager } = setup();
  const o = order('1015');
  const line = o.lines[0];
  const stock = db.products.find(p => p.id === line.id)!.stock;
  requestReturn(db, db.users.find(u => u.id === o.userId), o.id, 'Брак', 'Повреждение');
  const r = o.returns[0];
  const data = { approve: true, decision: 'Согласовано', demandDate: r.demandDate,
    items: { [line.id]: 1 }, amount: line.price };
  assert.throws(() => decide(db, cashier, o.id, r.id, data));
  decide(db, manager, o.id, r.id, data);
  assert.throws(() => decide(db, manager, o.id, r.id, data));
  assert.equal(r.state, 'processing');
  assert.ok(r.amount < o.total);
  const saved: Database = JSON.parse(JSON.stringify(db));
  const op = saved.orders.find(v => v.id === o.id)!;
  const task = saved.tasks.find(t => t.ref === r.id)!;
  saved.tasks.push({ ...task });
  processDue(saved, Date.now() + 5000);
  assert.equal(op.status, 'done');
  assert.equal(op.returns[0].state, 'refunded');
  assert.equal(saved.logs.filter(l => l.target === o.id && l.action === 'Возврат подтверждён').length, 1);
  assert.equal(saved.tasks.filter(t => t.ref === r.id && t.type === 'refundReceipt').length, 1);
  processDue(saved, Date.now() + 10000);
  assert.equal(op.returns[0].receipt, 'issued');
  assert.throws(() => restock(saved, cashier, o.id, r.id));
  assert.equal(saved.products.find(p => p.id === line.id)!.stock, stock);
});
