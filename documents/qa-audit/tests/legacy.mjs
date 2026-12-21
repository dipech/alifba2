// Synthetic v1 database saved before the fixes. No customer data.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { payment, advance, correct, processDue, migrateProvider } = require('../../../lib/operations.ts')
const fixture = JSON.parse(readFileSync(new URL('../evidence/legacy.json', import.meta.url)))
const base = process.env.BASE || 'http://127.0.0.1:42861/alifba2'
const start = fixture.tasks.find(t=>t.type==='pay').due - 15*60000
const realNow = Date.now
Date.now = () => start
const db = structuredClone(fixture)
const get = id=>db.orders.find(o=>o.id===id)
const manager=db.users.find(u=>u.role==='manager')
assert.equal(db.orders.length,24)
migrateProvider(db)
const migrated=structuredClone(db)
migrateProvider(db)
assert.deepEqual(db,migrated)
for(const [i,{provider,...order}] of db.orders.entries())assert.deepEqual(order,fixture.orders[i])
for(const first of ['fail','pay']){
 const copy=structuredClone(db)
 const o=copy.orders.find(o=>o.id==='1003')
 const ref=o.paymentId
 payment(copy,o.id,o.key,first,ref)
 if(first==='fail')assert.throws(()=>payment(copy,o.id,o.key,'pay',ref))
 else payment(copy,o.id,o.key,'fail',ref)
 processDue(copy,start+5000)
 assert.equal(o.paymentId,ref)
 assert.equal(o.payment,first==='fail'?'failed':'paid')
 assert.equal(copy.logs.filter(x=>x.target===o.id&&x.action==='Оплата').length,first==='fail'?0:1)
 console.log('PASS O-04',o.id,first,o.payment,ref)
}
for(const [id,action] of [['1010','ready'],['1011','collect']]){
 const o=get(id)
 db.products.find(p=>p.id===o.lines[0].id).stock=0
 const before=structuredClone(db)
 assert.throws(()=>advance(db,manager,o.id,action))
 assert.deepEqual(db,before)
 console.log('PASS A-04',id,action,'blocked')
}
const invalid='Казахстан, Алматы, Абая 5'
for(const carrier of ['СДЭК','Почта России']){
 const o=get('1001')
 o.carrier=carrier
 o.address=invalid
 const before=structuredClone(db)
 assert.throws(()=>payment(db,o.id,o.key,'open'))
 assert.deepEqual(db,before)
 correct(db,manager,o.id,{...o,address:'Казань, ул. Садовая 1'})
 console.log('PASS C-05',carrier,'legacy payment blocked, correction saved')
}
Date.now = realNow
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 page.setDefaultTimeout(7500)
 await page.clock.setFixedTime(new Date(start))
 await page.addInitScript(f=>{
   if(!localStorage.getItem('alifba-store-v1'))localStorage.setItem('alifba-store-v1',JSON.stringify(f))
 },fixture)
 await page.goto(base+'/login/')
 const read=()=>page.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']))
 await page.locator('[name=email]').waitFor()
 const actual=await read()
 assert.deepEqual(actual.orders,migrated.orders)
 assert.deepEqual(actual.tasks,migrated.tasks)
 assert.deepEqual(actual.logs,fixture.logs)
 for(const [name,value] of [['email','manager@gmail.com'],['code','123456']]){
   await page.locator('[name='+name+']').fill(value)
   await page.locator('.account-login [type=submit]').click()
 }
 await page.locator('.admin-order-row').first().waitFor()
 await page.goto(base+'/admin/#orders/1018')
 await page.getByRole('button',{name:'Проверить оплату'}).click()
 await page.getByText('Оплачен',{exact:true}).first().waitFor()
 await page.reload()
 await page.getByText('Оплачен',{exact:true}).first().waitFor()
 const current=(await read()).orders.find(o=>o.id==='1018')
 assert.equal(current.paymentId,get('1018').paymentId)
 assert.equal(current.payment,'paid')
 console.log('PASS browser migration, 24 original orders, tasks, log, 1018 reconciled',current.paymentId)
} finally { await browser.close() }
