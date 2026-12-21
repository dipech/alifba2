import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const base=process.env.BASE||'http://127.0.0.1:42861/alifba2'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const log=(...a)=>console.log(...a.map(v=>typeof v==='object'? JSON.stringify(v):v))
const go=(p,path)=>p.goto(base+path)
const loc=(p,name)=>p.locator(':not(meta)[name="'+name+'"]')
const btn=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'})
const click=(p,name)=>btn(p,name).click()
const see=(p,t)=>p.getByText(t,{exact:typeof t==='string'}).first().waitFor()
const shot=(p,name)=>p.screenshot({path:fileURLToPath(new URL('../screenshots/O-'+name+'.png',import.meta.url)),fullPage:true})
const db=p=>p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']))
const ord=async(p,id)=>(await db(p)).orders.find(o=>o.id==id)
const field=async(p,name,val)=>loc(p,name).fill(val)
const submit=async(p)=>{await p.locator('dialog [type=submit]').click();await p.locator('dialog').waitFor({state:'hidden'})}
const confirm=async(p,name)=>{await click(p,name);await submit(p)}
const pause=n=>new Promise(r=>setTimeout(r,n))
const acct=async(c,id,prefix='')=>{await go(c,prefix+'/account/?order='+id);await c.locator('.account-detail').waitFor()}
const pay=async(c,id)=>{await go(c,'/payment/?order='+id);await c.locator('.account-payment').waitFor()}
const mgr=async(m,id)=>{await go(m,'/admin/#orders/'+id);await see(m,'Заказ № '+id)}
const txt=p=>p.locator('body').innerText()
const trace=async(p,id,tag)=>{
 const d=await db(p), o=d.orders.find(o=>o.id==id), sku=o.lines[0].id
 const reserve=d.orders.filter(x=>!x.shipped&&!['done','cancelled'].includes(x.status)).reduce((n,x)=>n+(x.lines.find(l=>l.id===sku)?.quantity||0),0)
 log(tag,id,o.status,o.payment,o.receipt,'факт',d.products.find(x=>x.id===sku).stock,'резерв',reserve,'кол-во',o.lines[0].quantity,'руб.',o.total/100,o.track,o.cancelRequest||o.cancelReason||'',o.returns.map(r=>[r.state,r.amount/100,r.receipt,r.items,r.restocked]))
 return o
}
const verifyState=async(p,id,expected,stock,reserved)=>{
 const d=await db(p),o=d.orders.find(item=>item.id==id)
 for(const [key,val] of Object.entries(expected))assert.equal(o[key],val,'№'+id+' '+key)
 const sku=o.lines[0].id
 const total=d.products.find(x=>x.id===sku).stock
 const held=d.orders.reduce((n,x)=>n+(x.shipped||['cancelled','done'].includes(x.status)?0:(x.lines.find(l=>l.id===sku)?.quantity||0)),0)
 if(stock!==undefined)assert.equal(total,stock,'Факт '+sku)
 if(reserved!==undefined)assert.equal(held,reserved,'Резерв '+sku)
}
const history=async(p,id)=>{
 const d=await db(p)
 log('Письма',id,d.mail.filter(x=>x.id.startsWith(id+'-')).map(x=>[x.subject,x.body]))
 log('Журнал',id,d.logs.filter(x=>x.target==id).reverse().map(x=>[x.actor,x.action,x.before,x.after]))
}
let ctx
async function login(who) {
 const p=await ctx.newPage()
 await go(p,'/login/'); await field(p,'email',who+'@gmail.com'); await click(p,'Получить код')
 await field(p,'code','123456');await click(p,'Войти');await see(p,/^(Мои заказы|Заказы)$/); return p
}
async function create(c,m,point=null,en=false,n=1,carrier='Почта России'){
 const pref=en?'/en':''
 await go(c,'/product/six-of-crows/')
 await click(c,'Купить на сайте')
 await see(c,/Ещё · 1/)
 if(n===2){await click(c,/Ещё · 1/);await see(c,/Ещё · 2/)}
 await go(c,pref+'/checkout/')
 await field(c,'name','Тест QA');await field(c,'phone','+70000000000')
 if(point===null){await c.locator('[value=delivery]').check();await loc(c,'carrier').selectOption(carrier);await field(c,'address','Москва, Примерная 10')}
 else await c.locator('form select').selectOption(String(point))
 await click(c,en?'Place order':'Оформить заказ');await c.locator('.account-payment').waitFor()
 const id=new URL(c.url()).searchParams.get('order')
 await go(m,'/admin/#orders');await m.locator('.admin-tabs button').first().click();await m.locator('a[href="#orders/'+id+'"]').click();await see(m,'Заказ № '+id)
 await verifyState(c,id,{status:'new',payment:'unpaid',total:n*42100+(point===null?30000:0)})
 await trace(c,id,'Создан')
 assert.deepEqual((await db(c)).cart,{})
 return id
}
async function charged(c,id){
 await click(c,/Перейти к оплате|Proceed to payment/); await click(c,/^(Оплатить|Pay) ·/)
 await see(c,/Проверяем оплату|Checking payment/);await c.reload(); await see(c,/Оплата прошла|Payment successful|Payment complete/)
 await c.getByText(/Открыть заказ|View order/).click()
 await c.locator('.order-progress').waitFor();assert.equal((await trace(c,id,'Оплачен')).payment,'paid')
}
async function ship(m,submitNow=true){
 await click(m,'Отправить заказ');await field(m,'point','Тест 5');await m.locator('dialog [type=submit]').click()
 assert.equal(await loc(m,'track').evaluate(i=>i.validity.valueMissing),true)
 await field(m,'track','QA1234');if(submitNow)await submit(m)
}
async function adjust(m,c,id,v){
 await click(m,'Изменить данные получателя')
 const keys=await m.locator('dialog [name]').evaluateAll(ls=>ls.map(i=>i.name))
 assert.deepEqual(keys.sort(),['address','name','note','phone'])
 log('Поля',keys)
 await field(m,'name','ФИО '+v);await field(m,'phone','+7000000000'+v);await field(m,'address','Москва, Адрес '+v);await field(m,'note','служебное '+v)
 await submit(m);await see(c,'Москва, Адрес '+v)
 assert.doesNotMatch(await txt(c),/служебное/)
 const d=await db(m)
 const logItems=d.logs.filter(x=>x.target==id&&x.actor==='manager@gmail.com')
 for(const field of ['ФИО','Телефон','Адрес','Комментарий'])assert(logItems.some(x=>x.action===field))
 for(const mail of d.mail.filter(x=>x.id.startsWith(id+'-corrected-')))assert(!mail.body.includes('служебное'))
}
async function approve(m,count=1,amt=null){
 await click(m,'Оформить поручение');await m.locator('dialog [type=number]').first().fill(''+count)
 await field(m,'decision','Проверено QA');if(amt)await field(m,'amount',amt)
 await submit(m)
}
async function arrive(m,n){
 await click(m,'Приёмка на склад')
 await m.locator('dialog [type=number]').first().fill(''+n)
 await m.locator('dialog [type=checkbox]').check();await submit(m)
 assert.equal(await btn(m,'Приёмка на склад').count(),0)
}
async function checkMail(p,id,event,pattern){
 const mails=(await db(p)).mail.filter(x=>x.id.startsWith(id+'-'+event+'-'))
 assert.equal(mails.length,1,'Число сообщений '+event)
 const m=mails[0]
 assert.match(m.body,pattern)
 assert.doesNotMatch(m.body,/Почта России|СДЭК|Отказ покупателя|Заказ отменён/)
 log('Проверено письмо',event,m.subject,m.body)
}
const runs={
async faults(){
 const m=await login('manager')
 // Only the preconditions of the isolated replay are injected.
 const before=await m.evaluate(()=>{
  const key='alifba-store-v1',d=JSON.parse(localStorage[key])
  const refund=d.orders.find(o=>o.id==='1024').returns[0]
  refund.receipt='error'
  for(const id of ['1020','1018']){
   const task=d.tasks.find(t=>t.orderId===id)
   d.tasks.push({...task,id:task.id+'-duplicate'})
  }
  localStorage[key]=JSON.stringify(d)
  return [refund.amount,refund.confirmedAt,refund.paymentId]
 })
 await m.reload();await click(m,/Нужна сверка/)
 await m.locator('a[href="#orders/1024"]').click()
 await trace(m,1024,'Искусственное предусловие')
 await click(m,'Повторить отправку чека возврата')
 await m.locator('.admin-return').getByText('Зарегистрирован').waitFor()
 const r=(await trace(m,1024,'После сверки чека')).returns[0]
 assert.deepEqual([r.amount,r.confirmedAt,r.paymentId],before)
 await jump(await m.evaluate(()=>Date.now()+16*60000))
 await mgr(m,1020);await m.locator('.admin-return').getByText('Зарегистрирован').waitFor()
 const d=await db(m)
 for(const [id,event] of [['1020','refund'],['1020','refundReceipt'],['1018','paid'],['1018','receipt'],['1024','refundReceipt']]){
  assert.equal(d.mail.filter(x=>x.id.startsWith(id+'-'+event+'-')).length,1)
  log('Ровно одно уведомление',id,event)
 }
 for(const id of [1018,1020,1024]){
  await trace(m,id,'После повторной обработки событий');await history(m,id)
 }
},

async cumulative(){
 const [c,m]=await Promise.all([login('client3'),login('manager')]);await mgr(m,1022);await acct(c,1022)
 const o=await trace(c,1022,'Исходный')
 await approve(m,1);await see(c,/Возврат денег в обработке/)
 await click(m,'Приёмка на склад')
 const qty=m.locator('dialog [type=number]').first();await qty.fill('2');assert(await qty.evaluate(i=>i.validity.rangeOverflow))
 await m.locator('dialog [type=checkbox]').check();await m.locator('dialog [type=submit]').click();assert(await qty.isVisible())
 await click(m,'Назад');await trace(c,1022,'Две вместо одной заблокированы');await arrive(m,1)
 await see(c,/Деньги возвращены/);await click(c,'Оформить возврат');await field(c,'reason','Ещё одна');await field(c,'description','Вторая');await click(c,'Отправить заявку')
 await approve(m,1,''+((o.total-o.lines[0].price)/100));await see(c,/Возврат денег в обработке/);await arrive(m,0)
 await pause(6400);const after=await trace(c,1022,'Два поручения')
 assert.equal(after.returns.reduce((a,r)=>a+r.amount,0),o.total)
 assert.deepEqual(after.lines,o.lines)
 assert.equal(after.status,'done')
 assert.equal(after.returns.length,2)
 assert(after.returns.every(r=>r.state==='refunded'&&r.receipt==='issued'))
 await verifyState(c,1022,{total:o.total},30,0)
 assert.equal(await btn(c,'Оформить возврат').count(),0);assert.equal(await btn(m,'Создать заявку').count(),0)
 log('После двух подтверждений',await c.locator('.account-detail').innerText());await history(m,1022)
},
async register(){
 const [c,m]=await Promise.all([ctx.newPage(),login('manager')])
 await go(c,'/product/six-of-crows/');await click(c,'Купить на сайте');await see(c,/Ещё · 1/);await go(c,'/en/checkout/')
 await field(c,'name','QA Buyer');await field(c,'email','qaone@example.org');await field(c,'phone','+70000000000')
 await click(c,'Place order');await see(c,'Order placed');await mgr(m,1025)
 await m.locator('a[href^="#customers/"]').click();await see(m,'qaone@example.org')
 const change=btn(m,/Изменить почту|Изменить email|Изменить адрес/)
 log('Кнопки почты',await m.locator('button').allTextContents());await change.click();await field(m,'email','qatwo@example.org')
 await m.locator('dialog [type=checkbox]').check();await submit(m)
 log('Авторегистрация и смена адреса',(await db(c)).mail.map(x=>[x.to,x.subject,x.body]))
},

async collision(){
 const [a,b]=await Promise.all([login('client1'),login('client1')])
 const winners=new Set()
 for(const id of [1001,1002,1003]){
  await Promise.all([pay(a,id),pay(b,id)])
  if(id!==1003) await click(a,/Перейти к оплате|Повторить попытку/)
  await Promise.all([see(a,'Отменить оплату'),see(b,'Отменить оплату')])
  const first=(await ord(a,id)).paymentId
  assert(first)
  const cancelNow=()=>click(a,'Отменить оплату')
  const payNow=()=>click(b,/^Оплатить ·/)
  const [firstAction,lastAction]=id===1002?[payNow,cancelNow]:[cancelNow,payNow]
  await Promise.all([firstAction(),pause(5).then(lastAction)])
  await pause(2250)
  const second=await trace(b,id,'Одновременная отмена и оплата')
  log('Идентификаторы до и после',first,second.paymentId)
  assert.equal(first,second.paymentId)
  assert(['failed','paid'].includes(second.payment))
  const d=await db(b)
  const expected=Number(second.payment==='paid')
  assert.equal(d.logs.filter(x=>x.target==id&&x.action==='Оплата').length,expected)
  assert.equal(d.mail.filter(x=>x.id.startsWith(id+'-paid-')).length,expected)
  assert.equal(d.tasks.filter(x=>x.orderId==id&&x.type==='pay').length,0)
  winners.add(second.payment)
  await shot(b,'04-'+second.payment)
  if(second.payment==='failed'){
   await click(a,/Повторить попытку/)
   await see(b,'Отменить оплату')
   const retried=await ord(a,id)
   assert.notEqual(first,retried.paymentId)
   assert.equal(retried.created,second.created)
   log('Только явный повтор создал новый ID',retried.paymentId)
  }
 }
 log('Исходы конкурирующих кликов',Array.from(winners))
},
async validate(){
 const [a,m]=await Promise.all([login('client1'),login('manager')]);await mgr(m,1001);await acct(a,1001)
 const initial=await ord(a,1001)
 for(const [key,value] of [['phone','нет'],['name','1'],['address','.']]){
  await click(m,'Изменить данные получателя')
  await field(m,key,value)
  await m.locator('dialog [type=submit]').click()
  await pause(300)
  assert(await m.locator('dialog').isVisible())
  const invalid=await loc(m,key).evaluate(i=>i.validationMessage)
  const error=await m.locator('dialog [role=alert]').allTextContents()
  log('Отклонено',key,value,invalid,error)
  assert(invalid||error.length)
  assert.equal((await ord(a,1001))[key],initial[key])
  if(key==='phone')await shot(m,'05-invalid')
  await click(m,'Назад')
 }
 await adjust(m,a,1001,1)
 assert.equal((await ord(a,1001)).phone,'+70000000001')
 assert.equal((await db(a)).mail.filter(x=>x.id.startsWith('1001-corrected-')).length,1)
 await mgr(m,1013);await click(m,'Отменить заказ');await field(m,'reason','Не забрал');await submit(m);await trace(m,1013,'Отмена просроченного')
 await mgr(m,1023);await click(m,'Создать заявку');await field(m,'reason','Нет');await field(m,'description','Дополнительная заявка');await submit(m)
 await click(m,'Оформить поручение');await field(m,'decision','Проверка')
 const today=await loc(m,'demandDate').getAttribute('max')
 assert(today)
 const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10)
 await m.locator('dialog [type=number]').first().fill('1')
 for(const stamp of [tomorrow,'2099-12-31']){
  await field(m,'demandDate',stamp)
  assert(await loc(m,'demandDate').evaluate(i=>i.validity.rangeOverflow))
  await m.locator('dialog [type=submit]').click()
  await pause(200)
  assert(await m.locator('dialog').isVisible())
  assert.equal((await ord(m,1023)).returns[0].state,'requested')
  log('Поручение не отправлено',today,stamp,await loc(m,'demandDate').evaluate(i=>i.validationMessage))
 }
 await shot(m,'06-future')
 await field(m,'demandDate',today);await submit(m)
 assert.equal((await ord(m,1023)).returns[0].state,'processing')
},
async english(){
 const [c,m]=await Promise.all([login('qaenglish'),login('manager')])
 const id=await create(c,m,null,true)
 await adjust(m,c,id,1);await charged(c,id);await click(m,'Взять в работу');await ship(m)
 await see(c,'QA1234');await history(c,id)
 await checkMail(c,id,'created',/Russian Post/i)
 await checkMail(c,id,'sent',/Russian Post.*QA1234/i)
 await checkMail(c,id,'corrected',/account/i)
 await checkMail(c,id,'paid',/721/)
 await click(m,'Отказ или недоставка');await field(m,'reason','Package lost');await submit(m)
 await confirm(m,'Подтвердить недоставку');await see(c,'Cancelled')
 await click(m,'Создать заявку');await field(m,'description','By phone');await submit(m)
 await click(m,'Отклонить');await field(m,'decision','Please send details');await submit(m)
 await see(c,'Return declined');await see(c,'Please send details');log('Решение в EN',await c.locator('.account-detail').innerText())
 await history(c,id)
},

async filters(){
 const m=await login('manager')
 const tabs=m.locator('.admin-tabs button')
 for(let i=0;i<await tabs.count();i++){
 const b=tabs.nth(i);await b.click()
 const count=Number(await b.locator('span').innerText())
 const ids=await m.locator('a.admin-order-row').evaluateAll(rows=>rows.map(a=>a.hash.split('/')[1]))
 assert.equal(ids.length,count);log(await b.textContent(),ids)
 }
 await tabs.first().click()
 for(const value of ['0','1','delivery']){
 await m.getByLabel('Способ получения').selectOption(value)
 const ids=await m.locator('a.admin-order-row').evaluateAll(rows=>rows.map(a=>a.hash.split('/')[1]).sort())
 assert.deepEqual(ids,(await db(m)).orders.filter(o=>(o.method==='pickup'?String(o.store):o.method)===value).map(o=>o.id).sort())
 log(value,ids)
 }
 await m.getByLabel('Номер заказа').fill('№1006');assert.equal(await m.locator('a.admin-order-row').count(),1)
 await click(m,'Сбросить фильтры');assert.equal(await m.locator('a.admin-order-row').count(),24)
 await mgr(m,1008);const before=await trace(m,1008,'Ошибка чека')
 await click(m,'Повторить отправку чека');await see(m,'Зарегистрирован')
 const after=await trace(m,1008,'Исправлен чек');assert.equal(before.paymentId,after.paymentId)
 await mgr(m,1018);await click(m,'Проверить оплату');await see(m,'Оплачен');await trace(m,1018,'Ручная сверка')
 await mgr(m,1014);await click(m,'Отменить заказ');await field(m,'reason','Передумал');await submit(m)
 await trace(m,1014,'Отказ в точке');await see(m,'Деньги возвращены');await trace(m,1014,'Возвращено кассой')
},
async time(){
 const [c,m]=await Promise.all([login('client1'),login('manager')]);const id=await create(c,m)
 await click(c,/Перейти к оплате/);await see(c,'Отменить оплату');const first=await trace(c,id,'Старт')
 await click(c,'Отменить оплату');await see(c,/Повторить попытку/);await trace(c,id,'Отказ')
 await click(c,/Повторить попытку/);await see(c,'Отменить оплату');const second=await trace(c,id,'Повтор')
 assert(first.paymentId!==second.paymentId&&second.created===first.created)
 await click(c,'Отменить оплату');await see(c,/Повторить попытку/)
 await jump(first.created+3601000)
 await see(c,'Заказ отменён');await trace(c,id,'После часа');await verifyState(c,id,{status:'cancelled',payment:'failed'},20,0)
 assert.equal(await btn(c,/Попытку|Оплатить/).count(),0)
 await pay(c,1001);await see(c,'Заказ отменён');await trace(c,1001,'Без попыток')
 const nid=await create(c,m)
 await acct(c,nid);await click(c,'Отменить заказ');await click(c,'Подтвердить отмену')
 await see(c,'Отменён');await pay(c,nid);await see(c,'Заказ отменён');await trace(c,nid,'До начала')
},
async afterHour(){
 const [c,m]=await Promise.all([login('client1'),login('manager')]);const id=await create(c,m)
 const start=(await ord(c,id)).created;await jump(start+59*60000)
 await click(c,/Перейти к оплате/);await see(c,'Отменить оплату')
 const first=await trace(c,id,'59-я минута');await c.close()
 const other=await login('client1');await acct(other,id);await other.getByText('Продолжить оплату').click()
 await see(other,'Отменить оплату');const second=await trace(other,id,'Продолжение');assert(first.paymentId===second.paymentId&&second.created===first.created)
 await jump(start+61*60000);await see(other,/Платёж уже начат/);await trace(other,id,'61-я минута');await verifyState(other,id,{status:'new',payment:'active',paymentId:first.paymentId},20,1)
 assert.equal(await btn(m,'Взять в работу').count(),0)
 await jump(start+65*60000+100);await see(other,'Заказ отменён');await trace(other,id,'65-я минута');await verifyState(other,id,{status:'cancelled',payment:'failed'},20,0)
 const next=await create(other,m);const t=(await ord(other,next)).created;await jump(t+59*60000)
 await click(other,/Перейти к оплате/);await click(other,/^Оплатить ·/);await see(other,'Проверяем оплату')
 await jump(t+65*60000);await see(other,'Оплата прошла');await trace(other,next,'Позднее подтверждение');await verifyState(other,next,{status:'new',payment:'paid'},20,1)
},
async unknown(){
 const [c,m]=await Promise.all([login('client3'),login('manager')])
 await acct(c,1018);await mgr(m,1018)
 await click(c,'Запросить отмену');await click(c,'Отправить запрос');await see(m,'Запрос на отмену')
 await trace(c,1018,'Отказ до сверки');assert.equal(await btn(m,'Взять в работу').count(),0)
 await click(m,'Проверить оплату');await see(m,'Подтвердить отмену');assert.equal(await btn(m,'Взять в работу').count(),0);await trace(c,1018,'Оплата несмотря на отказ')
 await confirm(m,'Подтвердить отмену');await see(c,'Отменён')
 const id=await create(c,m);await click(c,/Перейти к оплате/);await see(c,'Отменить оплату');await acct(c,id)
 await click(c,'Запросить отмену');await click(c,'Отправить запрос');await see(m,'Запрос на отмену')
 assert.equal(await c.getByText('Продолжить оплату').count(),0);await trace(c,id,'Незаконченная попытка')
 await see(c,'Отменён');await trace(c,id,'Нет списания');await verifyState(c,id,{status:'cancelled',payment:'failed'});assert.equal((await ord(c,id)).returns.length,0)
},
async race(){
 const [c,m,p]=await Promise.all([login('client1'),login('manager'),login('client1')])
 await Promise.all([pay(c,1001),pay(p,1001)])
 await Promise.all([click(c,/Перейти к оплате/),click(p,/Перейти к оплате/)])
 await see(c,'Отменить оплату');await see(p,'Отменить оплату')
 assert.equal((await db(c)).tasks.filter(x=>x.orderId==='1001').length,1)
 await Promise.all([click(c,/^Оплатить ·/),click(p,/^Оплатить ·/)])
 await see(c,'Оплата прошла');await see(p,'Оплата прошла')
 assert.equal((await db(c)).logs.filter(x=>x.target==='1001'&&x.action==='Оплата').length,1);await trace(c,1001,'Две оплаты одновременно')
 for(const id of [1005,1008]){
 await mgr(m,id);await acct(c,id);await ship(m,false);await click(c,'Запросить отмену')
 const send=()=>m.locator('dialog [type=submit]').click()
 const stop=()=>btn(c,'Отправить запрос').click()
 const [first,second]=id===1005?[send,stop]:[stop,send]
 await Promise.all([first(),pause(6).then(second)])
 await pause(450);const o=await trace(c,id,'Гонка');assert(o.shipped!==!!o.cancelRequest)
 const records=(await db(c)).logs.filter(r=>r.target==id)
 assert.equal(records.filter(r=>r.action==='Запрос отмены').length,Number(!o.shipped))
 assert.equal(records.filter(r=>r.action==='Отправление').length,Number(o.shipped))
 assert.equal(records.filter(r=>r.action.startsWith('Передача ·')).length,o.shipped?o.lines.length:0)
 await history(c,id)
 }
},
async shortage(){
 const [c,m]=await Promise.all([login('client1'),login('manager')]);const id=await create(c,m)
 await charged(c,id);await click(m,'Взять в работу');await see(m,'Отправить заказ')
 await go(m,'/admin/#products');await m.locator('.ac-stock-btn').first().click();await field(m,'stock','0');await submit(m)
 await mgr(m,id);await see(m,/Остаток меньше резерва|Недостаточно товара/)
 if(await btn(m,'Отправить заказ').isEnabled({timeout:500}).catch(()=>false)){
  await ship(m,false)
  await m.locator('dialog [type=submit]').click();await see(m,/Недостаточно товара на складе|Остаток меньше резерва/);await click(m,'Назад')
 }
 assert.equal((await ord(c,id)).shipped,false)
 await trace(c,id,'Блок передачи');await click(m,'Отменить заказ');await field(m,'reason','Нет товара');await submit(m)
 await see(c,/Деньги возвращены/);const cancelled=await trace(c,id,'Полный возврат при нехватке')
 assert.equal(cancelled.returns[0].amount,cancelled.total)
 await verifyState(c,id,{status:'cancelled',shipped:false},0,1)
},
async date(){
 const [c,m]=await Promise.all([login('client1'),login('manager')]);await jump(Date.parse('2026-12-22T00:15:00+03:00'))
 await acct(c,1007);await mgr(m,1007);await click(c,'Оформить возврат');await field(c,'reason','Брак');await field(c,'description','Брак');await click(c,'Отправить заявку')
 await click(m,'Оформить поручение')
 log('Дата',await m.evaluate(()=>new Date().toString()),await loc(m,'demandDate').inputValue())
 assert.equal(await loc(m,'demandDate').inputValue(),'2026-12-22')
 assert.equal(await loc(m,'demandDate').getAttribute('max'),'2026-12-22')
 await shot(m,'02-date')
 const dates={demandDate:'2026-12-20',returnSentDate:'2026-12-21',returnReceivedDate:'2026-12-22'}
 for(const [name,val] of Object.entries(dates))await field(m,name,val)
 await field(m,'decision','Проверка');await m.locator('dialog [type=number]').first().fill('1');await submit(m)
 await m.reload();await m.locator('.admin-return').waitFor()
 const actual=(await ord(m,1007)).returns[0]
 const card=await m.locator('.admin-return').innerText()
 for(const [name,val] of Object.entries(dates)){
  assert.equal(actual[name],val)
  assert(card.includes(val.split('-').reverse().join('.')))
 }
 log('После решения',card);await shot(m,'03-dates')
},

async delivery(){
 const [c,m]=await Promise.all([login('qadelivery'),login('manager')]);await see(c,'У вас пока нет заказов')
 log('Код/регистрация',(await db(c)).mail.map(x=>x.subject))
 await c.setViewportSize({width:390,height:844})
 const id=await create(c,m,null,false,2)
 assert.equal(await btn(m,'Взять в работу').count(),0)
 await adjust(m,c,id,1);await charged(c,id);await adjust(m,c,id,2)
 await click(m,'Взять в работу');await c.locator('[aria-current=step]').filter({hasText:'В сборке'}).waitFor()
 await ship(m);await see(c,'QA1234');await trace(c,id,'Отправка');await verifyState(c,id,{status:'sent',track:'QA1234',point:'Тест 5'},18,1)
 await confirm(m,'Заказ вручён');await see(c,'Оформить возврат');await trace(c,id,'Вручение');await verifyState(c,id,{status:'done'},18,1)
 await click(c,'Оформить возврат');log('Заявка',await c.locator('form.account-notice').innerText())
 await field(c,'reason','Брак');await field(c,'description','Повреждено');await click(c,'Отправить заявку')
 await approve(m);await see(c,/Возврат денег в обработке/);await trace(c,id,'Поручение')
 await click(m,'Создать заявку');await field(m,'reason','Вторая');await field(m,'description','Вторая');await submit(m)
 await click(m,'Оформить поручение');const cnt=m.locator('dialog [type=number]').first()
 assert.equal(await cnt.getAttribute('max'),'1');await cnt.fill('2');assert(await cnt.evaluate(i=>i.validity.rangeOverflow))
 await cnt.fill('1');await field(m,'amount','722');await field(m,'decision','Вторая')
 await m.locator('dialog [type=submit]').click();await see(m,/Проверьте сумму/);log('Лимит',await m.locator('dialog').innerText())
 await click(m,'Назад');await click(m,'Отклонить');await field(m,'decision','Ошибка');await submit(m)
 await see(c,/Деньги возвращены/);await see(c,'Ошибка');await trace(c,id,'После выплаты');await verifyState(c,id,{status:'done',total:114200},18,1)
 await arrive(m,1);await m.reload();await see(m,/Проверка завершена/);await trace(c,id,'После приёмки');await verifyState(c,id,{status:'done',total:114200},19,1)
 await acct(c,id,'/en');log('EN',await c.locator('.account-detail').innerText())
 await history(c,id)
},
async refusal(){
 const [c,m]=await Promise.all([login('qarefusal'),login('manager')])
 const id=await create(c,m,null,true,1,'СДЭК');await charged(c,id)
 await click(m,'Взять в работу');await ship(m);await see(c,/call us/)
 await click(m,'Отказ или недоставка');await field(m,'reason','Отказ по телефону');await submit(m)
 await see(c,/Refusal in transit registered/);await trace(c,id,'Отказ в пути')
 await confirm(m,'Подтвердить недоставку');await see(c,'Cancelled')
 await trace(c,id,'Недоставка');await verifyState(c,id,{status:'cancelled',shipped:true},19,1)
 await click(m,'Создать заявку');await field(m,'description','Возврат после недоставки');await submit(m)
 await click(m,'Отклонить');await field(m,'decision','Нужны документы');await submit(m)
 await see(c,'Return declined');log('Кабинет при отказе',await c.locator('.account-detail').innerText())
 await see(c,'Нужны документы');await see(m,'Нужны документы')
 await checkMail(c,id,'created',/CDEK/i)
 await checkMail(c,id,'sent',/CDEK.*QA1234/i)
 await shot(c,'01-buyer');await shot(m,'01-manager')
 await click(m,'Создать заявку');await field(m,'description','Уточнили');await submit(m)
 await approve(m,1,'721');await see(c,/Refund completed/);await trace(c,id,'Возмещение после отказа');await verifyState(c,id,{status:'cancelled'},19,1);await see(c,'Проверено QA');await checkMail(c,id,'refund',/721/)
 await history(c,id)
},
async pickup(){
 const [c,m]=await Promise.all([login('qapickup'),login('manager')])
 for(const point of [0,1]){
 const id=await create(c,m,point,!!point);await acct(c,id)
 await click(m,'Взять в работу');await confirm(m,'Готов к выдаче');await see(c,/Срок хранения до/)
 const ready=await trace(c,id,'Готов');assert.equal(await btn(m,'Выдать заказ').count(),0)
 await jump(ready.readyAt+3601000);await trace(c,id,'Через час');await verifyState(c,id,{status:'ready',payment:'unpaid'},20-point,1)
 await jump(ready.readyAt+7*86400000+1000);await see(c,/Срок хранения истёк/);await trace(c,id,'Просрочка');await verifyState(c,id,{status:'ready',payment:'unpaid'},20-point,1)
 await go(m,'/admin/#orders');await click(m,/Срок хранения истёк/);await m.locator('a[href="#orders/'+id+'"]').click()
 if(point===0){
 await confirm(m,'Отметить оплату');await trace(c,id,'Оплата у кассы');await verifyState(c,id,{status:'ready',payment:'paid',receipt:'issued'},20,1);await confirm(m,'Выдать заказ');await see(c,'Оформить возврат')
 await trace(c,id,'Выдан');await verifyState(c,id,{status:'done',payment:'paid',receipt:'issued'},19,0)
 await click(c,'Оформить возврат');await field(c,'reason','Ошибка');await field(c,'description','Брак');await click(c,'Отправить заявку')
 await approve(m);await see(c,/Деньги возвращены/);await pause(2100);await trace(c,id,'Возврат в точке');await arrive(m,0);await trace(c,id,'Непригоден');await verifyState(c,id,{status:'done'},19,0)
 } else {
 await click(c,'Отменить заказ');await click(c,'Подтвердить отмену');await see(c,'Отменён');await trace(c,id,'Отменён клиентом');await verifyState(c,id,{status:'cancelled'},19,0)
 await checkMail(c,id,'cancelled',/cancel|customer/i)
 await checkMail(c,id,'ready',/Collect by/)
 await checkMail(c,id,'created',/Pay on collection/)
 }
 await history(c,id)
 }
},
async cancel(){
 const [c,m]=await Promise.all([login('qacancel'),login('manager')])
 for(const packed of [false,true]){
 const id=await create(c,m);await charged(c,id)
 if(packed){await click(m,'Взять в работу');await c.locator('[aria-current=step]').filter({hasText:'В сборке'}).waitFor()}
 await click(c,'Запросить отмену');await btn(c,'Отправить запрос').dblclick()
 await see(m,'Запрос на отмену');assert.equal(await btn(m,'Отправить заказ').count(),0);assert.equal(await btn(m,'Взять в работу').count(),0)
 await confirm(m,'Подтвердить отмену');await see(c,/Возврат денег в обработке/);const o=await trace(c,id,'До выплаты')
 assert.equal(o.returns.length,1);assert.equal(o.returns[0].amount,o.total);assert.equal(o.paymentId,o.returns[0].paymentId)
 await see(c,/Деньги возвращены/);await pause(2200);const closed=await trace(c,id,'Подтверждён')
 assert.equal(closed.returns[0].state,'refunded')
 assert.equal(closed.returns[0].receipt,'issued')
 await verifyState(c,id,{status:'cancelled',receipt:'issued'},20,1)
 await history(c,id)
 }
},
}
async function jump(time){
 const pages=ctx.pages()
 await ctx.clock.setSystemTime(new Date(time))
 await Promise.all(pages.map(p=>p.reload()));await pause(350)
}
for(const [name,fn] of Object.entries(runs)){
 if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
 log('===',name)
 ctx=await browser.newContext({locale:'ru-RU',timezoneId:'Europe/Moscow',viewport:{width:1366,height:880}})
 ctx.setDefaultTimeout(7500)
 await ctx.clock.install({time:new Date('2026-12-21T12:00:00+03:00')})
 const errors=[]
 ctx.on('page',p=>p.on('pageerror',e=>{errors.push(e.message);log('JS',e.message)}))
 try{await fn();assert.deepEqual(errors,[]);log('END',name)}catch(e){log('ОШИБКА',String(e.stack));for(const p of ctx.pages())log(p.url(),(await txt(p)).slice(0,800));process.exitCode=1}
 await ctx.close()
}
await browser.close()
