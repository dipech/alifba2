import { initialContent } from './content';
import { addUser, migrateProvider } from './operations';
import { DAY, HOUR, shopDay, uid, type Database, type Order, type Payment, type Status } from './model';

export function emptyDatabase(): Database {
  return {
    ...initialContent(),
    version: 1,
    cart: {},
    orders: [],
    users: [],
    sessions: [],
    nextOrder: 1001,
    logs: [],
    tasks: [],
    mail: [],
  };
}
// Age is in hours relative to the browser's first visit.
const examples: [Status, Payment, number][] = [
  ['new', 'unpaid', 0.02],
  ['new', 'failed', 0.08],
  ['new', 'active', 0.12],
  ['new', 'paid', 0.25],
  ['packing', 'paid', 2],
  ['sent', 'paid', 36],
  ['done', 'paid', 172],
  ['packing', 'paid', 1],
  ['new', 'unpaid', 0.1],
  ['packing', 'unpaid', 5],
  ['ready', 'unpaid', 16],
  ['ready', 'unpaid', 20],
  ['ready', 'unpaid', 208],
  ['ready', 'paid', 43],
  ['done', 'paid', 50],
  ['cancelled', 'unpaid', 73],
  ['cancelled', 'unpaid', 4],
  ['new', 'pending', 1.25],
  ['packing', 'paid', 3],
  ['cancelled', 'paid', 9],
  ['sent', 'paid', 75],
  ['done', 'paid', 123],
  ['done', 'paid', 350],
  ['done', 'paid', 400],
];
// Existing stores keep their users, sessions and any pending operations.
export function ensureCashier(db: Database) {
  if (db.users.some(user => user.role === 'cashier')) return;
  let email = 'cashier@gmail.com';
  for (let suffix = 2; db.users.some(user => user.email === email); suffix++) {
    email = 'cashier' + suffix + '@gmail.com';
  }
  addUser(db, email, 'cashier');
}

export function seed(now = Date.now()): Database {
  const db = emptyDatabase();
  addUser(db, 'admin@gmail.com', 'admin');
  const manager = addUser(db, 'manager@gmail.com', 'manager');
  const customers = ['Амина Алиева', 'Тимур Магомедов', 'Мария Соколова'].map((name, i) => {
    const u = addUser(db, 'client' + (i + 1) + '@gmail.com', 'customer');
    u.verified = true;
    return { ...u, name };
  });
  ensureCashier(db);
  examples.forEach(([status, payment, hours], index) => {
    const n = index + 1;
    const id = String(db.nextOrder++);
    const c = customers[Math.floor(index / 8)];
    const pickup = n > 8 && n < 17;
    const store = index % 2;
    const point = db.stores[store];
    const shipped = status === 'sent' || status === 'done';
    const lines = [db.products[index], db.products[(index + 5) % db.products.length]]
      .slice(0, n % 3 === 0 ? 2 : 1)
      .map((p, i) => ({
        id: p.id,
        name: p.name,
        en: p.en.name,
        price: p.price,
        quantity: i === 0 && (n === 23 || n === 22 || n % 4 === 0) ? 2 : 1,
      }));
    const tariff = pickup ? 0 : db.tariff;
    const created = now - Math.round(hours * HOUR);
    const order: Order = {
      id,
      userId: c.id,
      created,
      status,
      payment,
      lines,
      key: uid(),
      email: c.email,
      name: c.name,
      phone: '+7 000 000-00-0' + (Math.floor(index / 8) + 1),
      locale: n % 6 === 0 ? 'en' : 'ru',
      store,
      method: pickup ? 'pickup' : 'delivery',
      carrier: store ? 'Почта России' : 'СДЭК',
      address: pickup
        ? ''
        : ['Москва, ул. Примерная, д. 5, кв. 21', '', 'Казань, ул. Примерная, д. 14'][Math.floor(index / 8)],
      storeName: pickup ? point.address : '',
      storeEn: pickup ? point.en.address : '',
      total: lines.reduce((s, l) => s + l.price * l.quantity, tariff),
      tariff,
      shipped,
      paymentId: payment === 'unpaid' ? undefined : uid(),
      receipt: n === 8 ? 'error' : payment === 'paid' ? 'issued' : 'none',
      track: shipped && !pickup ? '1000000000' + id : '',
      point: shipped && !pickup ? 'Пункт выдачи, ул. Примерная, 1' : '',
      note: '',
      returns: [],
      readyAt: pickup && ['ready', 'done'].includes(status) ? created + 3 * HOUR : undefined,
      cancelReason:
        status === 'cancelled' ? (n === 17 ? 'Истёк срок оплаты' : 'По просьбе покупателя') : undefined,
      refusal: n === 21 ? 'Покупатель отказался по телефону. Ожидается ответ перевозчика.' : undefined,
      cancelRequest: n === 19 ? 'Прошу отменить заказ до отправки.' : undefined,
    };
    if (n === 3)
      db.tasks.push({
        id: uid(),
        orderId: id,
        type: 'expireAttempt',
        due: created + HOUR + 5 * 60000,
        ref: order.paymentId!,
      });
    if (n === 18)
      db.tasks.push({ id: uid(), orderId: id, type: 'pay', due: now + 15 * 60000, ref: order.paymentId! });
    if (n === 20 || n >= 22) {
      const requested = n === 22;
      const partial = n === 23;
      const completed = n >= 23;
      const items = requested ? {} : Object.fromEntries(lines.map((l) => [l.id, partial ? 1 : l.quantity]));
      const requestedAt = created + (n === 20 ? 2 : 48) * HOUR;
      const r: Order['returns'][number] = {
        id: uid(),
        created: requestedAt,
        reason: n === 20 ? 'Отмена до отправки' : 'Не подошёл товар',
        description: n === 20 ? 'Отказ от покупки' : 'Хочу вернуть ' + (partial ? 'одну книгу' : 'покупку') + '.',
        demandDate: shopDay(requestedAt),
        decision: requested ? '' : 'Возврат согласован',
        amount: requested ? 0 : partial ? lines[0].price : order.total,
        items,
        state: requested ? 'requested' : completed ? 'refunded' : 'processing',
        paymentId: order.paymentId,
        confirmedAt: completed ? created + 3 * DAY : undefined,
        receipt: completed ? 'issued' : 'none',
        restocked: completed,
        restockedItems: completed ? items : undefined,
      };
      order.returns.push(r);
      if (!completed && !requested)
        db.tasks.push({ id: uid(), type: 'refund', orderId: id, due: now + 5 * 60000, ref: r.id });
    }
    db.orders.push(order);
    function record(time: number, actor: string, action: string, before: string, after: string) {
      db.logs.push({ id: uid(), target: id, actor, time, action, before, after });
    }
    record(created, c.email, 'Заказ создан', '', 'Новый');
    if (payment === 'paid')
      record(
        created + (pickup ? 5 * HOUR : 5 * 60000),
        pickup ? manager.email : 'Система',
        'Оплата',
        'Ожидание',
        'Оплачен',
      );
    if (status === 'cancelled')
      record(created + HOUR, n === 17 ? 'Система' : manager.email, 'Статус заказа', 'Новый', 'Отменён');
    else if (status !== 'new') {
      record(created + HOUR / 2, manager.email, 'Статус заказа', 'Новый', 'В сборке');
      if (order.readyAt) record(order.readyAt, manager.email, 'Статус заказа', 'В сборке', 'Готов к выдаче');
      if (order.track)
        record(created + 4 * HOUR, manager.email, 'Отправление', 'В сборке', 'Отправлен · ' + order.track);
      if (status === 'done')
        record(
          created + (pickup ? 5.1 : 32) * HOUR,
          manager.email,
          'Статус заказа',
          pickup ? 'Готов к выдаче' : 'Отправлен',
          'Выполнен',
        );
    }
    if (order.cancelRequest) record(now - HOUR, c.email, 'Запрос отмены', '', order.cancelRequest);
    if (order.refusal) record(now - 3 * HOUR, manager.email, 'Отказ в пути', '', order.refusal);
    for (const r of order.returns) {
      record(r.created, c.email, 'Заявка на возврат', '', r.reason);
      if (r.decision) record(r.created + HOUR, manager.email, 'Возврат одобрен', '', r.amount / 100 + ' ₽');
      if (r.confirmedAt)
        record(r.confirmedAt, 'Система', 'Возврат подтверждён', 'В обработке', r.amount / 100 + ' ₽');
    }
  });
  migrateProvider(db);
  db.orders.sort((a, b) => b.created - a.created);
  db.logs.sort((a, b) => b.time - a.time);
  return db;
}
