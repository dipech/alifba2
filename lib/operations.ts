import { outsideDeliveryArea, recipientError } from './recipient';
import { audit, available, check, HOUR, shopDay, requireManager, stockShortage, uid } from './model';
import type { Database, Details, Order, ReturnRequest, Role, Task, User } from './model';
import { formatMoney } from './i18n';

type Actor = User | undefined;
const system: User = { id: 'system', email: 'Система', verified: true, blocked: false, role: 'admin' };
const stages = {
  new: 'Новый',
  packing: 'В сборке',
  ready: 'Готов к выдаче',
  sent: 'Отправлен',
  done: 'Выполнен',
  cancelled: 'Отменён',
};
export function normalizeEmail(email: string) {
  const value = email.trim().toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254, 'Проверьте адрес электронной почты');
  return value;
}
export function addUser(db: Database, email: string, role: Role): User {
  email = normalizeEmail(email);
  check(!db.users.some((u) => u.email === email), 'Этот адрес уже занят');
  const user = { id: uid(), email, role, blocked: false, verified: role !== 'customer' };
  db.users.push(user);
  return user;
}
export function createEmployee(db: Database, actor: Actor, email: string, role: 'manager' | 'cashier') {
  const admin = requireManager(actor);
  check(admin.role === 'admin', 'Только для администратора');
  check(role === 'manager' || role === 'cashier', 'Выберите роль сотрудника');
  const user = addUser(db, email, role);
  audit(db, admin, role === 'cashier' ? 'Новый кассир' : 'Новый менеджер', user.email, '', 'Доступ открыт');
}
export function blockEmployee(db: Database, actor: Actor, userId: string, blocked: boolean) {
  const admin = requireManager(actor);
  const user = db.users.find((u) => u.id === userId);
  check(admin.role === 'admin' && (user?.role === 'manager' || user?.role === 'cashier'), 'Недостаточно прав');
  if (user.blocked === blocked) return;
  user.blocked = blocked;
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  audit(db, admin, user.role === 'cashier' ? 'Доступ кассира' : 'Доступ менеджера', user.email, blocked ? 'Открыт' : 'Закрыт', blocked ? 'Закрыт' : 'Открыт');
}
export function changeEmail(db: Database, actor: Actor, userId: string, email: string) {
  const manager = requireManager(actor);
  const user = db.users.find((u) => u.id === userId);
  check(user?.role === 'customer', 'Покупатель не найден');
  email = normalizeEmail(email);
  check(!db.users.some((u) => u.email === email), 'Этот адрес уже занят');
  audit(db, manager, 'Изменена почта покупателя', user.id, user.email, email);
  user.email = email;
  user.verified = false;
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  db.mail.push({
    id: uid(),
    to: email,
    subject: 'Alifba · Подтвердите адрес',
    body: 'Войдите на сайт с новым адресом и подтвердите его кодом.',
    time: Date.now(),
  });
}

const subjects = {
  created: ['Заказ оформлен', 'Order placed'],
  paid: ['Оплата подтверждена', 'Payment confirmed'],
  corrected: ['Данные получателя изменены', 'Recipient details updated'],
  sent: ['Заказ отправлен', 'Order shipped'],
  ready: ['Заказ готов к выдаче', 'Ready for collection'],
  cancelled: ['Заказ отменён', 'Order cancelled'],
  receipt: ['Чек оплаты', 'Payment receipt'],
  refundReceipt: ['Чек возврата', 'Refund receipt'],
  result: ['Решение о возврате', 'Return decision'],
  refund: ['Деньги возвращены', 'Refund confirmed'],
};
function notify(db: Database, o: Order, event: keyof typeof subjects, ru: string, en: string, ref = '') {
  const id = [o.id, event, ref].join('-');
  if (db.mail.some((m) => m.id === id)) return;
  const to = db.users.find((u) => u.id === o.userId)?.email ?? o.email;
  const english = o.locale === 'en';
  db.mail.push({
    id,
    to,
    time: Date.now(),
    subject: 'Alifba · №' + o.id + ' · ' + subjects[event][english ? 1 : 0],
    body: english ? en : ru,
  });
}
function findOrder(db: Database, id: string) {
  const o = db.orders.find((x) => x.id === id);
  check(o, 'Заказ не найден');
  return o;
}
function access(o: Order, actor: Actor): asserts actor is User {
  check(actor && !actor.blocked && (actor.role === 'customer' ? o.userId === actor.id : actor.role === 'manager' || actor.role === 'admin'), 'Заказ недоступен');
}
function transition(db: Database, actor: User, o: Order, status: Order['status']) {
  audit(db, actor, 'Статус заказа', o.id, stages[o.status], stages[status]);
  o.status = status;
}
// The mock provider keeps a record independent of the notification queue.
// v1 orders can only be backfilled from operations still in the queue.
function register(o: Order, t: Task) {
  if (t.type === 'expireAttempt') return;
  const r = o.returns.find(x => x.id === t.ref);
  t.amount ??= r?.amount ?? o.total;
  t.currency ??= 'RUB';
  t.paymentId ??= o.paymentId;
  t.result ??= t.type === 'pay' && o.payment === 'active' ? 'declined' : 'succeeded';
  const records = o.provider ??= [];
  if (!records.some(x => x.type === t.type && x.ref === t.ref)) records.push({ ...t });
}

export function migrateProvider(db: Database) {
  for (const o of db.orders) {
    if (o.provider) continue;
    o.provider = [];
    for (const t of db.tasks) if (t.orderId === o.id) register(o, t);
  }
}

function schedule(db: Database, o: Order, type: Task['type'], ref: string, wait = 1700) {
  const id = type + '-' + ref;
  if (db.tasks.some(t => t.id === id)) return;
  const task = { id, type, ref, due: Date.now() + wait, orderId: o.id };
  register(o, task);
  db.tasks.push(task);
}

export function getQuote(db: Database, method: Details['method']) {
  return JSON.stringify([
    method,
    method === 'delivery' ? db.tariff : db.stores.map((s) => s.address),
    Object.entries(db.cart)
      .sort()
      .map(([id, q]) => {
        const p = db.products.find((x) => x.id === id);
        return [id, q, p?.name, p?.price, available(db, id) > 0];
      }),
  ]);
}
export function lostStock(db: Database, quote: string) {
  const [, , lines] = JSON.parse(quote) as [string, unknown, [string, number, string, number, boolean][]];
  return lines.some(([id, quantity, , , inStock]) => inStock && available(db, id) < quantity);
}

function carrierEn(carrier: Details['carrier']) {
  return carrier === 'СДЭК' ? 'CDEK' : 'Russian Post';
}

export function createOrder(db: Database, actor: Actor, details: Details, key: string, quote: string): Order {
  const prior = db.orders.find((o) => o.key === key);
  if (prior) return prior;
  const en = details.locale === 'en';
  const delivery = details.method === 'delivery';
  check(quote && !lostStock(db, quote), en ? 'Order not placed. Insufficient stock. Check your basket.'
    : 'Заказ не создан. Недостаточно товара в наличии. Проверьте корзину.');
  check(
    key && quote === getQuote(db, details.method),
    en ? 'Please review the updated total' : 'Условия изменились. Проверьте сумму ещё раз',
  );
  const invalid = recipientError(details);
  check(!invalid, invalid);
  const email = normalizeEmail(details.email);
  check(
    details.name.trim() &&
      details.phone.trim() &&
      (delivery ? details.address.trim() && details.carrier : db.stores[details.store]),
    en ? 'Check your contact and delivery details' : 'Проверьте контакты и способ получения',
  );
  const lines = Object.entries(db.cart).flatMap(([id, quantity]) => {
    const item = db.products.find((p) => p.id === id);
    const count = available(db, id);
    if (!item || count === 0) return [];
    check(
      Number.isInteger(quantity) && quantity > 0 && quantity <= Math.min(count, 99),
      en ? 'Update item quantities' : 'Уточните количество в корзине',
    );
    return [{ id, name: item.name, en: item.en.name || item.name, price: item.price, quantity }];
  });
  check(lines.length, en ? 'No available items' : 'Нет доступных товаров');
  const existing = db.users.find((u) => u.email === email);
  check(!existing || existing.role === 'customer', en ? 'Use a customer email' : 'Укажите почту покупателя');
  if (actor?.role === 'customer')
    check(existing?.id === actor.id, en ? 'Use your account email' : 'Укажите почту своего аккаунта');
  const user = existing ?? addUser(db, email, 'customer');
  if (!existing)
    db.mail.push({
      id: uid(),
      to: email,
      time: Date.now(),
      subject: en ? 'Confirm your email' : 'Подтвердите адрес',
      body: en ? 'Sign in to see your orders.' : 'Войдите по коду, чтобы открыть заказы.',
    });
  const tariff = delivery ? db.tariff : 0;
  const store = db.stores[details.store];
  const order: Order = {
    ...details,
    email,
    id: String(db.nextOrder++),
    created: Date.now(),
    key,
    userId: user.id,
    lines,
    tariff,
    total: lines.reduce((s, l) => s + l.price * l.quantity, tariff),
    status: 'new',
    shipped: false,
    storeName: delivery ? '' : store.address,
    storeEn: delivery ? '' : store.en.address || store.address,
    payment: 'unpaid',
    receipt: 'none',
    track: '',
    point: '',
    note: '',
    returns: [],
  };
  db.orders.unshift(order);
  for (const l of lines) delete db.cart[l.id];
  audit(db, actor ?? user, 'Заказ создан', order.id, '', stages.new);
  const summary =
    lines.map((l) => (en ? l.en : l.name) + ' × ' + l.quantity).join(', ') +
    ' · ' +
    formatMoney(order.total, details.locale);
  const deadline = new Date(order.created + HOUR).toLocaleString(en ? 'en-GB' : 'ru-RU');
  notify(
    db,
    order,
    'created',
    summary +
      ' · ' +
      (delivery
        ? details.carrier + ', ' + details.address + '. Оплатите до ' + deadline
        : order.storeName + '. Оплата при выдаче'),
    summary +
      ' · ' +
      (delivery
        ? carrierEn(details.carrier) + ', ' + details.address + '. Pay by ' + deadline
        : order.storeEn.replace(/\.$/, '') + '. Pay on collection'),
  );
  return order;
}
export function payment(db: Database, id: string, key: string, action: 'open' | 'pay' | 'fail', attemptId?: string) {
  const o = findOrder(db, id);
  check(!o.dispute && o.key === key && o.method === 'delivery' && o.status === 'new' && !o.cancelRequest, 'Оплата недоступна');
  if (o.payment === 'pending' || o.payment === 'paid') return;
  check(action === 'fail' || !outsideDeliveryArea(o),
    o.locale === 'ru' ? 'Уточните адрес в магазине. Доставка только по России.' : 'Contact the shop. Delivery is only available in Russia.');
  if (action !== 'open') {
    check(o.payment === 'active' && attemptId && attemptId === o.paymentId,
      o.locale === 'en' ? 'Payment attempt changed. Check the order.' : 'Попытка оплаты изменилась. Проверьте заказ.');
  } else if (o.payment !== 'active') {
    check(Date.now() < o.created + HOUR, 'Время оплаты истекло');
    o.paymentId = uid();
    o.payment = 'active';
    // The simulated provider closes an abandoned attempt five minutes after
    // the shop's deadline. A submitted charge is never expired by this event.
    schedule(db, o, 'expireAttempt', o.paymentId, o.created + HOUR + 5 * 60000 - Date.now());
  }
  if (action === 'open') return;
  db.tasks = db.tasks.filter((t) => !(t.type === 'expireAttempt' && t.orderId === o.id));
  if (action === 'fail') {
    o.payment = 'failed';
    return;
  }
  o.payment = 'pending';
  schedule(db, o, 'pay', o.paymentId!);
}
function markPaid(db: Database, o: Order, actor: User) {
  o.payment = 'paid';
  o.paymentId ??= uid();
  o.receipt = o.method === 'pickup' ? 'issued' : 'pending';
  if (o.receipt === 'pending') schedule(db, o, 'receipt', o.paymentId);
  const amount = formatMoney(o.total, o.locale);
  audit(db, actor, 'Оплата', o.id, 'Ожидание', amount);
  notify(db, o, 'paid', 'Оплачено ' + amount, 'Paid ' + amount);
}
function newReturn(reason: string, description: string): ReturnRequest {
  return {
    id: uid(),
    created: Date.now(),
    reason,
    description,
    state: 'requested',
    demandDate: shopDay(),
    decision: '',
    items: {},
    amount: 0,
    receipt: 'none',
    restocked: false,
  };
}
function submitRefund(db: Database, o: Order, r: ReturnRequest, actor: User) {
  r.paymentId = o.paymentId;
  r.state = 'processing';
  audit(db, actor, 'Возврат одобрен', o.id, r.reason, formatMoney(r.amount, 'ru'));
  schedule(db, o, 'refund', r.id, 4000);
}
function closeOrder(db: Database, o: Order, actor: User, reason: string) {
  o.cancelReason = reason;
  delete o.cancelRequest;
  transition(db, actor, o, 'cancelled');
  audit(db, actor, 'Причина отмены', o.id, '', reason);
  const paid = o.payment === 'paid';
  if (paid && !o.shipped) {
    const r = newReturn(reason, '');
    r.items = Object.fromEntries(o.lines.map((l) => [l.id, l.quantity]));
    r.amount = o.total;
    r.decision = o.locale === 'ru' ? 'Полный возврат до передачи заказа' : 'Full refund before handover';
    o.returns.push(r);
    submitRefund(db, o, r, actor);
  }
  notify(
    db,
    o,
    'cancelled',
    reason + (paid && !o.shipped ? ' · Возврат обрабатывается' : ''),
    reason + (paid && !o.shipped ? ' · Refund in progress' : ''),
  );
}
export function canCashierCancel(o: Order) {
  return o.method === 'pickup' && o.payment === 'unpaid' && !o.cancelRequest && !o.dispute &&
    (o.status === 'new' || o.status === 'packing' || o.status === 'ready');
}

export function cancel(db: Database, actor: Actor, id: string, reason: string) {
  const o = findOrder(db, id);
  if (actor?.role === 'cashier') {
    check(!actor.blocked && canCashierCancel(o), 'Отмена недоступна');
  } else access(o, actor);
  check(!o.shipped && !['done', 'cancelled'].includes(o.status), 'Отмена недоступна');
  if (o.cancelRequest && actor.role === 'customer') return;
  reason = reason.trim() || 'Отказ покупателя';
  if (o.payment === 'pending' || o.payment === 'active' || (actor.role === 'customer' && o.payment === 'paid')) {
    if (o.cancelRequest) return;
    o.cancelRequest = reason;
    audit(db, actor, 'Запрос отмены', id, '', reason);
    if (o.payment === 'active') schedule(db, o, 'pay', o.paymentId!);
    return;
  }
  closeOrder(db, o, actor, reason);
}
export function repeat(db: Database, actor: Actor, id: string) {
  const o = findOrder(db, id);
  access(o, actor);
  const missing: string[] = [];
  for (const l of o.lines) {
    const quantity = Math.min(available(db, l.id), l.quantity, 99);
    if (quantity < l.quantity) missing.push(o.locale === 'en' ? l.en : l.name);
    if (quantity > 0) db.cart[l.id] = Math.max(quantity, db.cart[l.id] ?? 0);
  }
  return missing;
}
export function correct(
  db: Database,
  actor: Actor,
  id: string,
  fields: Pick<Details, 'name' | 'phone' | 'address'> & { note: string },
) {
  const manager = requireManager(actor);
  const o = findOrder(db, id);
  check(
    fields.name.trim() && fields.phone.trim() && (o.method !== 'delivery' || fields.address.trim()),
    'Проверьте данные получателя',
  );
  if (fields.name.trim() !== o.name || fields.phone.trim() !== o.phone || fields.address.trim() !== o.address) {
    check(fields.address.trim() === o.address || (o.method === 'delivery' && !o.shipped), 'Адрес уже нельзя изменить');
    const invalid = recipientError({ ...o, ...fields, locale: 'ru' });
    check(!invalid, invalid);
  }
  let changed = false;
  for (const k of ['name', 'phone', 'address', 'note'] as const) {
    const v = fields[k].trim();
    if (v === o[k]) continue;
    audit(db, manager, { name: 'ФИО', phone: 'Телефон', address: 'Адрес', note: 'Комментарий' }[k], id, o[k], v);
    if (k !== 'note') changed = true;
    o[k] = v;
  }
  if (changed)
    notify(db, o, 'corrected', 'Проверьте данные в личном кабинете.', 'Check your account for details.', uid());
}

type Action = 'pack' | 'ready' | 'collect' | 'reconcileCash' | 'issue' | 'ship' | 'deliver' | 'refuse' | 'undelivered';
export function advance(
  db: Database,
  actor: Actor,
  id: string,
  action: Action,
  data: { track?: string; point?: string; reason?: string } = {},
) {
  const o = findOrder(db, id);
  const pickup = o.method === 'pickup';
  if (actor?.role === 'cashier') {
    check(!actor.blocked && pickup && (action === 'collect' || action === 'issue'), 'Действие недоступно кассиру');
  }
  const employee = actor?.role === 'cashier' ? actor : requireManager(actor);
  const paid = o.payment === 'paid';
  check(!o.dispute, 'Сначала сверьте оплату');
  check(action !== 'ship' || !outsideDeliveryArea(o), 'Уточните адрес. Доставка только по России.');
  check(!o.cancelRequest, 'Сначала рассмотрите заявку на отмену');
  const msg = 'Действие недоступно. Проверьте статус заказа';
  if (action === 'ready' || action === 'collect' || action === 'issue' || action === 'ship') {
    check(!stockShortage(db, o).length, 'Недостаточно товара на складе. Сверьте остаток и резервы.');
  }
  switch (action) {
    case 'pack':
      check(o.status === 'new' && (pickup || paid), msg);
      transition(db, employee, o, 'packing');
      break;
    case 'ready': {
      check(pickup && o.status === 'packing', msg);
      o.readyAt = Date.now();
      transition(db, employee, o, 'ready');
      const until = new Date(o.readyAt + 7 * 24 * HOUR).toLocaleString(o.locale === 'ru' ? 'ru-RU' : 'en-GB');
      notify(db, o, 'ready', o.storeName + ' · Заберите до ' + until, o.storeEn + ' · Collect by ' + until);
      break;
    }
    case 'reconcileCash':
    case 'collect':
      check(pickup && o.status === 'ready' && o.payment === 'unpaid', msg);
      if (action === 'reconcileCash') {
        check(data.reason?.trim(), 'Укажите документ кассы');
        audit(db, employee, 'Сверка с кассой', id, '', data.reason!.trim());
      }
      markPaid(db, o, employee);
      break;
    case 'issue':
    case 'ship':
      check(
        paid && (action === 'issue' ? pickup && o.status === 'ready' : !pickup && o.status === 'packing'),
        msg,
      );
      if (!pickup) {
        check(data.track?.trim() && data.point?.trim(), 'Укажите пункт и трек-номер');
        o.track = data.track!.trim();
        o.point = data.point!.trim();
        const tracking = [o.carrier, o.point, o.track].join(' · ');
        notify(db, o, 'sent', tracking, [carrierEn(o.carrier), o.point, o.track].join(' · '));
        audit(db, employee, 'Отправление', id, '', tracking);
      }
      for (const line of o.lines) {
        const item = db.products.find((p) => p.id === line.id);
        check(item && item.stock >= line.quantity, 'Недостаточно товара на складе');
        audit(db, employee, 'Передача · ' + item.name, id, String(item.stock), String(item.stock - line.quantity));
        item.stock -= line.quantity;
      }
      o.shipped = true;
      transition(db, employee, o, pickup ? 'done' : 'sent');
      break;
    case 'deliver':
      check(o.status === 'sent', msg);
      transition(db, employee, o, 'done');
      break;
    case 'refuse':
      check(o.status === 'sent' && !o.refusal && data.reason?.trim(), msg);
      o.refusal = data.reason!.trim();
      audit(db, employee, 'Отказ в пути', id, '', o.refusal);
      break;
    case 'undelivered':
      check(o.status === 'sent' && o.refusal, msg);
      closeOrder(db, o, employee, data.reason?.trim() || o.refusal);
      break;
  }
}
export function requestReturn(db: Database, actor: Actor, id: string, reason: string, description: string) {
  const o = findOrder(db, id);
  access(o, actor);
  check(
    o.status === 'done' || (o.shipped && o.status === 'cancelled' && actor.role !== 'customer'),
    'Возврат недоступен',
  );
  check(reason.trim() && description.trim(), 'Укажите причину и описание');
  check(!o.returns.some((r) => r.state === 'requested'), 'Обращение уже зарегистрировано');
  check(
    o.lines.some((l) => l.quantity > o.returns.reduce((sum, r) => sum + (r.items[l.id] ?? 0), 0)),
    'Все позиции уже возвращены',
  );
  check(o.returns.reduce((sum, r) => sum + r.amount, 0) < o.total, 'Вся сумма уже возвращена');
  o.returns.unshift(newReturn(reason.trim(), description.trim()));
  audit(db, actor, 'Заявка на возврат', id, '', reason);
}
type ReturnDates = Pick<ReturnRequest, 'demandDate' | 'returnSentDate' | 'returnReceivedDate'>;

function validateDates({ demandDate, returnSentDate, returnReceivedDate }: ReturnDates) {
  const today = shopDay();
  for (const date of [demandDate, returnSentDate, returnReceivedDate]) {
    if (!date) continue;
    check(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date && date <= today, 'Проверьте дату. Будущая дата недопустима.');
  }
  check(!returnSentDate || !returnReceivedDate || returnSentDate <= returnReceivedDate,
    'Дата получения не может быть раньше отправки.');
}

function returnSummary(r: ReturnRequest) {
  const items = Object.entries(r.items).map(([sku, qty]) => sku + ' × ' + qty).join(', ');
  return [r.id, r.reason, 'Требование ' + r.demandDate, 'Отправка ' + (r.returnSentDate || '—'),
    'Получение ' + (r.returnReceivedDate || '—'), items, formatMoney(r.amount, 'ru'), r.decision].filter(Boolean).join(' · ');
}

export function recordTransit(db: Database, actor: Actor, id: string, returnId: string,
  dates: Omit<ReturnDates, 'demandDate'>) {
  const manager = requireManager(actor);
  const r = findOrder(db, id).returns.find(x => x.id === returnId);
  check(r, 'Заявка не найдена');
  validateDates({ ...r, ...dates });
  const before = returnSummary(r);
  r.returnSentDate = dates.returnSentDate || undefined;
  r.returnReceivedDate = dates.returnReceivedDate || undefined;
  audit(db, manager, 'Пересылка возврата', id, before, returnSummary(r));
}

export function decide(
  db: Database,
  actor: Actor,
  id: string,
  returnId: string,
  data: ReturnDates & Pick<ReturnRequest, 'decision' | 'items' | 'amount'> & { approve: boolean },
) {
  const manager = requireManager(actor);
  const o = findOrder(db, id);
  const r = o.returns.find((x) => x.id === returnId);
  check(
    r?.state === 'requested' && data.decision.trim() && data.demandDate,
    'Проверьте решение и дату требования',
  );
  validateDates(data);
  const before = returnSummary(r);
  if (data.approve) {
    const used = o.returns.filter((x) => ['processing', 'refunded'].includes(x.state));
    const remaining = o.total - used.reduce((sum, x) => sum + x.amount, 0);
    check(
      Number.isSafeInteger(data.amount) && data.amount > 0 && data.amount <= remaining,
      'Проверьте сумму к возврату',
    );
    const items = Object.entries(data.items).filter(([, n]) => n !== 0);
    check(items.length, 'Укажите возвращаемые позиции');
    for (const [sku, qty] of items) {
      const line = o.lines.find((l) => l.id === sku);
      check(
        line &&
          Number.isInteger(qty) &&
          qty > 0 &&
          qty + used.reduce((sum, x) => sum + (x.items[sku] ?? 0), 0) <= line.quantity,
        'Количество превышает доступное для возврата',
      );
    }
    r.items = Object.fromEntries(items);
    r.amount = data.amount;
    submitRefund(db, o, r, manager);
  } else {
    r.state = 'rejected';
  }
  r.demandDate = data.demandDate;
  r.returnSentDate = data.returnSentDate || undefined;
  r.returnReceivedDate = data.returnReceivedDate || undefined;
  r.decision = data.decision.trim();
  audit(
    db,
    manager,
    'Решение по возврату',
    id,
    before,
    (data.approve ? 'Одобрено · ' : 'Отклонено · ') + returnSummary(r),
  );
  notify(db, o, 'result', r.decision, r.decision, r.id);
}
export function restock(
  db: Database,
  actor: Actor,
  id: string,
  returnId: string,
  accepted?: Record<string, number>,
) {
  const manager = requireManager(actor);
  const o = findOrder(db, id);
  const r = o.returns.find((x) => x.id === returnId);
  check(o.shipped && r && !r.restocked && ['processing', 'refunded'].includes(r.state), 'Приёмка недоступна');
  for (const [sku, count] of Object.entries(accepted ?? r.items)) {
    check(
      Number.isSafeInteger(count) && count >= 0 && count <= (r.items[sku] ?? 0),
      'Проверьте количество принятых товаров',
    );
    if (!count) continue;
    const item = db.products.find((x) => x.id === sku);
    check(item, 'Товар не найден');
    audit(db, manager, 'Приёмка · ' + item.name, id, String(item.stock), String(item.stock + count));
    item.stock += count;
  }
  r.restockedItems = accepted ?? r.items;
  r.restocked = true;
  audit(db, manager, 'Проверка возврата', id, 'Ожидание', 'Завершена');
}
export function retryReceipt(db: Database, actor: Actor, id: string, returnId?: string) {
  const manager = requireManager(actor);
  const o = findOrder(db, id);
  const target = returnId ? o.returns.find((r) => r.id === returnId) : o;
  check(target?.receipt === 'error', 'Чек уже обработан');
  target.receipt = 'pending';
  audit(db, manager, 'Повторная сверка чека', id, 'Ошибка', 'В обработке');
  schedule(db, o, returnId ? 'refundReceipt' : 'receipt', returnId ?? o.paymentId!);
}
export function recheck(db: Database, actor: Actor, id: string, type: Task['type'] = 'pay', returnId?: string) {
  const manager = requireManager(actor);
  const o = findOrder(db, id);
  const r = o.returns.find(x => x.id === returnId);
  const ref = type === 'pay' ? o.dispute?.ref ?? o.paymentId : returnId ?? o.paymentId;
  check(ref && (type === 'pay' ? o.payment === 'pending' || o.dispute :
    type === 'receipt' ? o.receipt === 'pending' : type === 'refund' ? r?.state === 'processing' :
    type === 'refundReceipt' && r?.receipt === 'pending'), 'Операция уже проверена');
  const record = o.provider?.find(x => x.type === type && x.ref === ref);
  const unknown = !record || !record.result || record.result === 'unknown';
  o.lastCheck = unknown ? { ref, message: 'Нет подтверждения по операции ' + ref + '. Повторите сверку позже.' } : undefined;
  audit(db, manager, type === 'pay' ? 'Сверка оплаты' : type === 'refund' ? 'Сверка возврата' : 'Сверка чека',
    id, ref, o.lastCheck?.message || 'Получен ответ по операции ' + ref);
  if (record && !unknown) applyTask(db, record);
}

function applyTask(db: Database, t: Task) {
  const o = findOrder(db, t.orderId);
  if (t.type === 'expireAttempt') {
    if (o.payment === 'active' && o.paymentId === t.ref) {
      o.payment = 'failed';
      audit(db, system, 'Проверка оплаты', o.id, 'Оплата начата', 'Списания не было');
    }
    return;
  }
  if (t.result !== 'succeeded' && t.result !== 'declined') return;
  if (o.lastCheck?.ref === t.ref) delete o.lastCheck;
  if (t.type === 'pay') {
    const current = o.paymentId === t.ref && t.paymentId === t.ref;
    if (t.result === 'declined') {
      if (!current || !['active', 'pending'].includes(o.payment)) return;
      o.payment = 'failed';
      if (o.dispute?.ref === t.ref) delete o.dispute;
      audit(db, system, 'Проверка оплаты', o.id, t.ref, 'Платёж отклонён');
      if (o.cancelRequest) closeOrder(db, o, system, o.cancelRequest);
      return;
    }
    const matches = current && t.amount === o.total && t.currency === 'RUB';
    if (matches && o.payment === 'paid') {
      if (o.dispute?.ref === t.ref) delete o.dispute;
      return;
    }
    if (!matches || o.status !== 'new' || !['pending', 'active'].includes(o.payment)) {
      const message = 'Спорный платёж ' + t.ref + ' · ' + (t.amount ?? '?') + ' коп. · ' + (t.currency ?? '?');
      if (o.dispute?.message !== message) {
        o.dispute = { ref: t.ref, message };
        audit(db, system, 'Нужна сверка', o.id, o.paymentId || '—', message);
      }
      return;
    }
    if (o.dispute?.ref === t.ref) delete o.dispute;
    markPaid(db, o, system);
    return;
  }
  const r = o.returns.find((x) => x.id === t.ref);
  if (t.result !== 'succeeded' || t.paymentId !== o.paymentId || t.currency !== 'RUB' ||
    t.amount !== (t.type === 'receipt' ? o.total : r?.amount)) return;
  if (t.type === 'receipt' && o.paymentId === t.ref && o.receipt === 'pending') {
    o.receipt = 'issued';
    notify(
      db,
      o,
      'receipt',
      'Чек на сумму ' + formatMoney(o.total, 'ru'),
      'Receipt for ' + formatMoney(o.total, 'en'),
    );
  }
  if (!r) return;
  if (t.type === 'refund' && r.state === 'processing' && r.paymentId === o.paymentId) {
    r.state = 'refunded';
    r.confirmedAt = Date.now();
    r.receipt = 'pending';
    schedule(db, o, 'refundReceipt', r.id);
    const amount = formatMoney(r.amount, o.locale);
    audit(db, system, 'Возврат подтверждён', o.id, 'В обработке', amount);
    notify(db, o, 'refund', 'Возвращено ' + amount, 'Refunded ' + amount, r.id);
  }
  if (t.type === 'refundReceipt' && r.receipt === 'pending') {
    r.receipt = 'issued';
    notify(
      db,
      o,
      'refundReceipt',
      'Чек на сумму ' + formatMoney(r.amount, 'ru'),
      'Receipt for ' + formatMoney(r.amount, 'en'),
      r.id,
    );
  }
}
export function nextDue(db: Database) {
  return Math.min(
    ...db.tasks.map((t) => t.due),
    ...db.sessions.map((s) => s.expires),
    ...db.orders
      .filter((o) => o.method === 'delivery' && o.status === 'new' && ['unpaid', 'failed'].includes(o.payment))
      .map((o) => o.created + HOUR),
  );
}
export function processDue(db: Database, now = Date.now()) {
  const due = db.tasks.filter((t) => t.due <= now);
  db.tasks = db.tasks.filter((t) => t.due > now);
  db.sessions = db.sessions.filter((s) => s.expires > now);
  for (const t of due) applyTask(db, t);
  for (const o of db.orders) {
    if (
      o.method === 'delivery' &&
      o.status === 'new' &&
      ['unpaid', 'failed'].includes(o.payment) &&
      o.created + HOUR <= now
    )
      closeOrder(
        db,
        o,
        system,
        o.cancelRequest || (o.locale === 'ru' ? 'Истёк срок оплаты' : 'Payment deadline passed'),
      );
  }
}
