'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight, Boxes, GalleryHorizontal, History, LogOut, Menu, Newspaper,
  Settings2, ShieldCheck, ShoppingBag, Store, UsersRound, X,
} from 'lucide-react';
import { media } from '../lib/shop';
import { useStore } from './store';
import { AdminContent } from './admin-content';
import { AdminCustomers, AdminStaff, AdminJournal } from './admin-users';
import { AdminOrders } from './admin-orders';

const sections = [
  { id: 'orders', name: 'Заказы', Icon: ShoppingBag, group: 'Продажи' },
  { id: 'customers', name: 'Покупатели', Icon: UsersRound },
  { id: 'products', name: 'Товары и остатки', Icon: Boxes, group: 'Витрина' },
  { id: 'events', name: 'Новости', Icon: Newspaper },
  { id: 'banners', name: 'Баннеры', Icon: GalleryHorizontal },
  { id: 'settings', name: 'Страницы и настройки', Icon: Settings2 },
  { id: 'staff', name: 'Сотрудники', Icon: ShieldCheck, group: 'Управление' },
  { id: 'journal', name: 'Журнал действий', Icon: History },
];

function ownerOnly(id: string) {
  return id === 'staff' || id === 'journal';
}

export function Admin() {
  const { ready, user, logout } = useStore();
  const router = useRouter();
  const [route, setRoute] = useState('');
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    function navigate() {
      setRoute(window.location.hash.slice(1) || 'orders');
      setOpen(false);
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape' && menuButton.current?.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        menuButton.current?.focus();
      }
    }
    const desktop = window.matchMedia('(min-width: 1011px)');
    const collapse = () => setOpen(false);
    desktop.addEventListener('change', collapse);
    navigate();
    window.addEventListener('hashchange', navigate);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('keydown', close);
      desktop.removeEventListener('change', collapse);
    };
  }, []);

  const [section, id] = route.split('/');
  const title = sections.find(item => item.id === section)?.name;
  const owner = user?.role === 'admin';
  const cashier = user?.role === 'cashier';
  const roleName = owner ? 'Администратор' : cashier ? 'Кассир' : 'Менеджер';
  const allowed = owner || (user?.role === 'manager' && !ownerOnly(section)) || (cashier && section === 'orders');
  useEffect(() => {
    const subject = section === 'orders' && id ? 'Заказ № ' + id : title;
    document.title = allowed && subject
      ? subject + ' · ' + roleName + ' · Alifba'
      : 'Управление магазином · Alifba';
  }, [allowed, roleName, section, id, title]);
  if (!ready || !route) return <p className="admin-gate" role="status">Загружаем магазин…</p>;
  if (!user || user.role === 'customer') return <main className="admin-app admin-gate">
    <Image src={media('logo.png')} width={138} height={32} alt="Alifba.ru" />
    <h1>Управление магазином</h1>
    <p>{!user ? 'Войдите под почтой сотрудника с действующим доступом.' : 'У этого аккаунта нет доступа к управлению магазином.'}</p>
    {user
      ? <button className="admin-btn primary" onClick={() => logout().then(() => router.push('/login/')).catch(() => {})}>Сменить аккаунт</button>
      : <Link className="admin-btn primary" href="/login/">Войти</Link>}
    <Link href="/">Перейти на витрину</Link>
  </main>;

  if (cashier) return <div className="admin-app cashier-shell">
    <header className="cashier-header">
      <a href="#orders" aria-label="К заказам на самовывоз"><Image src={media('logo.png')} width={120} height={28} alt="Alifba.ru" /></a>
      <div className="admin-identity">
        <div><strong>Кассир</strong><span>{user.email}</span></div>
        <button type="button" className="admin-icon" aria-label="Выйти" title="Выйти"
          onClick={() => logout().then(() => router.push('/login/')).catch(() => {})}><LogOut size={18}/></button>
      </div>
    </header>
    <main className="admin-main" tabIndex={-1} ref={main}>
      {allowed ? <AdminOrders id={id} /> : <div className="admin-panel">
        <h1>Раздел недоступен</h1><a href="#orders" className="admin-btn">К заказам</a>
      </div>}
    </main>
  </div>;

  return <div className="admin-app admin-shell">
    <button className="skip-link" onClick={() => main.current?.focus()}>К основному содержанию</button>
    <div className="admin-mobile">
      <button className="admin-icon" aria-label="Меню" aria-controls="admin-menu" aria-expanded={open}
        ref={menuButton} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <Image src={media('logo.png')} width={110} height={26} alt="Alifba.ru" />
      <Link href="/" className="admin-icon" aria-label="На витрину"><Store size={21}/></Link>
    </div>
    {open && <button className="admin-shade" aria-label="Закрыть меню" onClick={() => setOpen(false)} />}
    <aside id="admin-menu" className={'admin-side' + (open ? ' open' : '')}>
      <a href="#orders" className="admin-brand" aria-label="Alifba — заказы"><Image src={media('logo.png')} width={120} height={28} alt="Alifba.ru" priority /></a>
      <nav aria-label="Управление магазином">
        {sections.filter(item => owner || !ownerOnly(item.id)).map(({ id: key, name, Icon, group }) =>
          <div key={key}>
            {group && <div className="admin-cap">{group}</div>}
            <a href={'#' + key} aria-current={section === key ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon size={18} strokeWidth={1.8} />{name}
            </a>
          </div>)}
      </nav>
      <div className="admin-side-bottom">
        <Link href="/" className="admin-shop"><Store size={18}/> На витрину <ArrowUpRight size={16}/></Link>
        <div className="admin-identity">
          <div><strong>{roleName}</strong><span>{user.email}</span></div>
          <button type="button" className="admin-icon" aria-label="Выйти" title="Выйти"
            onClick={() => logout().then(() => router.push('/login/')).catch(() => {})}><LogOut size={18}/></button>
        </div>
      </div>
    </aside>
    <main className="admin-main" tabIndex={-1} ref={main} inert={open}>
      {!title || !allowed ? <div className="admin-panel">
        <h1>Раздел недоступен</h1><a href="#orders" className="admin-btn">К заказам</a>
      </div> : section === 'orders' ? <AdminOrders id={id} />
        : section === 'customers' ? <AdminCustomers id={id} />
        : section === 'staff' ? <AdminStaff />
        : section === 'journal' ? <AdminJournal />
        : (section === 'products' || section === 'events' || section === 'banners' || section === 'settings') &&
          <AdminContent key={section} section={section} id={id} />}
    </main>
  </div>;
}
