'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, CircleUserRound, KeyRound, UserPlus } from 'lucide-react';
import { blockEmployee, changeEmail, createEmployee } from '../lib/operations';
import { pageLogPreview } from '../lib/content';
import { check, type Log, type User } from '../lib/model';
import { AdminDialog, AdminSearch, Blank, date, field, money, type AdminForm } from './admin-ui';
import { useStore } from './store';

export function AdminStaff() {
  const { db } = useStore();
  const [dialog, setDialog] = useState<AdminForm>();
  const staff = db.users.filter(u => u.role !== 'customer');
  function addEmployee() {
    setDialog({
      title: 'Новый сотрудник', submit: 'Создать сотрудника',
      fields: <>
        <label className="admin-field">Электронная почта
          <input type="email" name="email" autoComplete="off" maxLength={254} required />
        </label>
        <label className="admin-field">Роль
          <select name="role" defaultValue="manager">
            <option value="manager">Менеджер</option>
            <option value="cashier">Кассир</option>
          </select>
        </label>
        <small>Менеджер управляет заказами и витриной. Кассир обслуживает самовывоз во всех точках.</small>
      </>,
      command: form => (state, actor) => createEmployee(state, actor, field(form, 'email'),
        field(form, 'role') === 'cashier' ? 'cashier' : 'manager'),
    });
  }
  function toggle(employee: User) {
    setDialog({
      title: employee.blocked ? 'Восстановить доступ?' : 'Заблокировать сотрудника?',
      submit: employee.blocked ? 'Восстановить доступ' : 'Заблокировать',
      danger: !employee.blocked,
      fields: <>
        <strong>{employee.email}</strong>
        <p>{employee.blocked ? 'Сотрудник снова сможет войти по коду.' : 'Сеансы во всех вкладках завершатся сразу. Несохранённые изменения пропадут.'}</p>
      </>,
      command: () => (state, actor) => blockEmployee(state, actor, employee.id, !employee.blocked),
    });
  }
  return <div className="admin-stack">
    <div className="admin-title">
      <h1>Сотрудники</h1>
      <button className="admin-btn primary" onClick={addEmployee}><UserPlus size={18} />Добавить сотрудника</button>
    </div>
    <div className="admin-panel admin-list">
      {staff.map(person => <div key={person.id} className="admin-person">
        <CircleUserRound size={28} color="var(--admin-muted)" strokeWidth={1.5} />
        <div className="admin-grow"><strong>{person.email}</strong>
          <span className="admin-sub">{person.role === 'admin' ? 'Администратор' : person.role === 'cashier' ? 'Кассир' : 'Менеджер'}</span>
        </div>
        <span className={'admin-badge ' + (person.blocked ? 'red' : 'green')}>{person.blocked ? 'Заблокирован' : 'Активен'}</span>
        {person.role !== 'admin' && <button className={'admin-btn small' + (person.blocked ? '' : ' danger')} onClick={() => toggle(person)}>
          {person.blocked ? 'Разблокировать' : 'Заблокировать'}
        </button>}
      </div>)}
    </div>
    {dialog && <AdminDialog form={dialog} close={() => setDialog(undefined)} />}
  </div>;
}

export function AdminCustomers({ id }: { id?: string }) {
  const { db } = useStore();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<AdminForm>();
  const customers = db.users.filter(u => u.role === 'customer');
  const customer = customers.find(c => c.id === id);
  const list = customers.filter(c => c.email.includes(query.toLowerCase().trim()));
  function editEmail(person: User) {
    setDialog({
      title: 'Изменить почту покупателя', submit: 'Изменить почту',
      fields: <>
        <p>Текущий адрес — <strong>{person.email}</strong>.</p>
        <label className="admin-field">Новая электронная почта
          <input name="email" type="email" autoComplete="off" maxLength={254} required />
        </label>
        <div className="admin-notice warn">Все заказы сохранятся. Для доступа к ним покупателю потребуется подтвердить новый адрес кодом.</div>
        <label className="admin-check"><input type="checkbox" required />Личность покупателя проверена</label>
      </>,
      command: form => (state, actor) => {
        check(state.users.find(u => u.id === person.id)?.email === person.email, 'Адрес уже изменён. Откройте карточку заново.');
        changeEmail(state, actor, person.id, field(form, 'email'));
      },
    });
  }
  if (id) {
    const orders = db.orders.filter(o => o.userId === id);
    return <div className="admin-stack">
      <a className="admin-back" href="#customers"><ArrowLeft size={16}/>К покупателям</a>
      {!customer ? <Blank>Покупатель не найден</Blank> : <>
        <div className="admin-title"><h1>{customer.email}</h1>
          <button className="admin-btn" onClick={() => editEmail(customer)}><KeyRound size={16}/>Изменить почту</button>
        </div>
        <span>{customer.verified ? 'Почта подтверждена' : 'Почта не подтверждена'}</span>
        <h2>Заказы покупателя</h2>
        <div className="admin-panel admin-list">
          {orders.length ? orders.map(o => <a key={o.id} href={'#orders/' + o.id} className="admin-person">
            <div className="admin-grow"><strong>№ {o.id}</strong><span className="admin-sub">{date(o.created)}</span></div>
            <span>{o.name}</span><strong>{money(o.total)}</strong><ChevronRight size={17} />
          </a>) : <Blank>У покупателя пока нет заказов</Blank>}
        </div>
      </>}
      {dialog && <AdminDialog form={dialog} close={() => setDialog(undefined)} />}
    </div>;
  }
  return <div className="admin-stack">
    <div className="admin-title"><h1>Покупатели</h1>
      <AdminSearch label="Поиск по почте" query={query} setQuery={setQuery} />
    </div>
    <div className="admin-panel admin-list">
      {list.length ? list.map(c => <a className="admin-person" href={'#customers/' + c.id} key={c.id}>
        <CircleUserRound size={26} strokeWidth={1.5} />
        <div className="admin-grow"><strong>{c.email}</strong>
          <span className="admin-sub">Заказов — {db.orders.filter(o => o.userId === c.id).length}</span>
        </div>
        <span className={'admin-badge ' + (c.verified ? 'green' : '')}>{c.verified ? 'Почта подтверждена' : 'Ждёт подтверждения'}</span>
        <ChevronRight size={18} />
      </a>) : <Blank>Покупатели не найдены</Blank>}
    </div>
  </div>;
}

export function LogList({ logs, showTarget = false }: { logs: Log[]; showTarget?: boolean }) {
  if (!logs.length) return <Blank>Записей пока нет</Blank>;
  return <ol className="admin-timeline">
    {logs.map(entry => <li key={entry.id}>
      <strong>{entry.action}</strong>{showTarget && <> · {entry.target}</>}
      <span className="admin-sub">{date(entry.time)} · {entry.actor}</span>
      {(entry.before || entry.after) && <div className="admin-diff">
        {entry.before && <><span>{entry.before}</span> <ArrowRight size={14} aria-label="стало" /></>}
        <span>{entry.after || '—'}</span>
      </div>}
    </li>)}
  </ol>;
}

export function AdminJournal() {
  const { db } = useStore();
  const [query, setQuery] = useState('');
  const [actor, setActor] = useState('');
  const logs = db.logs.map(pageLogPreview).filter(log => (!actor || log.actor === actor) &&
    [log.actor, log.action, log.target, log.before, log.after].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="admin-stack">
    <div className="admin-title"><h1>Журнал действий</h1></div>
    <div className="admin-panel admin-stack">
      <div className="admin-filters">
        <AdminSearch label="Действие, номер заказа или почта" query={query} setQuery={setQuery} />
        <select value={actor} aria-label="Автор" onChange={e => setActor(e.target.value)}>
          <option value="">Все авторы</option>
          {[...new Set(db.logs.map(l => l.actor))].map(email => <option key={email}>{email}</option>)}
        </select>
      </div>
      <LogList logs={logs} showTarget />
    </div>
  </div>;
}
