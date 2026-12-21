import { chromium } from 'playwright'
import {readdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:42861/alifba2'
const out='documents/qa-audit/'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const ctx=await browser.newContext({locale:'ru-RU',viewport:{width:1366,height:880}})
ctx.setDefaultTimeout(5000)
const errors=[]
ctx.on('page',p=>{p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})})
const [a,m,c,s]=await Promise.all([0,1,2,3].map(()=>ctx.newPage()))
const records=[]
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
 await shot(a,'A-01-staff-added.png');log('35',await main(a),await a.locator('.store-alert').innerText())
 await login(s,email)
 const nav=p=>p.locator('#admin-menu nav a').allTextContents()
 log('01',await nav(s),await nav(m));assert.deepEqual(await nav(s),await nav(m))
 for(const route of ['staff','journal']){await admin(s,route);await see(s,'Раздел недоступен');log(route,await main(s))}
 await admin(s,'products/new');await fill(s,{name:'Несохранённый товар'})
 const row=a.locator('.admin-person').filter({hasText:email})
 await click(row,'Заблокировать');await dlg(a,'Заблокировать');await see(s,'Управление магазином')
 await s.reload();await see(s,'Управление магазином');log('03',await main(s))
 const other=await ctx.newPage();await login(other,email,'block');log('03',await other.locator('.store-alert').innerText())
 await click(row,'Разблокировать');await dlg(a,'Восстановить доступ');await wait();log('04',await main(s))
 await login(s,email);log('04',await nav(s))
 const oldIds=await c.locator('.account-item').evaluateAll(nodes=>nodes.map(el=>el.href))
 await admin(m,'customers');await m.locator('a.admin-person').filter({hasText:'client1@gmail.com'}).click();await click(m,'Изменить почту')
 await fill(m,{email:'client2@gmail.com'});await click(dialog(m),'Изменить почту');log('06',await m.locator('dialog input[type=checkbox]').evaluate(i=>i.validationMessage))
 await m.locator('dialog input[type=checkbox]').check();await click(dialog(m),'Изменить почту');await see(dialog(m),'Этот адрес уже занят');log('05',await dialog(m).innerText())
 await fill(m,{email:'fixed@example.org'});await dlg(m,'Изменить почту');await see(m,'Почта не подтверждена');await wait()
 log('06',await main(m),await main(c),await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).mail.filter(e=>e.to==='fixed@example.org').map(e=>e.subject)))
 await login(c,'fixed@example.org','code');assert.equal(await c.locator('.account-item').count(),0);await code(c);await see(m,'Почта подтверждена')
 const ids=await c.locator('.account-item').evaluateAll(nodes=>nodes.map(el=>el.href))
 assert.deepEqual(ids,oldIds);assert.equal(ids.length,8);log('06',ids)
 await admin(a,'journal');log('07',(await main(a)).split('Заказ создан')[0]);assert.doesNotMatch(await main(a),/123456/)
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
 log('08',await main(c),await row(m).innerText());assert.match(await row(m).innerText(),/Резерв 1/)
 await admin(m,'products/new');await fill(m,{...fields,sku:'qa-608'});await upload(m,images[0],1);await save(m);log('09',await m.locator('.ac-commit').innerText());await see(m,/артикул уже используется/)
 await admin(m,'products');await edit(m)
 await fill(m,{name:'   '});await save(m);log('22',await m.locator('.ac-commit').innerText())
 await fill(m,{name:'Проверочная книга 2',price:'320,03',ozon:'https://ozon.ru/s/alifba'})
 await click(m,'Добавить');await m.locator('summary').first().click();await m.locator('summary').last().click()
 await fill(m,{nameEn:'Book of stars'});await m.locator('input[name^=key]').first().fill('Цвет');await m.locator('input[name^=value]').first().fill('Синий');await m.locator('input[name^=keyEn]').fill('Color')
 await save(m);log('21 ozon invalid',await m.locator('.ac-commit').innerText())
 await fill(m,{ozon:'https://ozon.ru/product/123456/'});await save(m);await row(m).waitFor()
 await go(c,'/en'+link);await see(c,'Book of stars');log('11 21',await main(c),await c.locator('.ozon-secondary').getAttribute('href'))
 await admin(s,'products');await edit(s)
 await stock(10)
 await fill(s,{body:'Новый текст'});await save(s);log('29',await s.locator('.ac-commit').innerText(),await main(c));await see(s,/Запись уже изменилась/)
 await stock(0);await click(m,'Проверить');log('13',await main(m));await row(m).locator('.ac-stock-btn').click();log('13',await dialog(m).innerText());await click(m,'Назад')
 await go(c,link);await see(c,'Нет в наличии');log('13',await main(c));assert.equal(await c.locator('.purchase button').count(),0)
 for(const path of ['/','/search/?q=Проверочная']){await go(c,path);const card=c.locator('.product-card').filter({hasText:'Проверочная'});await see(card,'Нет в наличии');log('13',path,await card.innerText())}
 await m.getByLabel('Фильтр записей').selectOption('');await stock(9)
 await row(m).locator('[title=Ниже]').click();await wait();await go(c,'/');await see(c,'Проверочная книга 2');log('14',(await c.locator('.product-card h3').allTextContents()).slice(0,2));assert.equal(await c.locator('.product-card h3').nth(1).innerText(),'Проверочная книга 2')
 await toggle(row(m),'Скрыть');log('15 hidden',await row(m).innerText());assert.equal(await c.locator('.product-card').filter({hasText:'Проверочная'}).count(),0)
 for(const path of [link,'/search/?q=Проверочная','/account/?order=1025']){await go(c,path);await wait(330);log('15',path,await main(c))}
 await toggle(row(m),'Опубликовать');await go(c,link);await see(c,'Проверочная книга 2');log('15',await main(c))
}
try{
 await Promise.all([login(a,'admin@gmail.com'),login(m,'manager@gmail.com'),login(c,'client1@gmail.com')])
 log(base,browser.version())
 await staff();await products()
 await content(); await settings(); await orderAudit(); await deficit(); await longEmail(); await edge(); await social()
 writeFileSync(out+'evidence/A-log.json',JSON.stringify({records,errors},null,2))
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
 await go(c,'/');await see(c,title);log('16',await c.locator('.event-card h3').allTextContents())
 await admin(m,'banners');await m.getByLabel('Новость для малого баннера').selectOption({label:title})
 await see(c.locator('.news-banner'),title);await c.locator('.news-banner').click();await c.locator('.reading h1').waitFor()
 const link=c.url().slice(base.length);log('17',link,await main(c))
 await admin(m,'events');await toggle(ev,'Скрыть');await see(c,'Страница не найдена')
 await go(c,link);await see(c,'Страница не найдена')
 await go(c,'/search/?q=Астрономия');await see(c,'Ничего не найдено')
 await go(c,'/');await c.locator('.event-card').first().waitFor();await wait(300)
 log('17 hidden',await c.locator('.news-banner').count(),await c.locator('.event-card h3').allTextContents())
 await toggle(ev,'Опубликовать');await see(c,title);log('17 restored',await c.locator('.news-banner').count(),await c.locator('.event-card h3').allTextContents())
 await admin(m,'banners');await m.locator('.ac-entry-main').first().click();await fill(m,{name:'Зимние книги'})
 await click(m,'Убрать фото 1');await upload(m,images[3],3);await save(m);await see(c,'Зимние книги')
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
 log('19',await main(c),await c.locator('a[href^="tel:"],a[href^="mailto:"]').evaluateAll(nodes=>nodes.map(el=>el.href)))
 await go(c,'/contacts/');await see(c,'qa@example.org');log('19',await main(c))
 for(const page of ['about','terms','privacy']){
  const ru='Русский текст '+page
  await set(page,{ru,en:''},true);await go(c,'/en/'+page+'/');await see(c,ru);log('20',page,await main(c))
 }
 await fill(m,{ru:'  '});await save(m);log('22',await m.locator('.ac-commit').innerText())
 await set('tariff',{tariff:'400'})
 await admin(m,'orders/1001');log('23',await main(m))
 await go(c,'/');await c.locator('.product-card').filter({hasText:'Проверочная'}).getByRole('button').click();await see(c,/Ещё · 1/);await go(c,'/checkout/')
 await c.locator('input[value=delivery]').check();await input(c,'address').fill('Махачкала, Садовая 10')
 for(const carrier of ['Почта России','СДЭК']){
  await input(c,'carrier').selectOption(carrier);log('23',carrier,await c.locator('.summary').innerText())
 }
 await click(c,'Оформить заказ');await c.waitForURL(/payment/);await see(c,/1026/);log('23',await main(c))
 await admin(a,'journal');await a.getByLabel('Автор').selectOption('manager@gmail.com')
 for(const term of ['Тариф доставки','Фактический остаток']){
  await a.getByRole('searchbox').fill(term);await wait();log('24',term,await main(a))
 }
}
async function orderAudit(){
 await admin(m,'orders/1025');await click(m,'Изменить данные получателя');await fill(m,{name:'Пётр Иванович Иванов',note:'Только сотрудникам'});await dlg(m,'Сохранить')
 await click(m,'Взять в работу');await see(m,'Готов к выдаче');await click(m,'Отменить заказ');await fill(m,{reason:'По просьбе покупателя'});await dlg(m,'Подтвердить отмену')
 await admin(m,'orders/1022');await click(m,'Оформить поручение');await m.locator('dialog input[name^=qty]').first().fill('1');await fill(m,{decision:'Принято',demandDate:'2026-12-20'});await shot(m,'A-03-refund-form.png');await dlg(m,'Передать кассиру');log('36',await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).orders.find(order=>order.id==='1022').returns.map(r=>[r.demandDate,r.items,r.amount])))
 for(const term of ['1025','1022']){
  await a.getByRole('searchbox').fill(term);await wait();log('28',term,await main(a));if(term==='1022')await shot(a,'A-03-refund-log.png')
 }
}
async function longEmail(){
 const email='a'.repeat(60)+'@'+'b'.repeat(50)+'.'+'c'.repeat(36)+'.example.org'
 await admin(a,'staff'); await click(a,'Добавить менеджера');await fill(a,{email});await dlg(a,'Создать менеджера');await see(a,email)
 await shot(a,'A-02-long-staff.png')
 const other=await ctx.newPage();await go(other,'/login/');await fill(other,{email})
 const trimmed=await input(other,'email').inputValue()
 log('30 staff',email,email.length,trimmed,trimmed.length)
 await click(other,'Получить код');await see(other,'Введите код из письма');await shot(other,'A-02-long-login.png');await code(other);log('30',await main(other))
 const email2='z'+email.slice(1)
 await admin(m,'customers');await m.locator('a.admin-person').filter({hasText:'fixed@example.org'}).click();await click(m,'Изменить почту')
 await fill(m,{email:email2});await m.locator('dialog input[type=checkbox]').check();await dlg(m,'Изменить почту');await see(m,'Почта не подтверждена')
 await login(c,email2);await shot(c,'A-02-long-empty.png');log('31',email2,await main(c),await main(m))
}
async function deficit(){
 await go(c,'/');await c.locator('.product-card').filter({hasText:'Проверочная'}).getByRole('button').click();await see(c,/Ещё · 1/);await go(c,'/checkout/')
 await click(c,'Оформить заказ');await c.waitForURL(/payment/);await see(c,/1027/)
 await admin(m,'products');await stock(0)
 await admin(m,'orders/1027');await click(m,'Взять в работу');await click(m,'Готов к выдаче');await dlg(m,'Подтвердить готовность')
 await click(m,'Отметить оплату');await dlg(m,'Подтвердить оплату');await click(m,'Выдать заказ');await click(dialog(m),'Подтвердить выдачу')
 await see(dialog(m),'Недостаточно товара на складе');log('32',await main(m),await dialog(m).innerText())
 await shot(m,'A-04-no-stock.png');await click(dialog(m),'Назад')
 await go(c,'/account/?order=1027');await see(c,/1027/);log('32',await main(c),await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).mail.filter(e=>e.id.startsWith('1027')).map(e=>[e.subject,e.body])))
 await shot(c,'A-04-buyer.png')
 await admin(m,'products');await stock(10)
}
async function edge(){
 for(const topic of ['general','jobs','wholesale']){
 await go(c,'/contacts/?topic='+topic);await fill(c,{name:'Иван',email:'feedback@example.org',message:'Получатель обращения'})
 await click(c,'Отправить');await wait(300)}
 log('33',await db(m,()=>JSON.parse(localStorage['alifba-store-v1']).mail.filter(e=>e.body.includes('Получатель обращения'))))
 await admin(m,'products');await edit(m)
 await fill(m,{name:'Д'.repeat(180),price:'999999999,99',stock:'999999999'});await save(m)
 await go(c,'/');await see(c,'Д'.repeat(180));await c.locator('.product-card').filter({hasText:'Д'.repeat(180)}).getByRole('button').click();await see(c,/Ещё · 1/)
 await go(c,'/cart/');await see(c,'Д'.repeat(180))
 const delta=p=>p.evaluate(()=>[document.documentElement.scrollWidth-window.innerWidth,
  [...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2&&e.getBoundingClientRect().width>0).map(e=>[e.tagName,e.className?.toString(),Math.floor(e.getBoundingClientRect().right)]).slice(0,5)])
 for(const width of [320,375,390,768,1024,1366,1920]){
  for(const p of [a,m,c])await p.setViewportSize({width,height:830})
  await wait(260)
  log('34',width,await delta(a),await delta(m),await delta(c),await c.evaluate(()=>({plusRight:document.querySelector('.quantity button:last-child').getBoundingClientRect().right, sumLeft:document.querySelector('.cart-line > strong').getBoundingClientRect().left})))
  if(width===320)for(const [p,tag] of [[a,'staff'],[m,'products'],[c,'cart']])await shot(p,'A-T34-'+tag+'.png')
 }
}
async function social(){
 await admin(m,'settings/socials')
 await fill(m,{network0:'http://vk.com/alifba',ozon:'https://example.org/shop'});await save(m)
 log('37',await m.locator('.ac-commit').innerText())
 await fill(m,{network0:'https://vk.com/alifba'});await save(m);log('37',await m.locator('.ac-commit').innerText())
 await fill(m,{ozon:'https://ozon.ru/s/alifba-qa'});await save(m)
 await go(c,'/stores/');await c.locator('.store-ozon').waitFor()
 log('37',await c.locator('a[href^="https://vk.com"],a.store-ozon').evaluateAll(nodes=>nodes.map(el=>el.href)))
 await admin(m,'products/new')
 await fill(m,{name:'Тест лимитов',sku:'QA-limit',price:'0',stock:'1',body:'Книга'})
 await upload(m,images[2],1);await save(m);log('38',await m.locator('.ac-commit').innerText())
 await fill(m,{price:'10,999'});await save(m);log('38',await m.locator('.ac-commit').innerText())
 await fill(m,{price:'10',stock:'-1'});await save(m);log('38',await input(m,'stock').evaluate(el=>el.validationMessage))
 await fill(m,{stock:'1.5'});await save(m);log('38',await input(m,'stock').evaluate(el=>el.validationMessage))
 await fill(m,{stock:'1'});await click(m,'Убрать фото 1');await save(m);log('38',await m.locator('.ac-commit').innerText())
}
