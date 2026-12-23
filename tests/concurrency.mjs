import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
const base = process.env.ALIFBA_URL || 'http://127.0.0.1:4173';
try {
  for (let n = 0; n < 6; n++) {
    const ctx = await browser.newContext();
    ctx.setDefaultTimeout(5000);
    const pages = await Promise.all(
      ['manager', 'admin', 'client1', 'cashier'].map(async (name) => {
        const p = await ctx.newPage();
        await p.goto(base + '/login/');
        await p.locator('[name=email]').fill(name + '@gmail.com');
        return p;
      }),
    );
    await Promise.all(pages.map((p) => p.locator('.account-login button[type=submit]').click()));
    await Promise.all(pages.map((p) => p.locator('[name=code]').fill('123456')));
    await Promise.all(pages.map((p) => p.locator('.account-login button[type=submit]').click()));
    await Promise.all(
      pages.map((p) =>
        p
          .locator('h1')
          .filter({ hasText: /^(Мои заказы|Заказы|Самовывоз)$/ })
          .waitFor(),
      ),
    );
    await Promise.all(pages.map((p) => p.reload()));
    await Promise.all(
      pages.map((p) =>
        p
          .locator('h1')
          .filter({ hasText: /^(Мои заказы|Заказы|Самовывоз)$/ })
          .waitFor(),
      ),
    );
    await Promise.all(pages.map((p) => p.goto(base + '/product/six-of-crows/')));
    await Promise.all(pages.map((p) => p.locator('.purchase button').waitFor()));
    for (let i = 0; i < 3; i++) {
      await Promise.all(pages.map((p) => p.locator('.purchase button').click()));
      await Promise.all(pages.map((p) => p.getByText('Ещё · ' + (i + 1) * pages.length, { exact: true }).waitFor()));
    }
    const data = await pages[0].evaluate(() => JSON.parse(localStorage.getItem('alifba-store-v1')));
    assert.equal(data.sessions.length, pages.length);
    assert.equal(data.mail.length, pages.length);
    assert.equal(data.cart['253709'], 3 * pages.length);
    console.log('Concurrent sessions and cart changes ✓', n + 1);
    await ctx.close();
  }
} finally {
  await browser.close();
}
