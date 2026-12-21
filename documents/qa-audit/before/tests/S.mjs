import { chromium } from 'playwright'
import {writeFileSync,readFileSync,mkdtempSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {tmpdir} from "node:os"
import {join} from "node:path"
const base=process.env.BASE||'http://127.0.0.1:42861/alifba2', dir=fileURLToPath(new URL('../',import.meta.url)),screens=dir+'screenshots/',ev=dir+'evidence/',tmp=mkdtempSync(join(tmpdir(),'alifba-S-'))
console.log(tmp)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const ctx=await browser.newContext({locale:'ru-RU',hasTouch:true,viewport:{width:1366,height:850}})
ctx.setDefaultTimeout(5000)
const errors=[]
ctx.on('page',p=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})})
const sleep=ms=>new Promise(r=>setTimeout(r,ms)), go=async(p,path,sel='h1')=>{
 await p.goto(base+path,{waitUntil:'load'})
 if(sel)await p.locator(sel).first().waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await sleep(120)
},login=async(p,who)=>{
 await go(p,'/login/')
 await p.locator('[name=email]').fill(who+'@gmail.com')
 await p.getByText('Получить код',{exact:true}).click()
 await p.locator('[name=code]').fill('123456')
 await p.getByText('Войти',{exact:true}).click()
 await p.locator(who.startsWith('client')?'.account-item':'a.admin-order-row').first().waitFor()
}
const shot=async(p,name,full=false)=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:screens+name+'.png',fullPage:full})}
const info=async(p)=>p.evaluate(()=>{
 let delta=document.documentElement.scrollWidth-innerWidth
 const all=Array.from(document.querySelectorAll('body *')).filter(x=>x.offsetWidth>0&&!x.closest('.sr-only,.skip-link,.carousel,.admin-side'))
 const spill=all.filter(x=>x.getBoundingClientRect().right>innerWidth+2||x.scrollWidth>x.clientWidth+3&&x.clientWidth>10&&!x.matches('input,textarea,select')).map(x=>[x.tagName,x.className,x.scrollWidth-x.clientWidth]).slice(-5)
 const small=all.filter(x=>x.matches('a,button')&&Math.min(x.offsetHeight,x.offsetWidth)<24).map(x=>[x.innerText.slice(0,20),x.offsetWidth,x.offsetHeight]).slice(0,10)
 const demo=document.body.innerText.match(/демонстрац|вымышленные|деньги не спишутся|эмуляц|тестов(?:ая|ые)|\bdemo\b|simulated|won’t be charged|\b123456\b/ig)
 return {delta,spill,small,demo,lang:document.documentElement.lang,title:document.title,h1:document.querySelector('h1')?.innerText}
})
async function grid(){
 const p=await ctx.newPage(),a=await ctx.newPage(),u=await ctx.newPage()
 await login(a,'admin');await login(u,'client1')
 const rows=[],shots=[]
 const sample=async(p,k)=>{
  for(const width of [320,375,390,768,1024,1366,1920]){
   await p.setViewportSize({width,height:width<500?812:900})
   await sleep(75)
   const result=await info(p),file=tmp+'/'+k+'-'+width+'.jpg'
   await p.screenshot({path:file,type:'jpeg',quality:74})
   rows.push({k,width,...result})
   if(result.delta||result.demo)console.log('issue',k,width,result.delta,result.demo)
  }
  shots.push(k)
  writeFileSync(ev+'S-layout.json',JSON.stringify(rows,null,1))
 }
 for(const prefix of ['','/en']){
  for(const path of ['/','/search/?q=e','/product/six-of-crows/','/events/chitatelskiy-klub/','/contacts/','/stores/','/about/','/delivery/','/terms/','/privacy/','/login/','/cart/']){
   await go(p,prefix+path)
   await sample(p,(prefix?'en':'ru')+(path.split('/')[1]||'home')+(path==='/cart/'?'empty':''))
  }
 }
 await go(p,'/product/six-of-crows/');await p.locator('.purchase button').click();await p.locator('.cart-icon span').waitFor()
 for(const prefix of ['','/en']){
  for(const path of ['/cart/','/checkout/','/account/','/account/?order=1001','/payment/?order=1001']){
   const tab=path==='/cart/'||path==='/checkout/'?p:u
   await go(tab,prefix+path)
   if(path==='/checkout/')await p.locator('[value=delivery]').check()
   await sample(tab,(prefix?'en':'ru')+path.split('/')[1]+(path.includes('account/?')?'detail':''))
  }
 }
 for(const path of ['orders','orders/1013','orders/1022','customers','products','products/new','events','events/new','banners','banners/new','settings','settings/tariff','staff','journal']){
  await go(a,'/admin/#'+path)
  await sample(a,'admin'+path.replace('/','-'))
 }
 const layout=await ctx.newPage()
 for(let n=0;n<shots.length;n+=6){
  const names=shots.slice(n,n+6)
  await layout.setViewportSize({width:1550,height:6*337})
  await layout.setContent('<style>*{margin:0}section{display:flex;height:337px;gap:3px}img{width:218px;height:304px;object-fit:contain;object-position:top center}figure{background:#eee}</style>'+names.map(k=>'<section>'+[320,375,390,768,1024,1366,1920].map(w=>'<figure>'+k+' '+w+'<br><img src="data:image/jpeg;base64,'+readFileSync(tmp+'/'+k+'-'+w+'.jpg').toString('base64')+'"></figure>').join('')+'</section>').join(''))
  await layout.screenshot({path:screens+'S-grid-'+n+'.jpg',quality:86})
 }
}
const mode=process.argv[2]||'grid'
try{
 if(mode==='grid')await grid()
 if(mode==='store')await store()
 if(mode==='edge')await edge()
 if(mode==='verify')await verify()
}finally{console.log('errors',errors);await browser.close()}
async function store(){
 const p=await ctx.newPage(),l=s=>p.locator(s),click=s=>l(s).first().click(),v=async s=>l(s).first().innerText()
 const log=(test,result)=>{const entry={test,url:p.url().slice(base.length),result};console.log(test,JSON.stringify(result).slice(0,200));writeFileSync(ev+'S-store.jsonl',JSON.stringify(entry)+'\n',{flag:'a'})}
 writeFileSync(ev+'S-store.jsonl','')
 const search=async q=>{await l('[name=q]').fill(q);await l('[name=q]').press('Enter');await p.waitForURL(u=>u.searchParams.get('q')===q);await sleep(250)}
 const links=async s=>l(s).evaluateAll(els=>els.map(e=>[e.innerText,e.getAttribute('href')]))
 const switchLang=async()=>{await click('.language-switch a');await sleep(450)}
 const db=async()=>p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']).mail)
 await go(p,'/')
 await click('.assortment-copy h1')
 await sleep(3500)
 log('home',[await v('header'),await v('.hero'),await v('footer'),await l('.product-link').count(),await l('.product-card button').count(),await l('[name=q]').getAttribute('placeholder'),await links('header a')])
 const pos=async()=>{await sleep(550);return l('#products .carousel').evaluate(x=>x.scrollLeft)}
 const scroll=[await pos()]
 for(const side of ['last','first']){await click('#products .carousel-controls button:'+side+'-child');scroll.push(await pos())}
 await l('#products .carousel').focus()
 for(const key of ['ArrowRight','ArrowLeft']){await p.keyboard.press(key);scroll.push(await pos())}
 log('carousel',scroll)
 await p.setViewportSize({width:375,height:812})
 await l('#products .carousel').scrollIntoViewIfNeeded()
 const box=await l('#products .carousel').boundingBox(), c=await ctx.newCDPSession(p)
 for(let x=315;x>=45;x-=10){await c.send('Input.dispatchTouchEvent',{type:x===315?'touchStart':'touchMove',touchPoints:[{x,y:box.y+55}]});await sleep(14)}
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await sleep(400);log('swipe',await pos())
 await p.setViewportSize({width:1366,height:850})
 await click('.news-banner');log('news-banner',await v('.reading'))
 await click('header .brand');await l('#products').waitFor()
 await click('.product-link');await l('.detail-copy').waitFor();await switchLang();log('product-switch',[await v('main'),await info(p)])
 await click('.detail-delivery');log('delivery',await v('.reading'))
 for(const prefix of ['','/en']){
  await go(p,prefix+'/')
  const products=await links('.product-link'), events=await links('.event-card a')
  log('titles',[await info(p),products,events,await v('.hero')])
  for(const [name,path] of [...events,...products]){
   await p.goto(new URL(path,base).href)
   await l('.detail-copy,.reading').waitFor()
   const row=await p.evaluate(async()=>{
    const img=document.querySelector('main article img')
    await img.decode()
    return [document.title,document.documentElement.lang,document.querySelector('h1').innerText,img.naturalWidth,document.querySelector('main article').innerText,document.querySelectorAll('.specifications dd').length,!!document.querySelector('.ozon-secondary'),!!document.querySelector('.detail-delivery')]
   })
   writeFileSync(ev+'S-store.jsonl',JSON.stringify({test:'details',url:path,name,row})+'\n',{flag:'a'})
  }
  await go(p,prefix+'/')
  await click('header a[href$="/stores/"]');await l('.store-grid').waitFor()
  log('stores',[await v('main'),await links('a:is([href^=tel],[href^=mailto],[href^=http])')])
  for(const [name,path] of await links('.footer-links a')){
    await click('.footer-links a[href="'+path+'"]');await sleep(320)
    log('footer '+name,[await v('main'),await links('main a'),await l('[name=topic]').count()?await l('[name=topic]').inputValue():'',await info(p)])
  }
  for(const topic of ['general','wholesale','jobs']){
    if(topic!=='general'){await click('header a[href$="='+topic+'"]');await sleep(350)}
    log('topic',[topic,await l('[name=topic]').inputValue()])
    const fill=async(...values)=>{for(const [n,k] of ['name','email','message'].entries())await l('[name='+k+']').fill(values[n])}
    if(topic==='general'){
     await fill('   ','bad','1234');await click('.feedback button')
     log('invalid',[await l('.field-error').allInnerTexts(),(await db()).length,await p.evaluate(()=>document.activeElement.tagName)])
     await fill('a'.repeat(81),'b'.repeat(151),'c'.repeat(1201))
     log('limits',await l('.feedback input,.feedback textarea').evaluateAll(els=>els.map(e=>e.value.length)))
    }
    await fill('Ася','asya@example.test','12345')
    await click('.feedback button');await l('.success-note').waitFor()
    log('sent',[await v('.success-note'),await l('[name=message]').inputValue(),(await db()).slice(-1),(await db()).length])
  }
  for(const q of ['ШЕСТЁРКА Crows','ШЕСТЁРКА Crows zz','Бреккер','клуб','e']){
   await search(q);log('search-'+q,[await v('main'),await info(p)])
  }
  await click('.pagination a[aria-label$="2"]');await sleep(350)
  log('pagination',[await v('main'),await links('.language-switch a')])
  await switchLang();await p.reload();await sleep(300)
  log('pagination-switch',await v('main'))
 }
 await go(p,'/search/');log('empty',await v('main'))
 await search('zxy999');await click('main .button');await l('#products').waitFor();await sleep(350);log('empty-link',await links('.language-switch a'))
 await switchLang();log('anchor',p.url())
 for(const path of ['/catalog/','/en/catalog/books/','/catalog/books/?q=e&page=2','/en/catalog/?q=e&page=2']){
  await go(p,path,null);await sleep(750);log(path,(await v('main')).slice(0,150))
 }
 await p.setViewportSize({width:320,height:780})
 await go(p,'/');await l('[name=q]').fill('a'.repeat(121));await l('[name=q]').press('Enter');await l('#search-results').waitFor()
 log('long',[await v('main'),await info(p),new URL(p.url()).searchParams.get('q').length]);await shot(p,'S-01-search-320')
 await go(p,'/en/search/?q='+'a'.repeat(121));log('long-direct',[await v('main'),await info(p)])
 await shot(p,'S-01-search-en-320')
}
async function edge(){
 const p=await ctx.newPage(),a=await ctx.newPage()
 const data=[]
 const log=(test,result)=>{data.push({test,result});console.log(test,JSON.stringify(result).slice(0,200));writeFileSync(ev+'S-edge.json',JSON.stringify(data,null,1))}
 const fill=async(tab,values)=>{for(const [k,v] of Object.entries(values))await tab.locator('[name='+k+']').fill(v)}
 const btn=(p,name)=>p.getByRole('button',{name,exact:true})
 const width=async(t,w)=>t.setViewportSize({width:w,height:710})
 await login(a,'manager')
 await width(a,320);await sleep(550);await btn(a,'Меню').press('Enter');await sleep(180)
 await a.keyboard.press('Tab');log('menu',await a.evaluate(()=>[document.activeElement.outerHTML.slice(0,130),document.querySelector('.admin-side').offsetWidth]))
 await a.keyboard.press('Escape');log('close',await a.evaluate(()=>document.activeElement.outerHTML.slice(0,150)))
 await btn(a,'Меню').tap();await a.locator('nav a[href="#products"]').tap()
 await a.locator('.ac-entry').first().waitFor()
 const item=a.locator('.ac-entry').filter({hasText:'Шестерка воронов'})
 await item.getByText('Скрыть').press('Enter');await a.locator('dialog').waitFor()
 await shot(a,'S-dialog-320')
 await a.keyboard.press('Escape');await a.locator('dialog').waitFor({state:'hidden'})
 log('dialog-focus',await a.evaluate(()=>document.activeElement.outerHTML.slice(0,180)))
 await item.getByText('Скрыть').tap();await btn(a.locator('dialog'),'Скрыть').tap()
 await item.getByText('Опубликовать').waitFor()
 for(const pre of ['','/en']){
  await go(p,pre+'/product/six-of-crows/')
  log('hidden-direct',[await info(p),await p.locator('main').innerText()])
  await go(p,pre+'/search/?q=Six');log('hidden-search',await p.locator('main').innerText())
  await p.route('**/*.js',async r=>{await sleep(1750);await r.continue()})
  await p.goto(base+pre+'/',{waitUntil:'commit'})
  await p.locator('.product-card').first().waitFor();await sleep(300)
  log('slow-js',[await p.locator('.product-card').count(),await p.locator('.product-card').first().innerText()])
  await shot(p,'S-03-loading-'+(pre?'en':'ru'))
  await p.waitForLoadState();await sleep(450)
  log('loaded',[await p.locator('.product-card').count(),await p.locator('.product-card').first().innerText()])
  await shot(p,'S-03-loaded-'+(pre?'en':'ru'));await p.unroute('**/*.js')
 }
 await width(a,1366);await a.locator('a[href="#products/new"]').click()
 const name='Альбом '+'Ж'.repeat(173)
 await fill(a,{sku:'QA-S',name,body:'Учебный альбом',price:'999999999.99',stock:'0',ozon:'https://ozon.ru/s/alifba'})
 await a.locator('input[type=file]').setInputFiles(['public/media/1984.webp','public/media/six-of-crows.webp'])
 await a.locator('.ac-pictures img').nth(1).waitFor()
 await btn(a,'Сохранить').click()
 log('ozon-bad',await a.locator('.ac-commit [role=alert]').innerText())
 await fill(a,{ozon:'https://www.ozon.ru/product/123456/'})
 await btn(a,'Сохранить').click()
 const custom=a.locator('.ac-entry').filter({hasText:'QA-S'})
 await custom.waitFor()
 await width(p,320)
 for(const pre of ['','/en']){
  await go(p,pre+'/');log('zero-home',await p.locator('.product-card').first().innerText())
  await go(p,pre+'/search/?q=ЖЖЖ')
  log('zero-search',[await p.locator('.product-card').first().innerText(),await info(p)])
  await p.locator('.product-link').first().click();await p.locator('.detail-image img').waitFor()
  const src=()=>p.locator('.detail-image img').getAttribute('src')
  const before=await src()
  await p.locator('.product-previews button').last().click()
  log('zero-product',[await p.locator('main').innerText(),await p.locator('.ozon-secondary').getAttribute('href'),await src()!==before,await p.locator('.detail-image img').evaluate(img=>img.naturalWidth),await info(p)])
 }
 await custom.locator('.ac-stock-btn').click();await fill(a,{stock:'100'});await btn(a.locator('dialog'),'Сохранить').click()
 await p.locator('.purchase button').waitFor()
 for(const pre of ['','/en']){
  await go(p,pre+'/search/?q=ЖЖЖ')
  log('big-search',await info(p));await shot(p,'S-04-price-'+(pre?'en':'ru'))
 }
 await p.locator('.purchase button').click()
 await p.locator('.cart-icon span').waitFor()
 await p.locator('.cart-link').click()
 await p.locator('.quantity').waitFor()
 const plus=p.locator('.quantity button').last()
 await plus.scrollIntoViewIfNeeded()
 const hit=()=>plus.evaluate(x=>{const b=x.getBoundingClientRect();return [b.x,b.y,document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).outerHTML.slice(0,120)]})
 log('plus-centre',await hit())
 try{await plus.click({timeout:800})}catch(e){log('click-failure',e.message.slice(0,1000))}
 for(let n=0;n<12;n++)await plus.press('Enter')
 await sleep(220);log('plus-centre-2',await hit())
 log('big-cart',[await p.locator('main').innerText(),await info(p)])
 await shot(p,'S-04-cart-en',true)
 await go(p,'/cart/');log('big-cart-ru',await info(p));await shot(p,'S-04-cart-ru',true)
 await go(p,'/checkout/')
 await p.locator('[value=delivery]').check()
 await p.locator('[name=address]').focus();await p.keyboard.press('Shift+Tab');await sleep(450)
 const help=()=>p.locator('#address-hint').evaluate(x=>[getComputedStyle(x).opacity,x.getBoundingClientRect().x,x.getBoundingClientRect().width])
 log('hint-open',await help());await shot(p,'S-hint-320')
 await p.keyboard.press('Escape');await sleep(400);log('hint-closed',await help())
 await fill(p,{name:'Иван Иванов',phone:'+70000000001',email:'a'.repeat(60)+'@'+'b'.repeat(60)+'.example.test',address:'Казань, ул. Садовая, д. 4, '+'Р'.repeat(323)})
 log('checkout',[await p.locator('main').innerText(),await info(p)])
 await shot(p,'S-04-checkout',true)
 await btn(p,'Оформить заказ').click()
 await sleep(900)
 log('order',[await p.locator('main').innerText(),await info(p)])
 await shot(p,'S-04-order',true)
 await width(a,320);await go(a,'/admin/#orders/1025');log('order-admin',[await a.locator('main').innerText(),await info(a)])
 await shot(a,'S-04-admin',true)
 await go(p,'/contacts/')
 await fill(p,{name:'',email:'a@b',message:'12345'})
 await p.locator('.feedback button').press('Enter');await sleep(300)
 log('focus-error',await p.evaluate(()=>[document.activeElement.tagName,document.querySelector('.field-error')?.getBoundingClientRect().y]))
 await shot(p,'S-feedback')
 await fill(p,{name:'Иван'});await p.locator('.feedback button').press('Enter');await sleep(350)
 log('email-short',await p.locator('.feedback').innerText())
 await go(p,'/')
 await p.keyboard.press('Tab');log('focus-start',await p.evaluate(()=>[document.activeElement.outerHTML.slice(0,100),getComputedStyle(document.activeElement).outline]))
}
async function verify(){
 const a=await ctx.newPage(),p=await ctx.newPage()
 const data=[],log=(k,result)=>{data.push({k,result});console.log(k,JSON.stringify(result).slice(0,250));writeFileSync(ev+'S-verify.json',JSON.stringify(data,null,1))}
 const cur=()=>a.evaluate(()=>[document.activeElement.tagName,document.activeElement.className,document.activeElement.innerText.slice(0,25),getComputedStyle(document.activeElement).outline])
 await login(a,'manager')
 for(const w of [1366,320]){
  await a.setViewportSize({width:w,height:710});await go(a,'/admin/#products')
  const item=a.locator('.ac-entry').nth(3)
  await item.getByText('Скрыть').press('Enter');await a.locator('dialog').waitFor()
  log('dialog-start-'+w,await cur());await a.keyboard.press('Escape');await sleep(250)
  log('dialog-escape-'+w,await cur());await a.keyboard.press('Tab');log('after-tab-'+w,await cur())
  await item.getByText('Изменить').click()
  await a.locator('[name=ozon]').fill('https://ozon.ru/s/alifba')
  await a.locator('.ac-commit button').click();await a.locator('.store-alert').waitFor()
  log('alerts-'+w,[await a.locator('[role=alert]').allInnerTexts(),await a.locator('.store-alert button').boundingBox(),await a.locator('.ac-commit button').boundingBox(),await info(a)])
  await shot(a,'S-05-alert-'+w)
  await a.reload();await a.locator('.ac-commit button').waitFor()
 }
 await p.setViewportSize({width:375,height:800})
 for(const path of ['/delivery/','/en/delivery/']){
  await go(p,path)
  await p.locator('.footer-links a[href$="#returns"]').click();await sleep(600)
  const href=await p.locator('.language-switch a').getAttribute('href')
  log('anchor-source',[p.url(),href])
  await p.locator('.language-switch a').click();await sleep(500)
  log('anchor-target',p.url())
 }
 for(const prefix of ['','/en']){
  await go(p,prefix+'/contacts/')
  await p.locator('[name=name]').fill('Ася')
  await p.locator('[name=email]').fill('name@site')
  await p.locator('[name=message]').fill('Hello')
  await p.locator('.feedback button').click()
  await p.locator('.success-note').waitFor()
  log('email-accepted',[await p.locator('.feedback').innerText(),await p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']).mail.at(-1))])
 }
}
