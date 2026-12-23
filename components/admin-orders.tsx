'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, ChevronRight, Edit3, PackageCheck, Truck } from 'lucide-react';
import { DAY, HOUR, check, stockShortage, type Order, type Status } from '../lib/model';
import { outsideDeliveryArea } from '../lib/recipient';
import { advance, cancel, canCashierCancel, correct, recheck, retryReceipt } from '../lib/operations';
import { AdminDialog, AdminSearch, Blank, date, field, money, type AdminForm } from './admin-ui';
import { LogList } from './admin-users';
import { Returns } from './admin-returns';
import { useStore } from './store';

const stages: Record<Status, [string, string]> = {
  new: ['Новый', 'blue'], packing: ['В сборке', 'gold'], sent: ['Отправлен', 'purple'],
  ready: ['Готов к выдаче', 'green'], done: ['Выполнен', ''], cancelled: ['Отменён', 'red'],
};
const paymentText = {
  unpaid: 'Не оплачен', active: 'Оплата начата', pending: 'На проверке',
  failed: 'Платёж отклонён', paid: 'Оплачен',
};
const receiptText = { none: 'Нет', pending: 'В обработке', error: 'Ошибка', issued: 'Зарегистрирован' };
const overdue = (o: Order) => o.status === 'ready' && !!o.readyAt && o.readyAt + 7 * DAY <= Date.now();
const paymentCheck = (o: Order) => !!o.dispute || (o.payment === 'pending' && Date.now() >= o.created + HOUR);
function deadlinesFor(o: Order) {
  const checks: number[] = [];
  if (o.receipt === 'pending') checks.push(checkTime(o, 'receipt', o.paymentId));
  for (const r of o.returns) {
    if (r.state === 'processing') checks.push(checkTime(o, 'refund', r.id));
    if (r.receipt === 'pending') checks.push(checkTime(o, 'refundReceipt', r.id));
  }
  return checks;
}
function checkTime(o: Order, type: string, ref?: string) {
  const record = o.provider?.find(x => x.type === type && x.ref === ref);
  return record ? record.due + 15 * 60000 : 0;
}
const reconcile = (o: Order) => paymentCheck(o) || deadlinesFor(o).some(time => time <= Date.now()) || o.receipt === 'error' || o.returns.some(r => r.receipt === 'error');
function paymentLabel(o: Order) {
  if (o.returns.some(r => r.state === 'processing')) return 'Идёт возврат';
  const returned = o.returns.reduce((a, r) => a + (r.state === 'refunded' ? r.amount : 0), 0);
  if (returned) return returned === o.total ? 'Деньги возвращены' : 'Частичный возврат';
  return o.method === 'pickup' && o.payment === 'unpaid' && o.status !== 'cancelled'
    ? 'При выдаче' : paymentText[o.payment];
}
const orderTabs = {
  all: 'Все', new: 'Новые', packing: 'В сборке', ready: 'К выдаче',
  sent: 'Отправленные', done: 'Выполненные', cancelled: 'Отменённые',
};
const attentionTabs = {
  cancellation: 'На отмену', refusal: 'Отказы в пути', returns: 'На возврат',
  overdue: 'Срок хранения истёк', reconcile: 'Нужна сверка',
};
type Filter = keyof typeof orderTabs | keyof typeof attentionTabs;
const tabGroups = [
  { name: 'Этап заказа', tabs: orderTabs },
  { name: 'Требуют внимания', tabs: attentionTabs },
];

const pickupTabs = [{
  name: 'Этап заказа',
  tabs: { all: 'Все', new: 'Новые', packing: 'В сборке', ready: 'К выдаче', done: 'Выполненные', cancelled: 'Отменённые' },
}];

// An open request temporarily takes the place of the fulfilment stage in the list.
function queue(o: Order) {
  if (o.cancelRequest) return 'cancellation';
  if (o.status === 'sent' && o.refusal) return 'refusal';
  if (o.returns.some(r => r.state === 'requested')) return 'returns';
  return o.status;
}

function matches(o: Order, filter: Filter, cashier: boolean) {
  if (filter === 'all') return true;
  if (filter === 'overdue') return overdue(o);
  if (filter === 'reconcile') return reconcile(o);
  return (cashier ? o.status : queue(o)) === filter;
}

function Stage({ order: o }: { order: Order }) {
  const [name, tone] = stages[o.status];
  return <span className={'admin-badge ' + tone}>{name}</span>;
}

function OrderRow({ order: o }: { order: Order }) {
  const { db, user } = useStore();
  const cashier = user?.role === 'cashier';
  const group = queue(o);
  const attention = cashier ? [
    o.cancelRequest && 'Выдача приостановлена', overdue(o) && attentionTabs.overdue,
  ].filter(Boolean) : [
    group === 'cancellation' && 'Запрос на отмену', group === 'refusal' && 'Отказ в пути',
    group === 'returns' && 'Заявка на возврат', overdue(o) && attentionTabs.overdue, reconcile(o) && attentionTabs.reconcile,
  ].filter(Boolean);
  return <a className="admin-order-row" href={'#orders/' + o.id}>
    <div className="admin-number"><strong>№ {o.id}</strong><span className="admin-sub">{date(o.created)}</span></div>
    <div className="admin-contact">{o.name}<span className="admin-sub">{cashier ? o.phone : db.users.find(c => c.id === o.userId)?.email ?? o.email}</span></div>
    <div className="admin-get">{o.method === 'delivery' ? <><Truck size={16} /> {o.carrier}</> :
      <><PackageCheck size={16}/> {o.storeName.split(',')[0]}</>}</div>
    <div className="admin-row-stage"><Stage order={o} />
      {attention.length > 0 && <span className="admin-flag"><AlertCircle size={13} />{attention.join(' · ')}</span>}
    </div>
    <div className="admin-total"><strong>{money(o.total)}</strong><span className="admin-sub">{paymentLabel(o)}</span></div>
    <ChevronRight className="admin-next" size={17} />
  </a>;
}

export function AdminOrders({ id }: { id?: string }) {
  const { db, user } = useStore();
  const cashier = user?.role === 'cashier';
  const orders = useMemo(() => cashier ? db.orders.filter(o => o.method === 'pickup') : db.orders, [cashier, db.orders]);
  // Storage deadlines flag orders without mutating their status or releasing stock.
  const [lastDeadline, setLastDeadline] = useState(0);
  useEffect(() => {
    const now = Date.now();
    const deadlines = orders.flatMap(o => {
      if (o.status === 'ready' && o.readyAt) return [o.readyAt + 7 * DAY];
      if (o.payment === 'pending') return [o.created + HOUR];
      return deadlinesFor(o);
    }).filter(deadline => deadline > now);
    if (!deadlines.length) return;
    const timer = window.setTimeout(() => setLastDeadline(Date.now()), Math.min(...deadlines) - now + 20);
    return () => window.clearTimeout(timer);
  }, [orders, lastDeadline]);
  const [filter, setFilter] = useState<Filter>('all');
  const [store, setStore] = useState('');
  const [query, setQuery] = useState('');
  if (id) {
    const order = orders.find(o => o.id === id);
    return <div className="admin-stack">
      <a href="#orders" className="admin-back"><ArrowLeft size={17}/> К списку заказов</a>
      {order ? <OrderDetail key={order.id} order={order} /> : <Blank>Заказ не найден</Blank>}
    </div>;
  }
  const number = query.replace(/[№#\s]/g, '');
  const results = orders.filter(o =>
    (!store || (o.method === 'pickup' ? String(o.store) : 'delivery') === store) &&
    o.id.includes(number));
  const groups = (cashier ? pickupTabs : tabGroups).map(({ name, tabs }) => ({
    name,
    tabs: (Object.entries(tabs) as [Filter, string][]).map(([key, title]) => ({
      key, title,
      count: results.filter(o => matches(o, key, cashier)).length,
    })),
  }));
  const visible = results.filter(o => matches(o, filter, cashier));
  function clear() { setFilter('all'); setStore(''); setQuery(''); }
  const active = filter !== 'all' || query || store;
  return <div className="admin-stack">
    <div className="admin-title">
      <h1>{cashier ? 'Самовывоз' : 'Заказы'}</h1>
      {active ? <button className="admin-link" onClick={clear}>Сбросить фильтры</button> : null}
    </div>
    <div className="admin-panel admin-order-list">
      {groups.map(({ name, tabs }) =>
        <div key={name} className="admin-tabs" role="group" aria-label={name}>
          {tabs.map(({ key, title, count }) => <button key={key} aria-pressed={filter === key}
            onClick={() => setFilter(key)}>{title}<span>{count}</span></button>)}
        </div>)}
      <div className="admin-mobile-queue">
        <select aria-label="Группа заказов" value={filter} onChange={event => setFilter(event.target.value as Filter)}>
          {groups.map(({ name, tabs }) => <optgroup key={name} label={name}>
            {tabs.map(({ key, title, count }) =>
              <option key={key} value={key}>{key === 'all' ? 'Все заказы' : title} · {count}</option>)}
          </optgroup>)}
        </select>
      </div>
      <div className="admin-filters">
        <AdminSearch label="Номер заказа" query={query} setQuery={setQuery} />
        <select value={store} aria-label={cashier ? 'Точка выдачи' : 'Способ получения'} onChange={e => setStore(e.target.value)}>
          <option value="">{cashier ? 'Все точки выдачи' : 'Все способы получения'}</option>
          {!cashier && <option value="delivery">Доставка</option>}
          {db.stores.map((entry, index) => <option value={index} key={index}>{!cashier && 'Самовывоз · '}{entry.address.split(',')[0]}</option>)}
        </select>
      </div>
      <div className="admin-order-row admin-columns" aria-hidden>
        <span>Заказ</span><span>Получатель</span><span>{cashier ? 'Точка выдачи' : 'Получение'}</span><span>Статус</span><span className="admin-total">Сумма</span>
      </div>
      {visible.map(o => <OrderRow key={o.id} order={o} />)}
      {!visible.length && <Blank>Заказы не найдены</Blank>}
    </div>
  </div>;
}

function OrderDetail({ order: o }: { order: Order }) {
  const { db, user } = useStore();
  const cashier = user?.role === 'cashier';
  const [dialog, open] = useState<AdminForm>();
  const customer = db.users.find(u => u.id === o.userId);
  const delivery = o.method === 'delivery';
  const canCancel = !o.shipped && o.status !== 'cancelled' && o.status !== 'done';
  const shortage = canCancel ? stockShortage(db, o).map(line => line.name) : [];
  const awaiting = o.payment === 'active' || o.payment === 'pending';
  function edit() {
    open({
      title: 'Данные получателя', submit: 'Сохранить',
      fields: <>
        <label className="admin-field">ФИО<input name="name" defaultValue={o.name} maxLength={150} required /></label>
        <label className="admin-field">Телефон<input type="tel" name="phone" defaultValue={o.phone} maxLength={40} required /></label>
        {delivery && !o.shipped && canCancel && <label className="admin-field">Уточнение адреса
          <textarea name="address" defaultValue={o.address} maxLength={500} required />
        </label>}
        <label className="admin-field">Служебный комментарий
          <textarea name="note" defaultValue={o.note} maxLength={1000} placeholder="Виден только сотрудникам" />
        </label>
      </>,
      command: form => (state, actor) => {
        const current = state.orders.find(other => other.id === o.id);
        check(current && current.name === o.name && current.phone === o.phone && current.note === o.note && current.address === o.address,
          'Данные получателя уже изменились. Откройте форму заново.');
        correct(state, actor, o.id, {
          name: field(form, 'name'), phone: field(form, 'phone'), address: form.has('address') ? field(form, 'address') : o.address,
          note: field(form, 'note'),
        });
      },
    });
  }
  function cancelOrder() {
    open({
      title: 'Отмена заказа № ' + o.id, submit: awaiting ? 'Запросить отмену' : 'Подтвердить отмену', danger: true,
      fields: <>
        <div className="admin-notice warn">{o.payment === 'paid' ?
          <>К возврату {money(o.total)}{delivery ? ' с учётом доставки' : ''}. Подтверждение возврата появится отдельно.</> :
          awaiting ? 'Сборка остановится. Резерв сохранится до проверки платежа.' : 'Резерв будет снят. Возобновить заказ после отмены нельзя.'}</div>
        <label className="admin-field">Причина отмены<textarea name="reason" defaultValue={o.cancelRequest} required maxLength={500}/></label>
      </>,
      command: form => (state, actor) => {
        const current = state.orders.find(other => other.id === o.id);
        check(current?.payment === o.payment, 'Состояние оплаты изменилось. Проверьте заказ ещё раз.');
        check(field(form, 'reason'), 'Укажите причину отмены');
        cancel(state, actor, o.id, field(form, 'reason'));
      },
    });
  }
  const items = (
    <section className="admin-panel admin-stack">
      <h2>Состав заказа</h2>
      {o.lines.map(line => <div key={line.id} className="admin-line">
        <div>{line.name}<span className="admin-sub">Арт. {line.id} · {line.quantity} × {money(line.price)}</span></div>
        <strong>{money(line.quantity * line.price)}</strong>
      </div>)}
      {!cashier && <div className="admin-line"><span>{delivery ? 'Доставка' : 'Самовывоз'}</span><span>{money(o.tariff)}</span></div>}
      <div className="admin-line"><strong>Итого</strong><strong>{money(o.total)}</strong></div>
    </section>
  );
  return <>
    <div className="admin-title">
      <div><div className="admin-actions"><h1>Заказ № {o.id}</h1><Stage order={o} /></div>
        <span className="admin-sub">{date(o.created)} · {o.locale.toUpperCase()}</span></div>

    </div>
    {shortage.length > 0 && <div className="admin-notice alert">{cashier ? 'Выдача приостановлена. Сообщите менеджеру о нехватке товара' : 'Остаток меньше резерва. Проверьте товары до передачи заказа'} — {shortage.join(', ')}.</div>}
    {cashier && o.cancelRequest && <div className="admin-notice alert">Покупатель запросил отмену. Выдача приостановлена до решения менеджера.</div>}
    {!cashier && o.cancelRequest && <div className="admin-panel admin-stack">
      <h2>Запрос на отмену</h2><p>{o.cancelRequest}</p>
      {awaiting ? <p>Ожидаем сверки платежа, заказ остаётся в резерве.</p> :
        <div><button className="admin-btn danger" onClick={cancelOrder}>Подтвердить отмену</button></div>}
    </div>}
    {o.cancelReason && <div className="admin-notice">Причина отмены — {o.cancelReason}</div>}
    {overdue(o) && !o.cancelRequest && !shortage.length && <div className="admin-notice warn">Срок хранения истёк. Заказ остаётся в резерве. {cashier ? 'Заказ можно выдать до его отмены.' : 'Свяжитесь с покупателем.'}</div>}
    <div className="admin-details">
      <div className="admin-stack">
        <section className="admin-panel admin-stack">
          <div className="admin-row"><h2>{delivery ? 'Доставка' : 'Самовывоз'}</h2>
            <span className="admin-sub">{canCancel ? 'В резерве' : o.shipped || o.status === 'done' ? 'Товар списан' : 'Резерв снят'}</span>
          </div>
          <div><strong>{delivery ? o.carrier : o.storeName}</strong>{delivery && <p>{o.address}</p>}</div>
          {o.point && <p>Пункт выдачи — {o.point}</p>}
          {o.track && <p>Трек-номер — <strong>{o.track}</strong></p>}
          {o.readyAt && o.status === 'ready' && <p>Срок хранения до {date(o.readyAt + 7 * DAY)}</p>}
          {o.refusal && <div className="admin-notice warn">Отказ в пути — {o.refusal}</div>}
          {cashier && <>
            <div><span className="admin-sub">Получатель</span><strong>{o.name}</strong><p>{o.phone}</p></div>
            <div className="admin-row"><span>{o.payment === 'unpaid' && canCancel ? 'К оплате' : paymentLabel(o)}</span><strong>{money(o.total)}</strong></div>
          </>}
          {!o.cancelRequest && <NextActions order={o} open={open}/>}
          {(cashier ? canCashierCancel(o) : canCancel && !o.cancelRequest) && <div><button className="admin-link" onClick={cancelOrder}>Отменить заказ</button></div>}
        </section>
        {!cashier && items}
        {!cashier && <Returns order={o} open={open} />}
      </div>
      {cashier ? items : <div className="admin-stack">
        <section className="admin-panel admin-stack">
          <div className="admin-row">
            <h2>Получатель</h2>
            <button type="button" className="admin-icon" aria-label="Изменить данные получателя" title="Изменить данные получателя" onClick={edit}><Edit3 size={17}/></button>
          </div>
          <div><strong>{o.name}</strong><p>{o.phone}</p>
            <a href={'#customers/' + o.userId} className="admin-link">{customer?.email ?? o.email}</a>
          </div>
          {o.note && <div className="admin-notice"><strong>Для сотрудников</strong><p>{o.note}</p></div>}
        </section>
        <PaymentPanel order={o} />
        <section className="admin-panel admin-stack">
          <h2>История заказа</h2>
          <LogList logs={db.logs.filter(log => log.target === o.id)} />
        </section>
      </div>}
    </div>
    {dialog && <AdminDialog form={dialog} close={() => open(undefined)} />}
  </>;
}

export type OrderActions = { order: Order; open: (dialog: AdminForm) => void };

function PaymentPanel({ order: o }: { order: Order }) {
  const { run } = useStore();
  return <section className="admin-panel admin-stack">
    <h2>Оплата и чек</h2>
    <div className="admin-row"><span>{o.method === 'delivery' ? 'ЮKassa' : 'На кассе'}</span>
      <strong>{paymentLabel(o)}</strong></div>
    {o.status === 'new' && o.payment !== 'paid' && o.method === 'delivery' && Date.now() < o.created + HOUR &&
      <p className="admin-sub">Срок оплаты до {date(o.created + HOUR)}</p>}
    {o.paymentId && <details className="admin-operation"><summary>Номер операции</summary><small>{o.paymentId}</small></details>}
    {o.dispute && <p className="admin-notice alert">{o.dispute.message}</p>}
    {o.lastCheck && <p className="admin-notice warn">{o.lastCheck.message}</p>}
    {paymentCheck(o) && <button className="admin-btn" onClick={() => run((db, actor) => recheck(db, actor, o.id)).catch(() => {})}>Проверить оплату</button>}
    <div className="admin-row"><span>Чек</span><span>{receiptText[o.receipt]}</span></div>
    {o.receipt === 'pending' && <button className="admin-btn"
      onClick={() => run((db, actor) => recheck(db, actor, o.id, 'receipt')).catch(() => {})}>Проверить чек</button>}
    {o.receipt === 'error' && <button className="admin-btn" onClick={() => run((db, actor) => retryReceipt(db, actor, o.id)).catch(() => {})}>Повторить отправку чека</button>}
  </section>;
}

function NextActions({ order: o, open }: OrderActions) {
  const { run, db, user } = useStore();
  const cashier = user?.role === 'cashier';
  const pickup = o.method === 'pickup';
  const paid = o.payment === 'paid';
  function confirm(action: Parameters<typeof advance>[3], title: string, submit: string, description: string) {
    open({
      title, submit, fields: <p>{cashier && <strong>Заказ № {o.id} · {o.name}<br /></strong>}{description}</p>,
      command: () => (db, actor) => advance(db, actor, o.id, action),
    });
  }
  function ship() {
    open({
      title: 'Отправка заказа № ' + o.id, submit: 'Подтвердить отправку',
      fields: <>
        <div><strong>{o.carrier}</strong><p>{o.address}</p></div>
        <label className="admin-field">Отделение или пункт выдачи<input name="point" maxLength={300} required /></label>
        <label className="admin-field">Трек-номер<input name="track" maxLength={80} required /></label>
        <small>Подтвердите отправку после передачи всего заказа перевозчику.</small>
      </>,
      command: form => (db, actor) => advance(db, actor, o.id, 'ship', { point: field(form, 'point'), track: field(form, 'track') }),
    });
  }
  function refuse() {
    open({
      title: 'Отказ в пути или недоставка', submit: 'Зарегистрировать отказ',
      fields: <>
        <label className="admin-field">Причина<textarea name="reason" maxLength={500} required /></label>
        <small>Свяжитесь с перевозчиком. Статус заказа изменится после подтверждения результата доставки.</small>
      </>,
      command: form => (db, actor) => advance(db, actor, o.id, 'refuse', { reason: field(form, 'reason') }),
    });
  }
  if (!o.shipped && o.status !== 'cancelled' && outsideDeliveryArea(o))
    return <p className="admin-notice warn">Уточните адрес у покупателя. Доставка только по России.</p>;
  if (o.dispute) return <p className="admin-notice warn">Требуется сверка оплаты.</p>;
  if (o.status === 'new' && !paid && !pickup) return <p className="admin-notice">Сборка доступна после подтверждения оплаты.</p>;
  if (o.status === 'done' || o.status === 'cancelled') return null;
  if (cashier && (o.status !== 'ready' || stockShortage(db, o).length)) return null;
  if (pickup && o.status !== 'new' && stockShortage(db, o).length) {
    return <div className="admin-notice warn">
      <p>Сначала сверьте остаток. Если товара нет, свяжитесь с покупателем для отмены.</p>
      {o.status === 'ready' && !paid && <button className="admin-btn" onClick={() => open({
        title: 'Сверка с кассой', submit: 'Учесть прошедший расчёт',
        fields: <label className="admin-field">Номер чека уже проведённой оплаты
          <input required name="receipt" maxLength={100}/>
          <small>Новый расчёт не проводите. Если выдать заказ нельзя, после сверки отмените его с возвратом.</small>
        </label>,
        command: form => (state, actor) => advance(state, actor, o.id, 'reconcileCash', {reason: field(form, 'receipt')}),
      })}>Оплата уже прошла на кассе</button>}
    </div>;
  }
  return <div className="admin-actions">
    {o.status === 'new' && <button className="admin-btn primary" onClick={() =>
      run((db, actor) => advance(db, actor, o.id, 'pack')).catch(() => {})}>Взять в работу</button>}
    {o.status === 'packing' && (pickup ?
      <button className="admin-btn primary" onClick={() => confirm('ready', 'Заказ готов к выдаче?', 'Подтвердить готовность',
        'Покупатель получит уведомление. С этого момента начнётся срок хранения в 7 дней.')}>Готов к выдаче</button>
      : <button className="admin-btn primary" onClick={ship}>Отправить заказ</button>)}
    {o.status === 'ready' && (paid ?
      <button className="admin-btn primary" onClick={() => confirm('issue', 'Выдача заказа', 'Подтвердить выдачу',
        'Подтвердите передачу всего заказа покупателю. Для выдачи представителю требуется разрешение менеджера.')}>Выдать заказ</button>
      : <button className="admin-btn primary" onClick={() => confirm('collect', 'Расчёт в магазине', 'Подтвердить оплату',
        'Подтвердите, что на кассе получено ' + money(o.total) + '. Выдача отмечается отдельно.')}>Отметить оплату</button>)}
    {o.status === 'sent' && <>
      <button className="admin-btn primary" onClick={() => confirm('deliver', 'Вручение заказа', 'Подтвердить вручение',
        'Перевозчик подтвердил, что покупатель получил весь заказ?')}>Заказ вручён</button>
      {o.refusal ?
        <button className="admin-btn danger" onClick={() => confirm('undelivered', 'Заказ не вручён?', 'Подтвердить недоставку',
          'Перевозчик подтвердил прекращение доставки. После отмены оформите обращение на возврат и отдельно проверьте товар при получении.')}>Подтвердить недоставку</button>
        : <button className="admin-btn" onClick={refuse}>Отказ или недоставка</button>}
    </>}
  </div>;
}
