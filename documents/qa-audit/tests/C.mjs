if(process.env.ALIFBA_QA_PW)process.env.PLAYWRIGHT_BROWSERS_PATH=process.env.ALIFBA_QA_PW
const {chromium,firefox,webkit}=await import("playwright")
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:42861/alifba2', log=console.log
const errors=[], logs=[]
const go=async(p,path)=>{await p.goto(base+path);await p.waitForTimeout(240)}
const db=p=>p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']))
const L=(p,s)=>p.locator(s), B=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'}),click=(p,name)=>B(p,name).click(),F=(p,n)=>L(p,'[name="'+n+'"]'),fill=(p,n,v)=>F(p,n).fill(''+v),see=(p,x)=>p.getByText(x,{exact:typeof x==='string'}).first().waitFor(), body=async(p,s='main')=>(await L(p,s).first().innerText()).replace(/\s+/g,' '),snap=(p,id)=>p.screenshot({path:'documents/qa-audit/screenshots/C-'+id+'.png',fullPage:true})
async function login(p,email='client1@gmail.com'){
 await go(p,'/login/');await fill(p,'email',email);await click(p,'Получить код');await fill(p,'code','123456');await click(p,'Войти');await p.locator('h1').filter({hasText:/^(Мои заказы|Заказы)$/}).waitFor()
}
const book='great-gatsby', id='18708'
async function add(p,slug=book,n=1){
 await go(p,'/product/'+slug+'/')
 for(let i=0;i<n;i++){await L(p,'.purchase button').first().click();await p.waitForTimeout(125)}
}
async function checkout(p,email='qa@example.org',method='Почта России',address='Казань, ул. Примерная 10'){
 await go(p,'/checkout/')
 await fill(p,'name','Иван Иванов');await fill(p,'phone','+70000000000')
 if(!await F(p,'email').getAttribute('readonly') && await F(p,'email').isEditable())await fill(p,'email',email)
 if(typeof method==='number'){await L(p,'.checkout-form select').selectOption(''+method)}
 else {await L(p,'[value=delivery]').check();await F(p,'carrier').selectOption(method);await fill(p,'address',address)}
}
const place=async(p,dbl=false)=>{const b=B(p,'Оформить заказ');if(dbl)await b.dblclick();else await b.click();await see(p,'Заказ оформлен')}
const pay=async p=>{await click(p,/Перейти к оплате/);await click(p,/^Оплатить ·/);await see(p,'Оплата прошла')}
async function edit(m,fields,slug=book){
 await go(m,'/admin/#'+('tariff' in fields?'settings/tariff':'products/'+slug))
 for(const [k,v] of Object.entries(fields))await fill(m,k,v)
 await click(m,'Сохранить');await m.waitForTimeout(270)
 if(!('tariff' in fields))await L(m,'.ac-entry').first().waitFor()
}
async function hide(m,slug=book){
 await go(m,'/admin/#products')
 await L(m,'.ac-entry').filter({has:L(m,'a[href="#products/'+slug+'"]')}).getByText('Скрыть').click()
 await click(L(m,'dialog'),'Скрыть');await m.waitForTimeout(300)
}
function watch(c){
 c.setDefaultTimeout(5800)
 c.on('page',p=>{
  p.on('pageerror',e=>errors.push([p.url(),e.message]))
  p.on('response',r=>{if(r.status()>=400) errors.push([r.status(),r.url()])})
  p.on('console',m=>{if(m.type()==='error')logs.push([p.url(),m.text().slice(0,200)])})
 })
}
let failed=0
async function test(label,fn,engine=chromium,width=1366){
 if(process.argv.length>2&&!process.argv.slice(2).includes(label))return
 const b=await engine.launch(engine===chromium?{channel:'chrome'}:{}),c=await b.newContext({locale:'ru-RU',viewport:{width,height:840},hasTouch:width<500})
 watch(c);const p=await c.newPage()
 log('▶',label,b.version())
 try{await fn(p,c,b);log('✓',label)}catch(e){failed++;log('ERROR',label,String(e.stack).slice(0,1200));for(let page of c.pages())log(page.url(),(await body(page,'body').catch(()=>'' )).slice(0,450))}
 finally{await b.close()}
}
for(const engine of [chromium,firefox,webkit])await test(engine.name(),async(p)=>{
 await login(p);await p.waitForLoadState('networkidle');await go(p,'/');await fill(p,'q','1984');await F(p,'q').press('Enter')
 await L(p,'a[href$="/product/1984/"]').first().click();await click(p,'Купить на сайте');await see(p,/Ещё · 1/)
 await L(p,'.cart-link').click();await p.getByText('К оформлению заказа').click()
 await L(p,'[value=delivery]').check();await fill(p,'address','Москва, Примерная 1');await place(p);await pay(p)
 await p.getByText('Открыть заказ').click();await click(p,'Запросить отмену');await click(p,'Отправить запрос')
 await p.waitForTimeout(350);const o=(await db(p)).orders[0];log(o.id,o.payment,o.cancelRequest,await body(p));assert(o.cancelRequest)
},engine,390)
await test('cart',async(p,c,b)=>{
 await go(p,'/cart/');await see(p,'Перейти к товарам');await p.getByText('Перейти к товарам').click();await p.waitForURL(/#products/)
 await go(p,'/checkout/');log(await body(p));await add(p,'six-of-crows')
 const q=await c.newPage();await go(q,'/cart/');await click(q,/Увеличить количество/);await see(p,/Ещё · 2/)
 assert.match(await body(q,'.summary'),/Самовывоз Бесплатно Доставка 300/)
 log(await body(q));await snap(q,'01-cart');await L(q,'.language-switch a').click();await q.waitForURL(/en\/cart/);await q.reload();await L(q,'.cart-line').waitFor();log(await body(q))
 assert.match(await body(q,'.summary'),/Free.*300/)
 const admin=await manager(c);await edit(admin,{tariff:437})
 for(const tab of [p,q]){if(tab===p)await go(tab,'/cart/');await see(tab,/437/);log('cart tariff',await body(tab,'.summary'))}
 const r=await b.newPage();await go(r,'/cart/');let d=await db(r);log('isolated',d.products.length,d.orders.length,d.cart);assert.deepEqual(d.cart,{})
 await login(p);await go(p,'/cart/');log(await body(p));await L(p,'.cart-product a').click();await p.waitForURL(/six-of-crows/);await p.goBack();await L(p,'.cart-line').waitFor();await p.goForward();await see(p,/Ещё · 2/);await p.goBack()
 await click(p,/Уменьшить количество/);await see(q,/421/);await p.waitForTimeout(200);log(await body(q));await click(p,/Удалить:/);await see(p,'Корзина пока пуста');log('other tab',await body(q))
})
await test('access',async(p,c)=>{
 await go(p,'/admin/#orders/1001');log(await body(p,'body'))
 await go(p,'/account/?order=1001');await fill(p,'email','no-at');await click(p,'Получить код');log('email valid?',await F(p,'email').evaluate(x=>x.checkValidity()),(await db(p)).mail.length)
 await fill(p,'email','qa@example.org');await click(p,'Получить код');await F(p,'code').waitFor()
 let d=await db(p);log(d.users.at(-1),d.mail.map(m=>m.subject));await fill(p,'code','123455');await click(p,'Войти');await see(p,/Неверный код/);assert.equal((await db(p)).sessions.length,0)
 await fill(p,'code','123456');await click(p,'Войти');await see(p,'Заказ недоступен');await go(p,'/account/');await see(p,'У вас пока нет заказов');await go(p,'/admin/');log(await body(p,'body'));await go(p,'/account/');await click(p,'Выйти');await see(p,'Вход и регистрация')
 await p.goBack();await p.waitForTimeout(300);log('back',await body(p,'body'),(await db(p)).sessions.length);await login(p,'qa@example.org');log((await db(p)).mail.map(m=>m.subject))
 const q=await c.newPage();await login(q,'client2@gmail.com')
 for(const path of ['/account/?order=1001','/payment/?order=1001']){await go(q,path);await see(q,'Заказ недоступен')}
})
await test('days',async(p)=>{
 const now=Date.now();await p.clock.install({time:now});await login(p)
 for(const days of [29,31]){await p.clock.setSystemTime(now+days*86400000);await p.reload();await see(p,days===29?'Мои заказы':'Вход и регистрация');log(days,(await db(p)).sessions.length)}
})
await test('restart',async()=>{
 const dir=mkdtempSync(tmpdir()+'/alifba-c-')
 for(const first of [true,false]){
 const c=await chromium.launchPersistentContext(dir,{channel:'chrome'});try{const p=await c.newPage()
 if(first){await login(p);await add(p)}
 await go(p,'/cart/');await L(p,'.cart-line').waitFor();log(first,await body(p),await body(p,'.utility-login'));assert.equal((await db(p)).cart[id],1)
 }finally{await c.close()}}
})
await test('denied',async(p)=>{
 await p.addInitScript(()=>{
   const saved=window.localStorage
   Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Denied','SecurityError')}})
   window.restore=()=>Object.defineProperty(window,'localStorage',{configurable:true,value:saved})
 })
 await go(p,'/product/1984/');await see(p,'Повторить');log(await body(p,'body'));assert.doesNotMatch(await body(p,'body'),/Загруз/);await snap(p,'02-storage')
 await p.evaluate(()=>window.restore());await click(p,'Повторить');await see(p,'Купить на сайте')
})
await test('quota',async(p)=>{
 await add(p);await checkout(p)
 await p.evaluate(()=>{let n=0;for(let i=2**22;i>=1;i/=2)try{localStorage.setItem('qa','x'.repeat(n+i));n+=i}catch{}})
 await click(p,'Оформить заказ');await L(p,'.store-alert').waitFor();log(await body(p,'.store-alert'));let d=await db(p);log(d.cart,d.orders.length,d.users.length);assert.equal(d.orders.length,24)
 assert.match(await body(p,'.store-alert'),/Заказ не создан/)
 assert.doesNotMatch(await body(p,'.store-alert'),/изображени|фото/);assert.equal(d.cart[id],1)
 await snap(p,'03-quota');await p.evaluate(()=>localStorage.removeItem('qa'));await place(p);assert.equal((await db(p)).orders.length,25)
})
async function manager(c){let m=await c.newPage();await login(m,'manager@gmail.com');return m}
const summary=d=>d.orders.slice(0,d.orders.length-24).map(({id,lines,total,tariff,locale,name,email,phone,carrier,storeName,address,payment,method})=>({id,lines:JSON.stringify(lines),total,tariff,locale,name,email,phone,carrier,storeName,address,payment,method}))
await test('limit',async(p,c)=>{
 const m=await manager(c);await edit(m,{stock:120});await add(p);await go(p,'/cart/')
 const plus=B(p,/Увеличить количество/);for(let n=2;n<=99;n++){await plus.click();await L(p,'.quantity span').getByText(''+n,{exact:true}).waitFor()}
 log(await body(p),(await db(p)).cart,await plus.isDisabled());assert(await plus.isDisabled())
 await go(p,'/product/'+book+'/');log(await body(p,'.purchase'));assert.equal(await L(p,'.purchase button').count(),0)
})
await test('mixed',async(p,c)=>{
 const m=await manager(c);await add(p,book,3);await add(p,'1984');await go(p,'/cart/');await edit(m,{stock:2});await see(p,/Осталось 2/);log(await body(p));assert.equal(await p.getByText('К оформлению заказа').count(),0)
 await L(p,'.cart-line').filter({hasText:'Осталось 2'}).locator('button').first().click();await see(p,'К оформлению заказа');log(await body(p))
 await edit(m,{stock:0});await see(p,'Нет в наличии');log(await body(p));await checkout(p,'qa@example.org',1);log(await body(p,'.summary'));await place(p);let d=await db(p);log(summary(d),d.cart);assert.deepEqual(d.cart,{[id]:2})
 await go(p,'/cart/');await hide(m);await see(p,'Корзина пока пуста');log('after hide',(await db(p)).cart,await body(p))
})
await test('quote',async(p,c)=>{
 const m=await manager(c);await edit(m,{price:700});await add(p);await checkout(p);log(await body(p,'.summary'));await place(p)
 const q=await c.newPage();await add(q);await checkout(q,'qa2@example.org','СДЭК')
 for(const field of [{price:800,name:'Гэтсби QA'},{tariff:400}]){
 await edit(m,field);await see(q,'Принять изменения');assert.equal(await B(q,'Оформить заказ').count(),0);log(await body(q,'.summary'));await click(q,'Принять изменения')}
 log('first',await body(p));await pay(p);await place(q);let d=await db(p);log(summary(d));assert.deepEqual(d.orders.slice(0,2).map(o=>o.total),[120000,100000]);assert.equal(d.orders[1].payment,'paid')
 await add(q);await add(q,'1984');await checkout(q);await hide(m);await see(q,'Принять изменения');log('hide',await body(q,'.summary'));assert.equal(await B(q,'Оформить заказ').count(),0)
})
for(const i of [1,2,3])await test('race'+i,async(p,c)=>{
 const m=await manager(c);await edit(m,{stock:1});await add(p);const q=await c.newPage()
 await Promise.all([checkout(p,'one@example.org'),checkout(q,'two@example.org')])
 await Promise.all([p,q].map(x=>click(x,'Оформить заказ').catch(e=>log(e.message.slice(0,60)))))
 await p.waitForTimeout(700);const d=await db(p);log(summary(d),d.cart);assert.equal(d.orders.length,25)
 const loser=(await db(p)).orders[0].email.startsWith('one')?q:p
 assert.match(await body(loser,'body'),/Заказ не создан.*(закончился|наличи)/)
 log('loser',loser.url(),await body(loser,'body'));if(i===1)await snap(loser,'04-race')
 await go(m,'/admin/#products/'+book);log((await body(m,'body')).slice(0,500))
})
await test('repeat',async(p,c)=>{
 const m=await manager(c);await login(p);await add(p,book,3);await add(p,'1984');await checkout(p,undefined,0);await place(p);log('pickup',summary(await db(p)))
 await add(p);await add(p,'six-of-crows')
 const again=async()=>{await go(p,'/account/?order=1025');await click(p,'Повторить заказ');await see(p,'Перейти в корзину');log(await body(p,'.account-notice'),(await db(p)).cart)}
 await again();await again();assert.equal((await db(p)).cart[id],3);await add(p);await again();assert.equal((await db(p)).cart[id],4)
 await go(p,'/cart/');for(const slug of [book,'1984']){await L(p,'.cart-line').filter({has:L(p,'a[href$="/'+slug+'/"]')}).locator('button').last().click();await p.waitForTimeout(150)}
 await hide(m,'1984');await edit(m,{stock:5,price:870});await again();let d=await db(p);assert.deepEqual(d.cart,{[id]:2,'253709':1});assert.equal(d.orders.length,25);await go(p,'/cart/');log(await body(p))
})
await test('guest',async(p,c)=>{
 await add(p);await checkout(p);await place(p,true);let d=await db(p);log('double',d.cart,d.users.at(-1),d.mail.map(m=>m.subject),summary(d));assert.equal(d.orders.length,25)
 await pay(p);await login(p,'qa@example.org');await see(p,/Заказ №1025/);log('verified',(await db(p)).users.at(-1))
 const q=await c.newPage();await add(q);await checkout(q,'CLIENT1@gmail.com','СДЭК');await place(q);await click(q,/Перейти к оплате/);await click(q,'Отменить оплату');await see(q,/Повторить попытку/)
 d=await db(p);log('guest known',d.cart,d.users.length,summary(d));assert.equal(d.users.length,6);assert.deepEqual(d.cart,{})
 await go(q,'/account/?order=1001');await see(q,'Вход и регистрация');await go(q,'/payment/?order=1001');await see(q,'Заказ недоступен')
 for(let n of [0,1]){await add(q);await checkout(q,'qa@example.org',n);log(await body(q,'.summary'));await place(q);log(await body(q),(await db(q)).cart)}
})
await test('form',async(p)=>{
 await add(p);await go(p,'/checkout/');await click(p,'Оформить заказ');log('invalid',await L(p,'input:invalid').count())
 await checkout(p,'missing@domain');await click(p,'Оформить заказ');log(await body(p,'.summary'));await fill(p,'email','qa@example.org')
 for(const [name,value,ok] of [['name',' ','Тест Тестов'],['phone','123456789','1234567890'],['phone','1234567890123456','123456789012345'],['address','123','Россия'],['address','','Казахстан, Алматы, Абая 5']]){
 await fill(p,name,value);await click(p,'Оформить заказ');log(name,value,await body(p,'.summary'),await L(p,'textarea:invalid').count());assert.equal((await db(p)).orders.length,24);await fill(p,name,ok)}
 const before=await db(p)
 for(const carrier of ['СДЭК','Почта России']){
   await F(p,'carrier').selectOption(carrier);await click(p,'Оформить заказ');await see(p,/Доставка только по России/)
   const after=await db(p);for(const key of ['orders','cart','tasks','users','mail'])assert.deepEqual(after[key],before[key])
   log(carrier,await body(p,'.summary'))
 }
 await snap(p,'05-address');await fill(p,'address','Россия, Казань, ул. Садовая 5');await place(p);log('address',await body(p))
 assert.equal((await db(p)).orders[0].tariff,before.tariff)
})
await test('lost',async(p)=>{
 await add(p);await checkout(p)
 // Trigger a real reload on the first storage event seen by an observer tab, during the post-write wait.
 const q=await p.context().newPage();await go(q,'/cart/')
 const written=q.evaluate(()=>new Promise(resolve=>window.addEventListener('storage',()=>resolve(true),{once:true})))
 await Promise.all([click(p,'Оформить заказ').catch(()=>{}),written.then(()=>p.reload())]);await p.waitForTimeout(850)
 log(p.url(),await body(p),summary(await db(p)));assert.equal((await db(p)).orders.length,25)
})
await test('stale',async(p,c)=>{
 const m=await manager(c);await login(p,'admin@gmail.com')
 for(const x of [m,p]){await go(x,'/admin/#orders/1004');await click(x,'Изменить данные получателя')}
 await fill(m,'name','Исправлено');await fill(p,'phone','+70000000007')
 await click(m,'Сохранить');await m.waitForTimeout(300);await click(p,'Сохранить');await p.waitForTimeout(250)
 log(await body(p,'dialog'));let o=(await db(p)).orders.find(x=>x.id==='1004');log(o.name,o.phone);assert.equal(o.name,'Исправлено');assert.notEqual(o.phone,'+70000000007')
})
await test('language',async(p)=>{
 await add(p);await checkout(p,'qa@example.org','СДЭК');await snap(p,'06-ru')
 await L(p,'.language-switch a').click();await p.waitForURL(/en\/checkout/);await F(p,'phone').waitFor()
 log(await body(p),await F(p,'name').inputValue(),await F(p,'phone').inputValue(),await F(p,'email').inputValue(),(await db(p)).cart);await snap(p,'06-en')
 for(const [k,v] of Object.entries({name:'Иван Иванов',phone:'+70000000000',email:'qa@example.org',carrier:'СДЭК',address:'Казань, ул. Примерная 10'}))assert.equal(await F(p,k).inputValue(),v)
 assert(await L(p,'[value=delivery]').isChecked())
 assert.equal(await p.evaluate(()=>sessionStorage.getItem('alifba-checkout-language')),null)
 await login(p,'client2@gmail.com');await go(p,'/checkout/')
 assert.notEqual(await F(p,'name').inputValue(),'Иван Иванов')
 assert.equal(await F(p,'email').inputValue(),'client2@gmail.com')
})
await test('stock',async(p,c)=>{
 const m=await manager(c);await login(p);await edit(m,{price:700,stock:10})
 const count=async()=>{const q=await c.newPage();await go(q,'/product/'+book+'/');log('fact',(await db(q)).products.find(x=>x.id===id).stock,await body(q));await q.close()}
 await add(p,book,3);await checkout(p);await place(p);await count()
 await p.getByText('Открыть заказ').click();await click(p,'Отменить заказ');await click(p,'Подтвердить отмену');await see(p,'Отменён');await count()
 await add(p);await checkout(p);await place(p);await edit(m,{price:800});await edit(m,{tariff:400})
 await p.getByText('Открыть заказ').click();await click(p,'Отменить заказ');await click(p,'Подтвердить отмену');await see(p,'Отменён');log('history',await body(p))
 await click(p,'Повторить заказ');await p.getByText('Перейти в корзину').click();await p.getByText('К оформлению заказа').click();await L(p,'[value=delivery]').check();log('repeat',await body(p,'.summary'))
 await go(p,'/cart/');for(const n of [2,3]){await click(p,/Увеличить количество/);await p.waitForTimeout(200)}
 await checkout(p);await place(p);await pay(p);await count()
 await go(m,'/admin/#orders/1027');await click(m,'Взять в работу');await click(m,'Отправить заказ');await fill(m,'point','Москва 5');await fill(m,'track','QA731');await L(m,'dialog [type=submit]').click();await m.waitForTimeout(320);await count();log(JSON.stringify(summary(await db(m))))
})
await test('clients',async(p,c)=>{
 const m=await manager(c),q=await c.newPage();await login(p);await login(q,'client2@gmail.com')
 await edit(m,{stock:1});await add(p);await Promise.all([checkout(p),checkout(q)])
 await Promise.all([p,q].map(x=>click(x,'Оформить заказ').catch(e=>log(e.message.slice(0,60)))))
 await p.waitForTimeout(700);const d=await db(p);log(summary(d),d.cart);assert.equal(d.orders.length,25)
 const loser=d.orders[0].email==='client1@gmail.com'?q:p
 assert.match(await body(loser,'body'),/Заказ не создан.*(закончился|наличи)/)
 for(const x of [p,q]){log(x.url(),await body(x,'body'));await go(x,'/account/?order=1025');log(await body(x))}
 await go(m,'/admin/#orders/1025');log(await body(m,'body'))
})
log({errors,logs,failed})
process.exitCode=failed?1:0
