// Изолированный сбой транспорта. Меняются только входящие задания, не статусы и не результаты.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const base=process.env.BASE||'http://127.0.0.1:42861/alifba2'
for(const mode of ['duplicate','loss','loss']){
const c=await b.newContext({locale:'ru-RU'}), start=Date.now()
await c.clock.install({time:start})
const p=await c.newPage()
const go=async path=>{await p.goto(base+path);await p.reload();await p.waitForTimeout(300)}
await go('/login/')
for(const [field,v] of [['email','manager@gmail.com'],['code','123456']]){
 await p.locator('[name='+field+']').fill(v)
 await p.locator('.account-login button[type=submit]').click()
}
await p.locator('a.admin-order-row').first().waitFor()
console.log(mode)
async function transport(types){
 console.log(await p.evaluate(({types,mode})=>{
 const d=JSON.parse(localStorage['alifba-store-v1'])
 const selected=d.tasks.filter(t=>types.includes(t.type))
 if(mode==='duplicate')d.tasks.push(...selected)
 else d.tasks=d.tasks.filter(t=>!types.includes(t.type))
 localStorage['alifba-store-v1']=JSON.stringify(d)
 return selected.map(t=>[t.orderId,t.type])
 },{types,mode}))
}
await transport(mode==='duplicate'?['pay','refund']:['refund'])
await c.clock.setSystemTime(start+16*60000)
await go('/admin/#orders/1018')
await transport(['receipt','refundReceipt'])
await c.clock.setSystemTime(start+86400000)
await go('/admin/#orders')
await p.getByRole('button',{name:/Нужна сверка/}).click()
console.log('queue',await p.locator('a.admin-order-row').allTextContents())
for(const id of ['1020','1018']){
 await go('/admin/#orders/'+id)
 console.log(await p.locator('body').innerText())
 if(mode==='loss')await p.screenshot({path:'documents/qa-audit/screenshots/C-0'+(id==='1020'?7:8)+'-'+id+'.png',fullPage:true})
}
const d=await p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']))
 d.mail=d.mail.filter(m=>m.id.startsWith('1018-')||m.id.startsWith('1020-'))
console.log('mail',d.mail.map(m=>m.id),'remaining',d.tasks)
if(mode==='duplicate'){
 assert.equal(d.mail.length,4)
 assert.equal(new Set(d.mail.map(m=>m.id)).size,4)
 assert.equal(d.orders.find(o=>o.id==='1020').returns.length,1)
}
await c.close()
}
await b.close()
