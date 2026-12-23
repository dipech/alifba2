import type { Content } from './content';

export type Role = 'customer' | 'cashier' | 'manager' | 'admin';
export type User = { id: string; email: string; role: Role; blocked: boolean; verified: boolean };
export type Session = { id: string; userId: string; expires: number };
export type Status = 'new' | 'packing' | 'ready' | 'sent' | 'done' | 'cancelled';
export type Payment = 'unpaid' | 'active' | 'pending' | 'failed' | 'paid';
export type Receipt = 'none' | 'pending' | 'issued' | 'error';
export type ReturnRequest = {
  id: string;
  created: number;
  reason: string;
  description: string;
  state: 'requested' | 'rejected' | 'processing' | 'refunded';
  demandDate: string;
  returnSentDate?: string;
  returnReceivedDate?: string;
  decision: string;
  items: Record<string, number>;
  amount: number;
  receipt: Receipt;
  restocked: boolean;
  restockedItems?: Record<string, number>;
  paymentId?: string;
  confirmedAt?: number;
};
export type Details = {
  name: string;
  email: string;
  phone: string;
  method: 'delivery' | 'pickup';
  store: number;
  carrier: 'СДЭК' | 'Почта России';
  address: string;
  locale: 'ru' | 'en';
};
export type Line = { id: string; name: string; en: string; quantity: number; price: number };
export type Order = Details & {
  id: string;
  userId: string;
  created: number;
  status: Status;
  lines: Line[];
  total: number;
  tariff: number;
  storeName: string;
  storeEn: string;
  payment: Payment;
  provider?: Task[];
  dispute?: { ref: string; message: string };
  lastCheck?: { ref: string; message: string };
  paymentId?: string;
  receipt: Receipt;
  readyAt?: number;
  track: string;
  point: string;
  note: string;
  cancelRequest?: string;
  cancelReason?: string;
  refusal?: string;
  returns: ReturnRequest[];
  key: string;
  shipped: boolean;
};
export type Log = {
  id: string;
  time: number;
  actor: string;
  action: string;
  target: string;
  before: string;
  after: string;
};
export type Task = {
  id: string;
  due: number;
  orderId: string;
  type: 'pay' | 'expireAttempt' | 'receipt' | 'refund' | 'refundReceipt';
  ref: string;
  amount?: number;
  currency?: string;
  result?: 'succeeded' | 'declined' | 'unknown';
  paymentId?: string;
};
export type Mail = { id: string; to: string; subject: string; body: string; time: number };
export type Database = Content & {
  version: number;
  users: User[];
  sessions: Session[];
  orders: Order[];
  nextOrder: number;
  cart: Record<string, number>;
  logs: Log[];
  tasks: Task[];
  mail: Mail[];
};
export const HOUR = 3600000;
export const DAY = HOUR * 24;
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' });
export function shopDay(time = Date.now()) {
  return calendar.format(time);
}
export function uid() {
  return (
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('')
  );
}
export function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
export function requireManager(actor: User | undefined): User {
  check(actor && !actor.blocked && (actor.role === 'manager' || actor.role === 'admin'), 'Требуются права менеджера');
  return actor;
}
export function audit(db: Database, actor: User, action: string, target: string, before: string, after: string) {
  db.logs.unshift({ id: uid(), time: Date.now(), actor: actor.email, action, target, before, after });
}
export function reserved(db: Database, id: string) {
  return db.orders.reduce(
    (sum, o) =>
      o.shipped || o.status === 'cancelled' || o.status === 'done'
        ? sum
        : sum + (o.lines.find((l) => l.id === id)?.quantity ?? 0),
    0,
  );
}
export function stockShortage(db: Database, order: Order) {
  return order.lines.filter(line => {
    const item = db.products.find(p => p.id === line.id);
    return !item || item.stock < reserved(db, line.id);
  });
}
export function available(db: Database, id: string) {
  const item = db.products.find((p) => p.id === id);
  return !item || item.hidden ? 0 : Math.max(0, item.stock - reserved(db, id));
}
