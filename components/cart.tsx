'use client';

import { Check, ShoppingBasket } from 'lucide-react';
import Link from 'next/link';
import { useStore } from './store';
import { available, check } from '../lib/model';
import { localizeProduct } from '../lib/shop';
import { useShopText } from './account-ui';

const maxQuantity = 99;

export function useCart() {
  const { locale, text } = useShopText();
  const { db, ready, run } = useStore();
  const lines = db.products.flatMap(product => {
    const quantity = db.cart[product.id];
    if (!quantity || product.hidden) return [];
    return [{ product: localizeProduct(product, locale), quantity, stock: available(db, product.id) }];
  });
  const total = lines.reduce((sum, { product, quantity, stock }) => sum + (stock ? product.price * quantity : 0), 0);
  const shortage = lines.some(({ quantity, stock }) => stock > 0 && quantity > stock);
  const empty = !lines.some(({ stock }) => stock > 0);

  function change(id: string, delta: number) {
    run(current => {
      const quantity = current.cart[id] || 0;
      if (!quantity) return;
      if (!delta) {
        delete current.cart[id];
        return;
      }
      const updated = quantity + delta;
      if (updated < 1 || updated > maxQuantity) return;
      if (delta > 0) check(updated <= available(current, id), text('Товара недостаточно', 'Insufficient stock'));
      current.cart[id] = updated;
    }).catch(() => {});
  }

  return { ready, lines, total, shortage, empty, change };
}

export function CartLink() {
  const { t, href } = useShopText();
  const { db } = useStore();
  const count = Object.values(db.cart).reduce((sum, quantity) => sum + quantity, 0);
  return <Link href={href("/cart/")} className="cart-link">
    <span className="cart-icon"><ShoppingBasket size={24} />{count > 0 && <span>{count}</span>}</span>
    <span>{t("Корзина")}</span><span className="sr-only">, {t("товаров")}: {count}</span>
  </Link>;
}

export function AddToCart({ id, compact = false }: { id: string; compact?: boolean }) {
  const { t, href, text } = useShopText();
  const { db, ready, run } = useStore();
  const quantity = db.cart[id] || 0;
  const stock = available(db, id);
  const full = quantity >= Math.min(stock, maxQuantity);
  function add() {
    run(current => {
      const next = (current.cart[id] || 0) + 1;
      check(next <= Math.min(available(current, id), maxQuantity), text('Товара недостаточно', 'Insufficient stock'));
      current.cart[id] = next;
    }).catch(() => {});
  }
  if (!stock) return <span className="basket-unavailable">{text('Нет в наличии', 'Out of stock')}</span>;
  const style = compact ? 'button button-outline' : 'button';
  return <div className="purchase">
    {full
      ? <Link className={style} href={href('/cart/')}><Check size={16} />{text('В корзине', 'In basket')} · {quantity}</Link>
      : <button className={style} type="button" onClick={add} disabled={!ready}>
        {quantity ? <Check size={16} /> : <ShoppingBasket size={16} />}
        {quantity ? text('Ещё', 'Add more') + ' · ' + quantity : compact ? t('В корзину') : t('Купить на сайте')}
      </button>}
    <span className="sr-only" role="status">{quantity > 0 && `${t('Добавлено в корзину')}: ${quantity}`}</span>
  </div>;
}
