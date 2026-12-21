if (process.env.ALIFBA_QA_PW) process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.ALIFBA_QA_PW
const { webkit } = await import('playwright')
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:42861/alifba2'
const browser = await webkit.launch()
try {
  for (let i=0; i<10; i++) {
    const p = await browser.newPage()
    p.setDefaultTimeout(10000)
    const errors=[]
    p.on('pageerror', e => errors.push(e.message))
    const started=Date.now()
    const en=i%2===1
    await p.goto(base + (en ? '/en' : '') + '/login/')
    for (const [name,value] of [['email','manager@gmail.com'], ['code','123456']]) {
      await p.locator('[name='+name+']').fill(value)
      await p.locator('.account-login button[type=submit]').click()
    }
    await p.locator('.admin-order-row').first().waitFor()
    assert.equal(p.url(),base+'/admin/')
    assert.deepEqual(errors,[])
    console.log('PASS', i+1, en?'EN':'RU', Date.now()-started, 'ms')
    await p.close()
  }
} finally { await browser.close() }
