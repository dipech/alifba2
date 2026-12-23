'use client';

import { useState } from 'react';
import { asMoney } from '../lib/content';
import { decide, recheck, recordTransit, requestReturn, restock, retryReceipt } from '../lib/operations';
import { shopDay, type Order, type ReturnRequest } from '../lib/model';
import type { OrderActions } from './admin-orders';
import { date, field, money } from './admin-ui';
import { useStore } from './store';

const states = {
  requested: 'На рассмотрении', rejected: 'Отклонено', processing: 'Возврат обрабатывается', refunded: 'Деньги возвращены',
};
const receipt = { none: 'Нет', pending: 'В обработке', error: 'Ошибка', issued: 'Зарегистрирован' };

function quantities(form: FormData, order: Order) {
  return Object.fromEntries(order.lines.filter(l => form.has('qty-' + l.id))
    .map(l => [l.id, Number(field(form, 'qty-' + l.id))]));
}

function RefundItems({ order, limits, remaining }: {
  order: Order; limits: Record<string, number>; remaining: number;
}) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [amount, setAmount] = useState('');
  function select(id: string, value: string) {
    const next = { ...selected, [id]: Number(value) };
    setSelected(next);
    const sum = order.lines.reduce((a, l) => a + (next[l.id] || 0) * l.price, 0);
    setAmount(sum ? String(Math.min(sum, remaining) / 100) : '');
  }
  return <>
    <h3>Количество к возврату</h3>
    {order.lines.filter(l => limits[l.id] > 0).map(l => <label key={l.id} className="admin-quantity">
      <span>{l.name}<small className="admin-sub">{money(l.price)} за шт. · Доступно {limits[l.id]}</small></span>
      <input type="number" name={'qty-' + l.id} defaultValue={0} min={0} max={limits[l.id]} required
        onChange={e => select(l.id, e.target.value)} />
    </label>)}
    <label className="admin-field">Сумма возврата, ₽
      <input type="text" inputMode="decimal" name="amount" value={amount} onChange={e => setAmount(e.target.value)} required />
      <small>Доступно {money(remaining)}. Проверьте сумму с учётом условий возврата и доставки.</small>
    </label>
  </>;
}

function TransitDates({ request }: { request: ReturnRequest }) {
  return <>
    <label className="admin-field">Дата отправки покупателем
      <input type="date" name="returnSentDate" max={shopDay()} defaultValue={request.returnSentDate} />
    </label>
    <label className="admin-field">Дата получения магазином
      <input type="date" name="returnReceivedDate" max={shopDay()} defaultValue={request.returnReceivedDate} />
    </label>
  </>;
}

function transitDates(form: FormData) {
  return { returnSentDate: field(form, 'returnSentDate'), returnReceivedDate: field(form, 'returnReceivedDate') };
}

export function Returns({ order: o, open }: OrderActions) {
  const { run } = useStore();
  const approved = o.returns.filter(r => r.state === 'processing' || r.state === 'refunded');
  const remaining = o.total - approved.reduce((a, r) => a + r.amount, 0);
  const limits = Object.fromEntries(o.lines.map(l => [l.id, l.quantity - approved.reduce((a, r) => a + (r.items[l.id] || 0), 0)]));
  const canRequest = (o.status === 'done' || (o.status === 'cancelled' && o.shipped)) && remaining > 0 &&
    Object.values(limits).some(n => n > 0) && !o.returns.some(r => r.state === 'requested');
  if (!o.returns.length && !canRequest) return null;
  function request() {
    open({
      title: 'Возврат по заказу № ' + o.id, submit: 'Зарегистрировать заявку',
      fields: <>
        <label className="admin-field">Причина<input name="reason" maxLength={200} required defaultValue={o.refusal} /></label>
        <label className="admin-field">Описание<textarea name="description" rows={4} maxLength={1500} required /></label>
      </>,
      command: form => (db, actor) => requestReturn(db, actor, o.id, field(form, 'reason'), field(form, 'description')),
    });
  }
  function review(r: ReturnRequest, approve: boolean) {
    open({
      title: approve ? 'Решение о возврате' : 'Отказ в возврате',
      submit: approve ? 'Одобрить возврат' : 'Отклонить заявку', danger: !approve,
      fields: <>
        <label className="admin-field">Дата требования
          <input type="date" name="demandDate" max={shopDay()} defaultValue={r.demandDate} required />
        </label>
        <TransitDates request={r} />
        {approve && <RefundItems order={o} remaining={remaining} limits={limits}/>}
        <label className="admin-field">Решение и основание
          <textarea name="decision" rows={3} maxLength={1000} required placeholder="Это сообщение увидит покупатель" />
        </label>
        {approve && <small>Покупатель увидит сумму возврата после сверки с {o.method === 'pickup' ? 'кассой магазина' : 'ЮKassa'}.</small>}
      </>,
      command: form => (db, actor) => decide(db, actor, o.id, r.id, {
        ...transitDates(form), approve, decision: field(form, 'decision'), demandDate: field(form, 'demandDate'),
        items: quantities(form, o), amount: approve ? asMoney(field(form, 'amount')) : 0,
      }),
    });
  }
  function receive(r: ReturnRequest) {
    open({
      title: 'Приёмка возврата', submit: 'Завершить проверку',
      fields: <>
        <p>Укажите количество пригодных к продаже единиц. Для повреждённых позиций оставьте ноль.</p>
        {o.lines.filter(l => r.items[l.id]).map(l => <label className="admin-quantity" key={l.id}>
          <span>{l.name}<small className="admin-sub">Возвращено {r.items[l.id]} шт.</small></span>
          <input name={'qty-' + l.id} type="number" required min={0} max={r.items[l.id]} defaultValue={0} />
        </label>)}
        <label className="admin-check"><input type="checkbox" required />Все позиции получены и проверены</label>
        <small>Указанное количество поступит на склад. Повторно провести приёмку нельзя.</small>
      </>,
      command: form => (db, actor) => restock(db, actor, o.id, r.id, quantities(form, o)),
    });
  }
  return <section className="admin-panel admin-stack">
    <div className="admin-row">
      <h2>Возвраты</h2>
      {canRequest && <button className="admin-btn small" onClick={request}>Создать заявку</button>}
    </div>
    {o.returns.map(r => <div key={r.id} className="admin-stack admin-return">
      <div className="admin-row">
        <span className={'admin-badge ' + (r.state === 'refunded' ? 'green' : r.state === 'rejected' ? 'red' : 'gold')}>{states[r.state]}</span>
        <small>{date(r.created)}</small>
      </div>
      <div><strong>{r.reason}</strong>{r.description && <p>{r.description}</p>}</div>
      {r.decision && <div><small>Решение по требованию от {r.demandDate.split('-').reverse().join('.')}</small><p>{r.decision}</p></div>}
      {r.returnSentDate && <small>Отправка {r.returnSentDate.split('-').reverse().join('.')}</small>}
      {r.returnReceivedDate && <small>Получение {r.returnReceivedDate.split('-').reverse().join('.')}</small>}
      {o.shipped && r.state !== 'requested' && <div><button className="admin-btn" onClick={() => open({
        title: 'Даты пересылки возврата', submit: 'Сохранить', fields: <TransitDates request={r} />,
        command: form => (db, actor) => recordTransit(db, actor, o.id, r.id, transitDates(form)),
      })}>Указать даты пересылки</button></div>}
      {r.state === 'requested' ? <div className="admin-actions">
        <button className="admin-btn primary" onClick={() => review(r, true)}>Рассмотреть возврат</button>
        <button className="admin-btn danger" onClick={() => review(r, false)}>Отклонить</button>
      </div> : r.state !== 'rejected' && <>
        <div>{o.lines.filter(l => r.items[l.id]).map(l => <p key={l.id}>{l.name} × {r.items[l.id]}</p>)}</div>
        <div>
          <strong>{money(r.amount)}</strong>
          <small className="admin-sub">Возврат № {r.id}</small>
          {r.confirmedAt && <small>Подтверждено {date(r.confirmedAt)}</small>}
        </div>
        <div className="admin-row"><span>Чек возврата</span><span>{receipt[r.receipt]}</span></div>
        {r.state === 'processing' && <button type="button" className="admin-btn"
          onClick={() => run((db, actor) => recheck(db, actor, o.id, 'refund', r.id)).catch(() => {})}>Проверить возврат</button>}
        {r.receipt === 'pending' && <button type="button" className="admin-btn"
          onClick={() => run((db, actor) => recheck(db, actor, o.id, 'refundReceipt', r.id)).catch(() => {})}>Проверить чек возврата</button>}
        {r.receipt === 'error' && <button type="button" className="admin-btn"
          onClick={() => run((db, actor) => retryReceipt(db, actor, o.id, r.id)).catch(() => {})}>Повторить отправку чека возврата</button>}
        {o.shipped && (r.restocked ? <p className="admin-notice">Проверка завершена. На склад принято {Object.values(r.restockedItems ?? r.items).reduce((a, n) => a + n, 0)} шт.</p> :
          <div><button className="admin-btn" onClick={() => receive(r)}>Приёмка на склад</button></div>)}
      </>}
    </div>)}
  </section>;
}
