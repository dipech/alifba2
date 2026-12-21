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
const queue=await p.locator('a.admin-order-row').allTextContents()
console.log('queue',queue)
for(const id of ['1020','1018'])assert.equal(queue.some(x=>x.includes(id)),mode==='loss')
for(const id of ['1020','1018']){
 await go('/admin/#orders/'+id)
 console.log(await p.locator('body').innerText())
 if(mode==='loss'){
 const operation=await p.evaluate(id=>JSON.parse(localStorage['alifba-store-v1']).orders.find(o=>o.id===id),id)
 assert.equal(id==='1020'?operation.returns[0].state:operation.receipt,id==='1020'?'processing':'pending')
 await p.screenshot({path:'documents/qa-audit/screenshots/C-0'+(id==='1020'?7:8)+'-'+id+'.png',fullPage:true})
 await p.getByRole('button',{name:id==='1020'?'Проверить возврат':'Проверить чек',exact:true}).click()
 await p.getByText(id==='1020'?'Деньги возвращены':'Зарегистрирован',{exact:true}).first().waitFor()
 if(id==='1020')await p.getByRole('button',{name:'Проверить чек возврата'}).click()
 await p.waitForTimeout(200)
 const checked=await p.evaluate(id=>JSON.parse(localStorage['alifba-store-v1']).orders.find(o=>o.id===id),id)
 assert.equal(checked.paymentId,operation.paymentId)
 if(id==='1020'){
   assert.equal(checked.returns[0].id,operation.returns[0].id)
   assert.equal(checked.returns[0].state,'refunded')
   assert.equal(checked.returns[0].receipt,'issued')
 }else assert.equal(checked.receipt,'issued')
 console.log('recovered',id,checked.paymentId,checked.returns[0]?.id)
 }
}
await c.clock.setSystemTime(start+86460000)
await go('/admin/#orders')
const d=await p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']))
 d.mail=d.mail.filter(m=>m.id.startsWith('1018-')||m.id.startsWith('1020-'))
console.log('mail',d.mail.map(m=>m.id),'remaining',d.tasks)
{
 assert.equal(d.mail.length,4)
 assert.equal(new Set(d.mail.map(m=>m.id)).size,4)
 assert.equal(d.orders.find(o=>o.id==='1020').returns.length,1)
}
await c.close()
}

// Inputs are artificial responses from the provider. No changes to order statuses.
for(const scenario of ['amount','currency','extra','unknown','declined']){
 const c=await b.newContext({locale:'ru-RU'})
 c.setDefaultTimeout(7500)
 const p=await c.newPage()
 const goto=async path=>{await p.goto(base+path);await p.waitForTimeout(250)}
 const button=name=>p.getByRole('button',{name,exact:typeof name==='string'})
 const read=()=>p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']))
 const id=scenario==='declined'?'1001':scenario==='extra'?'1017':'1018'
 const order=async()=>(await read()).orders.find(o=>o.id===id)
 await goto('/login/')
 for(const [field,v] of [['email',(scenario==='declined'?'client1':'manager')+'@gmail.com'],['code','123456']]){
   await p.locator('[name='+field+']').fill(v)
   await p.locator('.account-login button[type=submit]').click()
 }
 await p.waitForURL(scenario==='declined'?/account/:/admin/)
 if(scenario==='declined'){
   await goto('/payment/?order=1001')
   await button(/Перейти к оплате/).click()
   await button(/^Оплатить ·/).click()
   await p.getByText('Проверяем оплату').waitFor()
 }
 const original=await order()
 await p.evaluate(scenario=>{
   const db=JSON.parse(localStorage['alifba-store-v1'])
   const pay=db.tasks.find(t=>t.type==='pay'&&t.orderId===(scenario==='declined'?'1001':'1018'))
   if(scenario==='extra'){
     const extra={...pay,id:'unexpected',ref:'extra',paymentId:'extra',orderId:'1017',amount:db.orders.find(o=>o.id==='1017').total,due:Date.now()}
     db.tasks.push(extra,extra)
   }else{
     if(scenario==='amount')pay.amount+=1
     if(scenario==='currency')pay.currency='USD'
     if(['unknown','declined'].includes(scenario)){
       pay.result=scenario
       db.orders.find(o=>o.id===pay.orderId).provider.find(x=>x.ref===pay.ref).result=scenario
     }
     pay.due=Date.now()
   }
   localStorage['alifba-store-v1']=JSON.stringify(db)
 },scenario)
 if(scenario==='declined'){
   await p.reload()
   await button(/Повторить попытку/).waitFor()
   assert.equal((await order()).payment,'failed')
   assert.equal((await order()).receipt,'none')
   assert.equal((await order()).paymentId,original.paymentId)
   await button(/Повторить попытку/).click()
   await button(/^Оплатить ·/).waitFor()
   assert.notEqual((await order()).paymentId,original.paymentId)
   assert.equal((await order()).created,original.created)
 }else{
   await goto('/admin/#orders/'+id)
   await p.reload()
   await p.getByText('Оплата и чек',{exact:true}).waitFor()
   const result=await order()
   console.log(scenario,result.dispute?.message, result.id, result.status)
   assert.equal(result.payment,original.payment)
   assert.equal(result.status,original.status)
   assert.equal(result.paymentId,original.paymentId)
   assert.equal(result.receipt,original.receipt)
   assert.equal(result.returns.length,0)
   if(scenario!=='unknown'){
     assert.ok(result.dispute)
     await p.getByText(/Спорный платёж/).first().waitFor()
     assert.equal((await read()).logs.filter(x=>x.target===id&&x.action==='Нужна сверка').length,1)
     await p.screenshot({path:'documents/qa-audit/screenshots/O-08-'+scenario+'.png',fullPage:true})
   }
   await button('Проверить оплату').click()
   if(['unknown','extra'].includes(scenario)){
     await p.getByText(/Нет подтверждения по операции/).first().waitFor()
     assert.equal((await order()).payment,original.payment)
     assert.equal((await order()).status,original.status)
   }else{
     await p.getByText('Оплачен',{exact:true}).first().waitFor()
     assert.equal((await order()).dispute,undefined)
     assert.equal((await order()).paymentId,original.paymentId)
   }
 }
 console.log('PASS',scenario,id,original.paymentId,(await order()).payment,(await order()).status)
 await c.close()
}
await b.close()
