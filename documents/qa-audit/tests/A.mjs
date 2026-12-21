import { chromium } from 'playwright'
import {readdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:42861/alifba2'
const out='documents/qa-audit/'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const ctx=await browser.newContext({locale:'ru-RU',viewport:{width:1366,height:880}})
ctx.setDefaultTimeout(10000)
const errors=[]
ctx.on('page',p=>{p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})})
const [a,m,c,s]=await Promise.all([0,1,2,3].map(()=>ctx.newPage()))
const records=[]
const startedAt=new Date().toISOString()
const body=p=>p.locator('body').innerText()
const btn=(p,name)=>p.getByRole('button',{name,exact:true})
const log=(...args)=>{console.log(...args);records.push(args)}
const wait=(t=180)=>new Promise(resolve=>setTimeout(resolve,t))
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click()
const input=(p,name)=>p.locator('[name="'+name+'"]:is(input,textarea,select)')
async function fill(p,fields){for(const [k,v] of Object.entries(fields))await input(p,k).fill(v)}
const go=(p,path)=>p.goto(base+path,{waitUntil:'domcontentloaded'})
const main=async p=>(await p.locator('main').first().innerText()).replace(/\s+/g,' ')
const see=(p,text)=>p.getByText(text,{exact:typeof text==='string'}).first().waitFor()
const shot=(p,name)=>p.screenshot({path:out+'screenshots/'+name})
const db=(p,fn)=>p.evaluate(fn)
async function login(p,email,stage='login'){
 await go(p,'/login/'); await fill(p,{email}); await click(p,'Получить код')
 if(stage==='block'){await see(p,/Доступ к аккаунту закрыт/);return}
 await input(p,'code').waitFor()
 if(stage==='code')return
 await code(p)
}
async function code(p){await fill(p,{code:'123456'});await click(p,'Войти');await p.locator('h1').filter({hasText:/^(Мои заказы|Заказы)$/}).waitFor()}
const dialog=p=>p.locator('dialog')
const dlg=async(p,name)=>{await click(dialog(p),name);await dialog(p).waitFor({state:'hidden'})}
const admin=async(p,route)=>{await go(p,'/admin/#'+route);await wait(170)}
const save=async(p)=>{await click(p,'Сохранить');await wait(230)}
async function staff(){
 await admin(a,'staff'); await click(a,'Добавить менеджера')
 for(const email of ['MANAGER@gmail.com','client1@gmail.com']){
  await fill(a,{email});await click(a,'Создать менеджера');await wait(180);await see(dialog(a),'Этот адрес уже занят');log('02',email,await dialog(a).innerText())
 }
 const email='staff@example.org'
 await fill(a,{email}); await dlg(a,'Создать менеджера');await see(a,email)
 const alerts=await a.locator('.store-alert:visible, .admin-notice.alert:visible').allTextContents()
 await shot(a,'A-01-staff-added.png');log('35',await main(a),alerts)
 assert.deepEqual(alerts,[]);assert.doesNotMatch(await body(a),/Этот адрес уже занят/)
 await login(s,email)
 const nav=p=>p.locator('#admin-menu nav a').allTextContents()
 log('01',await nav(s),await nav(m));assert.deepEqual(await nav(s),await nav(m));assert.equal((await nav(m)).length,6)
 for(const route of ['staff','journal']){await admin(s,route);await see(s,'Раздел недоступен');log(route,await main(s))}
 await admin(s,'products/new');await fill(s,{name:'Несохранённый товар'})
 const row=a.locator('.admin-person').filter({hasText:email})
 await click(row,'Заблокировать');await dlg(a,'Заблокировать');await see(s,'Управление магазином')
 await s.reload();await see(s,'Управление магазином');log('03',await main(s))
 const other=await ctx.newPage();await login(other,email,'block');log('03',await body(other))
 await click(row,'Разблокировать');await dlg(a,'Восстановить доступ');await wait();log('04',await main(s))
 await login(s,email);log('04',await nav(s));assert.deepEqual(await nav(s),await nav(m))
 const oldIds=await c.locator('.account-item').evaluateAll(nodes=>nodes.map(el=>el.href))
 await admin(m,'customers');await m.locator('a.admin-person').filter({hasText:'client1@gmail.com'}).click();await click(m,'Изменить почту')
 await fill(m,{email:'client2@gmail.com'});await click(dialog(m),'Изменить почту');assert.ok(await m.locator('dialog input[type=checkbox]').evaluate(i=>i.validity.valueMissing));log('06',await m.locator('dialog input[type=checkbox]').evaluate(i=>i.validationMessage))
 await m.locator('dialog input[type=checkbox]').check();await click(dialog(m),'Изменить почту');await see(dialog(m),'Этот адрес уже занят');log('05',await dialog(m).innerText())
 await fill(m,{email:'fixed@example.org'});await dlg(m,'Изменить почту');await see(m,'Почта не подтверждена');await wait()
 log('06',await main(m),await main(c),await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).mail.filter(e=>e.to==='fixed@example.org').map(e=>e.subject)))
 assert.doesNotMatch(await body(m),/Этот адрес уже занят/)
 await login(c,'fixed@example.org','code');assert.equal(await c.locator('.account-item').count(),0);await code(c);await see(m,'Почта подтверждена')
 const ids=await c.locator('.account-item').evaluateAll(nodes=>nodes.map(el=>el.href))
 assert.deepEqual(ids,oldIds);assert.equal(ids.length,8);log('06',ids)
 await admin(a,'journal');await see(a,/Изменена почта покупателя/)
 const journal=(await main(a)).split('Заказ создан')[0]
 log('07',journal)
 for (const fragment of ['staff@example.org','client1@gmail.com','fixed@example.org','Новый менеджер','Доступ менеджера','admin@gmail.com','manager@gmail.com'])assert.ok(journal.includes(fragment))
 assert.doesNotMatch(journal,/\b123456\b/)
 await shot(a,'A-T07-journal.png')
}
const images=readdirSync('public/media').filter(x=>x.endsWith('.webp')).slice(0,11).map(x=>'public/media/'+x)
const upload=async(p,img,n)=>{await p.locator('input[type=file]').setInputFiles(img);await p.locator('.ac-pictures img').nth(n-1).waitFor();await wait()}
const row=p=>p.locator('.ac-entry').filter({hasText:'QA-608'})
const edit=async(p)=>{await row(p).locator('.ac-entry-main').click();await input(p,'name').waitFor()}
const stock=async(n)=>{await row(m).locator('.ac-stock-btn').click();await fill(m,{stock:String(n)});await dlg(m,'Сохранить');await wait();log('stock',await row(m).innerText())}
const toggle=async(r,action)=>{await click(r,action);await dlg(m,action);await wait()}
const name='Проверочная книга'
async function products(){
 await admin(m,'products/new')
 const fields={name,sku:'QA-608',price:'240,30',body:'Книга о космосе',stock:'8'}
 await fill(m,fields)
 await upload(m,images.slice(0,10),10)
 await m.locator('input[type=file]').setInputFiles(images[10]); await see(m,/Можно добавить не более 10 фото/)
 await save(m);await row(m).waitFor();await edit(m)
 assert.equal(await m.locator('.ac-pictures img').count(),10)
 const second=await m.locator('.ac-pictures img').nth(1).getAttribute('src')
 await click(m,'Фото 2 влево');await click(m,'Убрать фото 10');await save(m)
 await go(c,'/');await c.getByText(name).first().click();await c.locator('.detail-image img').waitFor()
 assert.equal(await c.locator('.detail-image img').getAttribute('src'),second)
 log('10',images,await c.locator('.product-previews button').count(),await main(c));assert.equal(await c.locator('.product-previews button').count(),9)
 const link=c.url().slice(base.length);assert.equal(await c.locator('.ozon-secondary').count(),0)
 await click(c,'Купить на сайте');await see(c,/Ещё · 1/); await c.locator('.cart-link').click()
 await see(c,name);await go(c,'/checkout/');await fill(c,{name:'Иван Петрович Сидоров',phone:'+79000000000'});await click(c,'Оформить заказ');await c.waitForURL(/payment/);await see(c,/1025/);await wait()
 assert.match(await main(c),/Проверочная книга.*240,30? ₽/);log('08',await main(c),await row(m).innerText());assert.match(await row(m).innerText(),/Резерв 1/)
 await admin(m,'products/new');await fill(m,{...fields,sku:'qa-608'});await upload(m,images[0],1);await save(m);log('09',await m.locator('.ac-commit').innerText());await see(m,/артикул уже используется/)
 await admin(m,'products');await edit(m)
 await fill(m,{name:'   '});await save(m);await see(m,/название и описание товара/);log('22',await m.locator('.ac-commit').innerText())
 await fill(m,{name:'Проверочная книга 2',price:'320,03',ozon:'https://ozon.ru/s/alifba'})
 await click(m,'Добавить');await m.locator('summary').first().click();await m.locator('summary').last().click()
 await fill(m,{nameEn:'Book of stars'});await m.locator('input[name^=key]').first().fill('Цвет');await m.locator('input[name^=value]').first().fill('Синий');await m.locator('input[name^=keyEn]').fill('Color')
 await save(m);await see(m,/ссылку на карточку товара/);log('21 ozon invalid',await m.locator('.ac-commit').innerText())
 await fill(m,{ozon:'https://ozon.ru/product/123456/'});await save(m);await row(m).waitFor()
 await go(c,'/en'+link);await see(c,'Book of stars');log('11 21',await main(c),await c.locator('.ozon-secondary').getAttribute('href'))
 assert.equal(await c.locator('.ozon-secondary').getAttribute('href'),'https://ozon.ru/product/123456/')
 assert.match(await main(c),/Книга о космосе.*Color Синий/)
 await admin(s,'products');await edit(s)
 await stock(10);await see(c,/In stock: 9/);log('12',await row(m).innerText(),await main(c))
 await fill(s,{body:'Новый текст'});await save(s);log('29',await s.locator('.ac-commit').innerText(),await main(c));await see(s,/Запись уже изменилась/)
 await stock(0);await click(m,'Проверить');log('13',await main(m));await row(m).locator('.ac-stock-btn').click();log('13',await dialog(m).innerText());await see(dialog(m),/1025/);await click(m,'Назад')
 await go(c,link);await see(c,'Нет в наличии');log('13',await main(c));assert.equal(await c.locator('.purchase button').count(),0)
 for(const path of ['/','/search/?q=Проверочная']){await go(c,path);const card=c.locator('.product-card').filter({hasText:'Проверочная'});await see(card,'Нет в наличии');log('13',path,await card.innerText())}
 await m.getByLabel('Фильтр записей').selectOption('');await stock(9)
 await row(m).locator('[title=Ниже]').click();await wait();await go(c,'/');await see(c,'Проверочная книга 2');log('14',(await c.locator('.product-card h3').allTextContents()).slice(0,2));assert.equal(await c.locator('.product-card h3').nth(1).innerText(),'Проверочная книга 2')
 await toggle(row(m),'Скрыть');log('15 hidden',await row(m).innerText());assert.equal(await c.locator('.product-card').filter({hasText:'Проверочная'}).count(),0)
 for(const path of [link,'/search/?q=Проверочная','/account/?order=1025']){await go(c,path);await see(c,path===link?'Страница не найдена':path.includes('search')?'Ничего не найдено':/Проверочная книга/);log('15',path,await main(c))}
 await toggle(row(m),'Опубликовать');await go(c,link);await see(c,'Проверочная книга 2');log('15',await main(c))
}
try{
 await Promise.all([login(a,'admin@gmail.com'),login(m,'manager@gmail.com'),login(c,'client1@gmail.com')])
 log(base,browser.version())
 await staff();await products()
 await content(); await settings(); await orderAudit(); await deficit(); await reconcile(); await longEmail(); await edge(); await social()
 assert.deepEqual(errors,[])
 writeFileSync(out+'evidence/A-log.json',JSON.stringify({startedAt,finishedAt:new Date().toISOString(),records,errors,complete:true},null,2))
 log('errors',errors)
} catch(e){for(const p of [a,m,c,s])log(p.url(),(await p.locator('body').innerText()).slice(0,350));throw e}
finally{await browser.close()}
async function content(){
 await admin(m,'events/new')
 const title='Астрономия декабря'
 await fill(m,{name:'Лекция клуба',secondary:'Наука',body:'Встреча в декабре'})
 await upload(m,images[2],1);await save(m)
 const ev=m.locator('.ac-entry').filter({hasText:title})
 await m.locator('.ac-entry-main').filter({hasText:'Лекция клуба'}).click();await fill(m,{name:title});await save(m)
 await ev.locator('[title=Ниже]').click();await wait()
 await go(c,'/');await see(c,title);log('16',await c.locator('.event-card h3').allTextContents());assert.equal(await c.locator('.event-card h3').nth(1).innerText(),title)
 await admin(m,'banners');await m.getByLabel('Новость для малого баннера').selectOption({label:title})
 await see(c.locator('.news-banner'),title);await c.locator('.news-banner').click();await c.locator('.reading h1').waitFor()
 const link=c.url().slice(base.length);log('17',link,await main(c))
 await admin(m,'events');await toggle(ev,'Скрыть');await see(c,'Страница не найдена')
 await go(c,link);await see(c,'Страница не найдена')
 await go(c,'/search/?q=Астрономия');await see(c,'Ничего не найдено')
 await go(c,'/');await c.locator('.event-card').first().waitFor();await wait(300)
 assert.equal(await c.locator('.news-banner').count(),0);assert.equal(await c.locator('.event-card').filter({hasText:title}).count(),0)
 log('17 hidden',await c.locator('.news-banner').count(),await c.locator('.event-card h3').allTextContents())
 await toggle(ev,'Опубликовать');await see(c,title);log('17 restored',await c.locator('.news-banner').count(),await c.locator('.event-card h3').allTextContents())
 await admin(m,'banners');await m.locator('.ac-entry-main').first().click();await fill(m,{name:'Зимние книги'})
 await click(m,'Убрать фото 1');await upload(m,images[3],3);await save(m);await see(c,'Зимние книги')
 await c.locator('.assortment-slide img').first().waitFor()
 await c.locator('.assortment-slide img').evaluateAll(nodes=>Promise.all(nodes.map(el=>el.decode())))
 assert.equal(await c.locator('.assortment-slide img').count(),3)
 log('18',await c.locator('.assortment-slide').innerText(),await c.locator('.assortment-slide img').evaluateAll(nodes=>nodes.map(el=>[el.src.slice(0,25),el.naturalWidth])))
}
async function settings(){
 const set=async(name,fields,translated=false)=>{
  await admin(m,'settings/'+name)
  if(translated)await m.locator('summary').first().click()
  await fill(m,fields);await save(m);await see(m,'Изменения сохранены')
 }
 await set('contact',{phone:'+7 (999) 000-00-15',email:'qa@example.org'})
 await set('stores',{phone0:'+7 (999) 000-01-97',address0:'Махачкала, Книжная 17',hours0:'10:00–15:00',addressEn0:'',hoursEn0:''},true)
 await go(c,'/en/stores/');await see(c,'Махачкала, Книжная 17')
 assert.equal(await c.locator('a[href="tel:+79990000015"]').count(),2)
 assert.equal(await c.locator('a[href="tel:+79990000197"]').count(),1)
 await see(c,'10:00–15:00')
 log('19',await main(c),await c.locator('a[href^="tel:"],a[href^="mailto:"]').evaluateAll(nodes=>nodes.map(el=>el.href)))
 await go(c,'/contacts/');await see(c,'qa@example.org');log('19',await main(c))
 for(const page of ['about','terms','privacy']){
  const ru='Русский текст '+page
  await set(page,{ru,en:''},true);await go(c,'/en/'+page+'/');await see(c,ru);log('20',page,await main(c))
 }
 await fill(m,{ru:'  '});await save(m);await see(m,/Укажите русский текст/);log('22',await m.locator('.ac-commit').innerText())
 await set('tariff',{tariff:'400'})
 await admin(m,'orders/1001');await see(m,/721/);assert.match(await main(m),/Доставка 300 ₽/);log('23',await main(m))
 await go(c,'/');await c.locator('.product-card').filter({hasText:'Проверочная'}).getByRole('button').click();await see(c,/Ещё · 1/);await go(c,'/checkout/')
 await c.locator('input[value=delivery]').check();await input(c,'address').fill('Махачкала, Садовая 10')
 for(const carrier of ['Почта России','СДЭК']){
  await input(c,'carrier').selectOption(carrier);assert.match(await c.locator('.summary').innerText(),/720,03/);log('23',carrier,await c.locator('.summary').innerText())
 }
 await click(c,'Оформить заказ');await c.waitForURL(/payment/);await see(c,/1026/);assert.match(await main(c),/СДЭК.*Доставка 400 ₽.*720,03/);log('23',await main(c))
 await admin(a,'journal');await a.getByLabel('Автор').selectOption('manager@gmail.com')
 for(const term of ['Тариф доставки','Фактический остаток']){
  await a.getByRole('searchbox').fill(term);await wait();log('24',term,await main(a))
 }
}
async function orderAudit(){
 await admin(m,'orders/1025');await click(m,'Изменить данные получателя');await fill(m,{name:'Пётр Иванович Иванов',note:'Только сотрудникам'});await dlg(m,'Сохранить')
 await click(m,'Взять в работу');await see(m,'Готов к выдаче');await click(m,'Отменить заказ');await fill(m,{reason:'По просьбе покупателя'});await dlg(m,'Подтвердить отмену')
 await admin(m,'orders/1022');await click(m,'Оформить поручение')
 await m.locator('dialog input[name^=qty]').first().fill('1')
 const originalDate=await input(m,'demandDate').inputValue()
 const day=new Date(originalDate)
 day.setUTCDate(day.getUTCDate()+1)
 const demandDate=day.toISOString().slice(0,10)
 await fill(m,{decision:'Принято',demandDate})
 await shot(m,'A-03-refund-form.png')
 await dlg(m,'Передать кассиру')
 const req=await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).orders.find(order=>order.id==='1022').returns[0])
 assert.equal(req.demandDate,demandDate)
 assert.deepEqual(req.items,{'7911':1})
 assert.equal(req.amount,35400)
 log('36',{originalDate,demandDate,id:req.id,items:req.items,amount:req.amount})
 for(const term of ['1025','1022']){
  await a.getByRole('searchbox').fill(term);await wait()
  const journal=await a.locator('.admin-timeline').innerText()
  log('28',term,journal)
  assert.ok(journal.includes('manager@gmail.com'))
  if(term==='1022'){
   await shot(a,'A-03-refund-log.png')
   for(const text of ['7911','354',req.id,originalDate,demandDate,'Принято'])assert.ok(journal.includes(text),text)
   assert.match(journal,/7911\s*×\s*1\b/u)
  }else{
   for(const text of ['Пётр Иванович Иванов','По просьбе покупателя','Только сотрудникам','Отменён'])assert.ok(journal.includes(text),text)
  }
 }
}
async function longEmail(){
 const email='a'.repeat(60)+'@'+'b'.repeat(50)+'.'+'c'.repeat(36)+'.example.org'
 const other=await ctx.newPage()
 const makeManager=async email=>{
  await click(a,'Добавить менеджера');await fill(a,{email});await dlg(a,'Создать менеджера');await see(a,email)
 }
 await admin(a,'staff')
 await makeManager(email)
 await shot(a,'A-02-long-staff.png')
 await go(other,'/login/');await fill(other,{email})
 const entered=await input(other,'email').inputValue()
 log('30 staff',email,email.length,entered,entered.length)
 assert.equal(entered,email)
 await click(other,'Получить код');await see(other,'Введите код из письма');await see(other,email)
 await shot(other,'A-02-long-login.png');await code(other)
 await see(other.locator('.admin-identity'),email)
 assert.equal(await other.locator('#admin-menu nav a').count(),6)
 log('30',await other.locator('.admin-identity').innerText(),await other.locator('#admin-menu nav a').allTextContents())
 const email2='z'+email.slice(1)
 await go(c,'/account/');await c.locator('.account-item').first().waitFor()
 const history=()=>c.locator('.account-item').evaluateAll(nodes=>nodes.map(el=>el.href).sort())
 const prior=await history()
 assert.equal(prior.length,11)
 await admin(m,'customers');await m.locator('a.admin-person').filter({hasText:'fixed@example.org'}).click();await click(m,'Изменить почту')
 await fill(m,{email:email2});await m.locator('dialog input[type=checkbox]').check();await dlg(m,'Изменить почту');await see(m,'Почта не подтверждена')
 await login(c,email2,'code');await see(c,email2)
 assert.equal((await history()).length,0)
 await code(c);await see(m,'Почта подтверждена')
 await c.locator('.account-item').first().waitFor()
 assert.deepEqual(await history(),prior)
 await shot(c,'A-02-long-history.png');log('31',email2,await history(),await main(m))
 // Проверка верхней границы E-mail в отдельной вкладке.
 const maxEmail='x'.repeat(64)+'@'+('y'.repeat(58)+'.').repeat(3)+'example.test'
 assert.equal(maxEmail.length,254)
 await makeManager(maxEmail)
 const top=await ctx.newPage()
 await login(top,maxEmail)
 await see(top.locator('.admin-identity'),maxEmail)
 log('42',await top.locator('.admin-identity').innerText())
 await top.close()
}
async function deficit(){
 await go(c,'/');await c.locator('.product-card').filter({hasText:'Проверочная'}).getByRole('button').click();await see(c,/Ещё · 1/);await go(c,'/checkout/')
 await click(c,'Оформить заказ');await c.waitForURL(/payment/);await see(c,/1027/)
 const state=()=>db(c,()=>{
  const data=JSON.parse(localStorage['alifba-store-v1'])
  const order=data.orders.find(o=>o.id==='1027')
  return {
   status:order.status,payment:order.payment,readyAt:order.readyAt??null,
   stock:data.products.find(p=>p.id==='QA-608').stock,
   mail:data.mail.filter(e=>e.id.startsWith('1027')).map(e=>e.subject)
  }
 })
 await go(c,'/account/?order=1027');await see(c,/1027/)
 await admin(m,'products');await stock(0)
 await admin(s,'orders/1027');await see(s,/Остаток меньше резерва/)
 const allowed=async name=>await btn(s,name).isVisible() && await btn(s,name).isEnabled()
 await click(s,'Взять в работу');await see(s,/Сначала сверьте остаток/)
 const reject=async (action,confirm)=>{
  if(await allowed(action)){
   await click(s,action)
   if(await btn(dialog(s),confirm).isVisible())await click(dialog(s),confirm)
   await wait(300)
  }
  if(await dialog(s).isVisible())await click(dialog(s),'Назад')
 }
 await reject('Готов к выдаче','Подтвердить готовность')
 const zero=await state()
 log('32',zero,await main(s),await main(c))
 await shot(s,'A-04-no-stock.png');await shot(c,'A-04-buyer.png')
 assert.equal(zero.status,'packing')
 assert.equal(zero.readyAt,null);assert.equal(zero.payment,'unpaid');assert.equal(zero.stock,0)
 assert.equal(zero.mail.length,1);assert.match(zero.mail[0],/Заказ оформлен/)
 assert.doesNotMatch(await main(c),/Срок хранения до|Оплачен/)
 assert.equal(await allowed('Отметить оплату'),false)
 await stock(10)
 
 // Устаревший диалог не должен обходить повторную проверку фактического остатка.
 const stale=async (action,confirm,n)=>{
  await click(s,action);await btn(dialog(s),confirm).waitFor()
  await stock(0)
  if(await btn(dialog(s),confirm).isVisible() && await btn(dialog(s),confirm).isEnabled())await click(dialog(s),confirm)
  await wait(300)
  const result=await state()
  log(n,result,await main(s))
  await shot(s,'A-04-stale-'+n+'.png')
  if(await dialog(s).isVisible())await click(dialog(s),'Назад')
  assert.equal(await allowed(action),false)
  await stock(10)
  return result
 }
 const staleReady=await stale('Готов к выдаче','Подтвердить готовность','39')
 assert.equal(staleReady.status,'packing');assert.equal(staleReady.readyAt,null);assert.equal(staleReady.payment,'unpaid')
 assert.deepEqual(staleReady.mail,zero.mail)
 await click(s,'Готов к выдаче');await dlg(s,'Подтвердить готовность')
 const valid=await state()
 assert.equal(valid.status,'ready');assert.ok(valid.readyAt);assert.equal(valid.mail.length,2)
 const stalePaid=await stale('Отметить оплату','Подтвердить оплату','40')
 assert.equal(stalePaid.status,'ready');assert.equal(stalePaid.payment,'unpaid')
 assert.equal(stalePaid.readyAt,valid.readyAt);assert.deepEqual(stalePaid.mail,valid.mail)
 await click(s,'Отметить оплату');await dlg(s,'Подтвердить оплату')
 await click(s,'Выдать заказ');await dlg(s,'Подтвердить выдачу')
 await wait(350)
 const complete=await state()
 log('41',complete,await row(m).innerText(),await main(c))
 assert.equal(complete.status,'done');assert.equal(complete.payment,'paid');assert.equal(complete.stock,9)
 assert.equal(complete.mail.filter(text=>text.includes('Заказ готов')).length,1)
 assert.equal(complete.mail.filter(text=>text.includes('Оплата подтверждена')).length,1)
 assert.match(await row(m).innerText(),/Резерв 1/);assert.match(await row(m).innerText(),/Доступно: 8/)
 await shot(c,'A-04-recovered.png')
}
async function edge(){
 for(const topic of ['general','jobs','wholesale']){
  await go(c,'/contacts/?topic='+topic);await see(c,'qa@example.org')
  await fill(c,{name:'Иван',email:'feedback@example.org',message:'Получатель обращения'})
  await click(c,'Отправить');await c.locator('.success-note').waitFor()
 }
 const messages=await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).mail.filter(e=>e.body.includes('Получатель обращения')))
 log('33',messages)
 assert.equal(messages.length,3);assert.ok(messages.every(msg=>msg.to==='info@alifba.me'))
 assert.deepEqual(messages.map(x=>x.subject).sort(),['Вакансии','Общий вопрос','Опт и скидки'].sort())
 await admin(m,'products');await edit(m)
 await fill(m,{name:'Д'.repeat(180),price:'999999999,99',stock:'999999999'});await save(m)
 await go(c,'/');await see(c,'Д'.repeat(180));await c.locator('.product-card').filter({hasText:'Д'.repeat(180)}).getByRole('button').click();await see(c,/Ещё · 1/)
 await go(c,'/cart/');await see(c,'Д'.repeat(180))
 const delta=p=>p.evaluate(()=>[document.documentElement.scrollWidth-window.innerWidth,
  [...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2&&e.getBoundingClientRect().width>0).map(e=>[e.tagName,e.className?.toString(),Math.floor(e.getBoundingClientRect().right)]).slice(0,5)])
 for(const width of [320,375,390,768,1024,1366,1920]){
  for(const p of [a,m,c])await p.setViewportSize({width,height:830})
  await wait(260)
  const dimensions=await Promise.all([a,m,c].map(delta))
  const bounds=await c.evaluate(()=>{
   const plus=document.querySelector('.quantity button:last-child').getBoundingClientRect()
   const sum=document.querySelector('.cart-line > strong').getBoundingClientRect()
   const overlapX=Math.min(plus.right,sum.right)-Math.max(plus.left,sum.left)
   const overlapY=Math.min(plus.bottom,sum.bottom)-Math.max(plus.top,sum.top)
   return {plus:plus.toJSON(),sum:sum.toJSON(),overlap:overlapX>0&&overlapY>0}
  })
  log('34',width,...dimensions,bounds)
  if(width===320)for(const [p,tag] of [[a,'staff'],[m,'products'],[c,'cart']])await shot(p,'A-T34-'+tag+'.png')
  assert.ok(dimensions.every(([overflow])=>overflow===0));assert.equal(bounds.overlap,false)
 }
}
async function social(){
 await admin(m,'settings/socials')
 await fill(m,{network0:'http://vk.com/alifba',ozon:'https://example.org/shop'});await save(m)
 assert.ok(await m.locator('.ac-commit [role=alert]').count());log('37',await m.locator('.ac-commit').innerText())
 await fill(m,{network0:'https://vk.com/alifba'});await save(m);assert.ok(await m.locator('.ac-commit [role=alert]').count());log('37',await m.locator('.ac-commit').innerText())
 await fill(m,{ozon:'https://ozon.ru/s/alifba-qa'});await save(m)
 await go(c,'/stores/');await c.locator('.store-ozon').waitFor()
 assert.equal(await c.locator('.store-ozon').getAttribute('href'),'https://ozon.ru/s/alifba-qa')
 assert.ok(await c.locator('a[href="https://vk.com/alifba"]').count())
 log('37',await c.locator('a[href^="https://vk.com"],a.store-ozon').evaluateAll(nodes=>nodes.map(el=>el.href)))
 await admin(m,'products/new')
 await fill(m,{name:'Тест лимитов',sku:'QA-limit',price:'0',stock:'1',body:'Книга'})
 await upload(m,images[2],1);await save(m);assert.ok(await m.locator('.ac-commit [role=alert]').count());log('38',await m.locator('.ac-commit').innerText())
 await fill(m,{price:'10,999'});await save(m);assert.ok(await m.locator('.ac-commit [role=alert]').count());log('38',await m.locator('.ac-commit').innerText())
 await fill(m,{price:'10',stock:'-1'});await save(m);assert.ok(await input(m,'stock').evaluate(el=>!el.validity.valid));log('38',await input(m,'stock').evaluate(el=>el.validationMessage))
 await fill(m,{stock:'1.5'});await save(m);assert.ok(await input(m,'stock').evaluate(el=>!el.validity.valid));log('38',await input(m,'stock').evaluate(el=>el.validationMessage))
 await fill(m,{stock:'1'});await click(m,'Убрать фото 1');await save(m);assert.ok(await m.locator('.ac-commit [role=alert]').count());log('38',await m.locator('.ac-commit').innerText())
}
async function reconcile(){
 // Новый путь для уже состоявшегося внешнего расчёта при дефиците в готовом самовывозе.
 await admin(s,'orders/1011')
 const sku=await db(s,()=>JSON.parse(localStorage['alifba-store-v1']).orders.find(order=>order.id==='1011').lines[0].id)
 const item=m.locator('.ac-entry').filter({hasText:sku})
 await item.locator('.ac-stock-btn').click();await fill(m,{stock:'0'});await dlg(m,'Сохранить')
 await click(s,'Оплата уже прошла на кассе')
 await fill(s,{receipt:'  '})
 await click(dialog(s),'Учесть прошедший расчёт')
 await see(dialog(s),/Укажите документ кассы/)
 assert.equal(await db(s,()=>JSON.parse(localStorage['alifba-store-v1']).orders.find(order=>order.id==='1011').payment),'unpaid')
 await fill(s,{receipt:'QA-CHECK-1011'})
 await dlg(s,'Учесть прошедший расчёт');await see(s,/QA-CHECK-1011/)
 for(const name of ['Выдать заказ','Отметить оплату','Оплата уже прошла на кассе'])assert.equal(await btn(s,name).count(),0)
 log('43',await main(s));await shot(s,'A-04-reconcile.png')
 await click(s,'Отменить заказ');await fill(s,{reason:'Расхождение запаса'});await dlg(s,'Подтвердить отмену')
 await see(s,/Поручение №/)
 const state=await db(s,()=>{
  const data=JSON.parse(localStorage['alifba-store-v1'])
  const order=data.orders.find(order=>order.id==='1011')
  return {
   status:order.status,payment:order.payment,total:order.total,refunds:order.returns.map(r=>r.amount),
   stock:data.products.find(p=>p.id===order.lines[0].id).stock,
   checks:data.logs.filter(r=>r.target==='1011'&&r.action==='Сверка с кассой').map(r=>r.after)
  }
 })
 log('43',state)
 assert.equal(state.status,'cancelled');assert.equal(state.payment,'paid');assert.equal(state.stock,0)
 assert.deepEqual(state.refunds,[state.total]);assert.deepEqual(state.checks,['QA-CHECK-1011'])
}
