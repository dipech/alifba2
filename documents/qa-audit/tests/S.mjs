if(process.env.ALIFBA_QA_PW)process.env.PLAYWRIGHT_BROWSERS_PATH=process.env.ALIFBA_QA_PW
const {chromium,firefox,webkit}=await import('playwright')
import {writeFileSync,readFileSync,mkdtempSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {tmpdir} from "node:os"
import {join} from "node:path"
const engineName=process.argv[3]||'chrome'
const mode=process.argv[2]||'grid'
if(engineName!=='chrome'&&mode!=='verify')throw Error('Use verify to check Firefox and WebKit')
const engine={chrome:chromium,firefox,webkit}[engineName]
const rapid=mode==='verify'&&process.argv[4]==='rapid'
const tag=(engineName==='chrome'?'':'-'+engineName)+(rapid?'-rapid':'')
const base=process.env.BASE||'http://127.0.0.1:42861/alifba2', dir=fileURLToPath(new URL('../',import.meta.url)),screens=dir+'screenshots/',ev=dir+'evidence/',tmp=mkdtempSync(join(tmpdir(),'alifba-S-'))
console.log(tmp)
const browser=await engine.launch(engine===chromium?{channel:process.env.BROWSER_CHANNEL||'chrome'}:{})
const ctx=await browser.newContext({locale:'ru-RU',hasTouch:true,viewport:{width:1366,height:850}})
ctx.setDefaultTimeout(10000)
const errors=[],checks=[],events=[]
const widths=[320,375,390,768,1024,1366,1920]
function check(test,rule,ok,observed) {
 const item={test,rule,ok:!!ok,observed}
 checks.push(item)
 if(!ok) console.error('FAIL',item)
}
async function clickTarget(element) {
 await element.scrollIntoViewIfNeeded()
 return element.evaluate(x=>{
  const b=x.getBoundingClientRect()
  const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
  return {x:b.x,y:b.y,w:b.width,h:b.height,visible:b.width>0&&b.height>0&&b.x>=0&&b.right<=innerWidth+0.5,
   owner:top?.tagName,clickable:x.contains(top)&&!x.disabled}
 })
}
ctx.on('page',p=>{
 const record=(kind,details)=>events.push({time:Date.now(),kind,page:p.url(),details})
 p.on('pageerror',e=>{errors.push(e.message);record('pageerror',[e.name,e.message,e.stack])})
 p.on('console',m=>{if(m.type()==='error')record('console',m.text())})
 p.on('requestfailed',r=>record('requestfailed',[r.method(),r.url(),r.failure()?.errorText]))
 p.on('framenavigated',frame=>{if(frame===p.mainFrame())record('navigation',p.url())})
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
})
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
const shot=async(p,name,full=false)=>{if(rapid)return;await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:screens+name+tag+'.png',fullPage:full})}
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
  for(const width of widths){
   await p.setViewportSize({width,height:width<500?812:900})
   await sleep(75)
   const result=await info(p),file=tmp+'/'+k+'-'+width+'.jpg'
   await p.screenshot({path:file,type:'jpeg',quality:74})
   rows.push({k,width,...result})
   check('S-grid',k+' '+width,result.delta===0&&!result.demo&&result.lang===(k.startsWith('en')?'en':'ru')&&result.h1,
    [result.delta,result.demo,result.lang,result.h1])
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
 check('S-grid','48 × 7',rows.length===336,rows.length)
 const layout=await ctx.newPage()
 for(let n=0;n<shots.length;n+=6){
  const names=shots.slice(n,n+6)
  await layout.setViewportSize({width:1550,height:6*337})
  await layout.setContent('<style>*{margin:0}section{display:flex;height:337px;gap:3px}img{width:218px;height:304px;object-fit:contain;object-position:top center}figure{background:#eee}</style>'+names.map(k=>'<section>'+[320,375,390,768,1024,1366,1920].map(w=>'<figure>'+k+' '+w+'<br><img src="data:image/jpeg;base64,'+readFileSync(tmp+'/'+k+'-'+w+'.jpg').toString('base64')+'"></figure>').join('')+'</section>').join(''))
  await layout.screenshot({path:screens+'S-grid-'+n+'.jpg',quality:86})
 }
}
let completed=false
try{
 const run={grid,store,edge,verify}[mode]
 if(!run)throw Error('Use grid, store, edge or verify')
 await run()
 completed=true
}finally{
 await browser.close()
 const ok=completed&&checks.length>0&&checks.every(c=>c.ok)&&errors.length===0
 writeFileSync(ev+'S-check-'+mode+tag+'.json',JSON.stringify({mode,engineName,browser:browser.version(),base,completed,ok,errors,checks,events},null,1))
 console.log({mode,ok,checks:checks.length,errors})
 if(!ok)process.exitCode=1
}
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
  check('S-T04',prefix+' catalogue',products.length===28&&events.length===4,[products.length,events.length])
  log('titles',[await info(p),products,events,await v('.hero')])
  for(const [name,path] of [...events,...products]){
   await p.goto(new URL(path,base).href)
   await l('.detail-copy,.reading').waitFor()
   await p.waitForFunction(()=>document.title.includes(document.querySelector('h1')?.innerText),null,{timeout:1500}).catch(()=>{})
   const row=await p.evaluate(async()=>{
    const img=document.querySelector('main article img')
    await img.decode()
    return [document.title,document.documentElement.lang,document.querySelector('h1').innerText,img.naturalWidth,document.querySelector('main article').innerText,document.querySelectorAll('.specifications dd').length,!!document.querySelector('.ozon-secondary'),!!document.querySelector('.detail-delivery')]
   })
   const [title,lang,heading,pixels,copy,dd,ozon,delivery]=row
   check('S-T07',path,title.includes(heading)&&lang===(prefix?'en':'ru')&&name.endsWith(heading)&&pixels>0&&
     (path.includes('/events/')||dd>1&&delivery&&!ozon&&/₽|RUB/.test(copy)&&/Купить на сайте|Buy on our website/.test(copy)),
     [title,lang,pixels,dd,ozon,delivery])
   writeFileSync(ev+'S-store.jsonl',JSON.stringify({test:'details',url:path,name,row})+'\n',{flag:'a'})
  }
  await go(p,prefix+'/')
  await click('header a[href$="/stores/"]');await l('.store-grid').waitFor()
  const urls=(await links('a[href^=http]')).map(([,href])=>href)
  check('S-T28',prefix+' links',['https://ozon.ru/s/alifba','https://t.me/alifba_ru','https://vk.com/alifba_ru','https://vm.tiktok.com/qSTAPY'].every(url=>urls.includes(url)),urls)
  log('stores',[await v('main'),await links('a:is([href^=tel],[href^=mailto],[href^=http])')])
  for(const [name,path] of await links('.footer-links a')){
    await click('.footer-links a[href="'+path+'"]');await sleep(320)
    log('footer '+name,[await v('main'),await links('main a'),await l('[name=topic]').count()?await l('[name=topic]').inputValue():'',await info(p)])
  }
  for(const topic of ['general','wholesale','jobs']){
    if(topic!=='general'){await click('header a[href$="='+topic+'"]');await sleep(350)}
    const selected=await l('[name=topic]').inputValue()
    check('S-T22',prefix+' '+topic,selected===topic,selected)
    log('topic',[topic,selected])
    const mailCount=(await db()).length
    const fill=async(...values)=>{for(const [n,k] of ['name','email','message'].entries())await l('[name='+k+']').fill(values[n])}
    if(topic==='general'){
     await fill('   ','bad','1234');await click('.feedback button')
     check('S-T23',prefix+' invalid',await l('.field-error').count()===3&&(await db()).length===mailCount,await l('.field-error').allInnerTexts())
     log('invalid',[await l('.field-error').allInnerTexts(),(await db()).length,await p.evaluate(()=>document.activeElement.tagName)])
     await fill('a'.repeat(81),'b'.repeat(151),'c'.repeat(1201))
     log('limits',await l('.feedback input,.feedback textarea').evaluateAll(els=>els.map(e=>e.value.length)))
    }
    await fill('Ася','asya@example.test','12345')
    await click('.feedback button');await l('.success-note').waitFor()
    const sent=await db()
    check('S-T25',prefix+' '+topic,sent.length===mailCount+1&&sent.at(-1).to==='info@alifba.me'&&sent.at(-1).body.includes('12345')&&await l('[name=message]').inputValue()==='',sent.at(-1))
    log('sent',[await v('.success-note'),await l('[name=message]').inputValue(),(await db()).slice(-1),(await db()).length])
  }
  for(const q of ['ШЕСТЁРКА Crows','ШЕСТЁРКА Crows zz','Бреккер','клуб','e']){
   await search(q);log('search-'+q,[await v('main'),await info(p)])
  }
  await click('.pagination a[aria-label$="2"]');await sleep(350)
  log('pagination',[await v('main'),await links('.language-switch a')])
  check('S-02','source q=e',new URL(p.url()).hash==='#search-results'&&await l('.product-card').count()===4,p.url())
  await switchLang();await p.reload();await sleep(300)
  check('S-02','target q=e',p.url()===base+(prefix?'':'/en')+'/search/?q=e&page=2#search-results'&&await l('.product-card').count()===4,p.url())
  log('pagination-switch',await v('main'))
 }
 await go(p,'/search/');log('empty',await v('main'))
 await search('zxy999');await click('main .button');await l('#products').waitFor();await sleep(350);log('empty-link',await links('.language-switch a'))
 await switchLang();log('anchor',p.url())
 await sleep(600)
 const productBox=await l('#products').boundingBox()
 check('S-02','product anchor',p.url()===base+'/en/#products'&&productBox.y<850&&productBox.y+productBox.height>0,[p.url(),productBox])
 for(const path of ['/catalog/','/en/catalog/books/','/catalog/books/?q=e&page=2','/en/catalog/?q=e&page=2']){
  await go(p,path,null);await sleep(750);log(path,(await v('main')).slice(0,150))
  const expected=(path.startsWith('/en/')?'/en':'')+(path.includes('?')?'/search/?q=e&page=2':'/#products')
  check('S-T19',path,p.url()===base+expected,p.url())
 }
 for(const prefix of ['','/en']){
  await p.setViewportSize({width:320,height:780})
  if(!prefix){
   await go(p,'/');await l('[name=q]').fill('a'.repeat(121));await l('[name=q]').press('Enter');await l('#search-results').waitFor()
   check('S-T15','120 chars',new URL(p.url()).searchParams.get('q')?.length===120,p.url())
  }else await go(p,'/en/search/?q='+'a'.repeat(121))
  for(const width of widths) {
   await p.setViewportSize({width,height:780})
   const metrics=await l('#search-results p.muted').evaluate(el=>({
    client:innerWidth,document:document.documentElement.scrollWidth,
    overflow:el.scrollWidth-el.clientWidth,heightLoss:el.scrollHeight-el.clientHeight,
    count:el.innerText.match(/a+/g)?.sort((a,b)=>b.length-a.length)[0]?.length}))
   check('S-01',prefix+' '+width,metrics.count===120&&metrics.document===width&&metrics.overflow===0&&metrics.heightLoss===0,metrics)
   log(prefix?'long-direct':'long',[await v('main'),metrics])
   if(width===320)await shot(p,prefix?'S-01-search-en-320':'S-01-search-320')
  }
 }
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
 await go(a,'/admin/#events')
 const event=a.locator('.ac-entry').filter({hasText:'Встреча читательского клуба'})
 await event.getByText('Скрыть').click();await btn(a.locator('dialog'),'Скрыть').click()
 await event.getByText('Опубликовать').waitFor()
 for(const pre of ['','/en']){
  const lang=pre?'en':'ru'
  const hidden=/Шестерка воронов|Six of Crows|Встреча читательского клуба|Book Club Meeting/i
  for(const path of ['/product/six-of-crows/','/events/chitatelskiy-klub/','/','/search/?q=Six']){
   // Block script responses until an actual pre-hydration frame has been recorded.
   let release,intercepted=0
   const gate=new Promise(resolve=>{release=resolve})
   const hold=async r=>{intercepted++;await gate;await r.continue()}
   await p.route('**/*.js*',hold)
   const start=Date.now()
   try {
    await p.goto(base+pre+path,{waitUntil:'commit'})
    await p.locator('body').waitFor({state:'attached'});await sleep(450)
    const raw=await p.evaluate(()=>({title:document.title,copy:document.body.innerText.slice(0,2000),cards:document.querySelectorAll('.product-card').length}))
    const label=lang+path
    log('slow-js',[label,intercepted,raw])
    check('S-03',label+' before JS',intercepted>0&&!hidden.test(raw.title+' '+raw.copy),[intercepted,raw.title,raw.cards])
    if(path==='/')await shot(p,'S-03-loading-'+lang)
   } finally {
    await sleep(Math.max(0,1750-(Date.now()-start)))
    release()
   }
   await p.waitForLoadState();await sleep(450)
   await p.unroute('**/*.js*',hold)
   const body=await p.locator('main').innerText(),title=await p.title(),cards=await p.locator('.product-card').count()
   const detail=path.startsWith('/product/')||path.startsWith('/events/')
   const ok=path==='/'?cards===27&&await p.locator('.event-card').count()===3&&await p.locator('.news-banner').count()===0:detail?/Страница не найдена|Page not found/i.test(body):cards===0&&/Ничего не найдено|No results found/.test(body)
   check('S-03',lang+path+' loaded',ok&&!hidden.test(title+' '+body),[title,cards,body.slice(0,150)])
   log(detail?'hidden-direct':path==='/'?'loaded':'hidden-search',[await info(p),cards,body])
   if(path==='/')await shot(p,'S-03-loaded-'+lang)
   if(detail)await shot(p,'S-03-hidden-'+(path.startsWith('/events/')?'news-':'')+lang)
  }
 }
 await width(a,1366);await go(a,'/admin/#products');await a.locator('a[href="#products/new"]').click()
 const name='Альбом '+'Ж'.repeat(173)
 await fill(a,{sku:'QA-S',name,body:'Учебный альбом',price:'999999999.99',stock:'0',ozon:'https://ozon.ru/s/alifba'})
 await a.locator('input[type=file]').setInputFiles(['public/media/1984.webp','public/media/six-of-crows.webp'])
 await a.locator('.ac-pictures img').nth(1).waitFor()
 await btn(a,'Сохранить').click()
 log('ozon-bad',await a.locator('.ac-commit [role=alert]:visible').filter({hasText:/ozon/i}).innerText())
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
  await p.locator('.detail-image img').evaluate(img=>img.decode())
  check('S-T08',pre+' preview',await src()!==before&&await p.locator('.detail-image img').evaluate(img=>img.naturalWidth)>0,await p.locator('.product-previews button').count())
  check('S-T09',pre+' sold out',await p.locator('.purchase button').count()===0&&/Нет в наличии|Out of stock/.test(await p.locator('main').innerText()),await p.locator('.detail-actions').innerText())
  check('S-T12',pre+' Ozon',await p.locator('.ozon-secondary').getAttribute('href')==='https://www.ozon.ru/product/123456/',await p.locator('.ozon-secondary').getAttribute('href'))
  log('zero-product',[await p.locator('main').innerText(),await p.locator('.ozon-secondary').getAttribute('href'),await src()!==before,await p.locator('.detail-image img').evaluate(img=>img.naturalWidth),await info(p)])
 }
 await custom.locator('.ac-stock-btn').click();await fill(a,{stock:'100'});await btn(a.locator('dialog'),'Сохранить').click()
 await p.locator('.purchase button').waitFor()
 for(const pre of ['','/en']){
  await go(p,pre+'/search/?q=ЖЖЖ')
  for(const w of widths){
   await width(p,w);await sleep(70)
   const m=await p.locator('.product-card').first().evaluate(x=>{
    const strong=x.querySelector('.product-bottom strong')
    const b=x.getBoundingClientRect(),r=strong.getBoundingClientRect()
    return {extra:x.scrollWidth-x.clientWidth,clipped:strong.scrollWidth-strong.clientWidth,
     left:r.left-b.left,right:b.right-r.right,txt:strong.textContent,doc:document.documentElement.scrollWidth-innerWidth}
   })
   log('big-search',[pre,w,m])
   check('S-04',pre+' search '+w,m.extra===0&&m.clipped===0&&m.left>=0&&m.right>=0&&m.doc===0&&
    m.txt.replace(/\D/g,'')==='99999999999'&&/₽|RUB/.test(m.txt),m)
   if(w===320)await shot(p,'S-04-price-'+(pre?'en':'ru'))
  }
  await width(p,320)
 }
 await p.locator('.purchase button').click()
 await p.locator('.cart-icon span').waitFor()
 await p.locator('.cart-link').click()
 await p.locator('.quantity').waitFor()
 const plus=p.locator('.quantity button').last()
 const quantity=async()=>Number(await p.locator('.quantity span').innerText())
 for(const lang of ['en','ru']){
  if(lang==='ru')await go(p,'/cart/')
  for(const w of widths){
   await width(p,w);await sleep(80)
   const before=await quantity()
   const centre=await clickTarget(plus)
   try{await plus.click({timeout:1200});await p.locator('.quantity span').filter({hasText:new RegExp('^'+(before+1)+'$')}).waitFor({timeout:1400})}catch{await sleep(150)}
   const after=await quantity(),metrics=await info(p)
   const price=await p.locator('.cart-line > strong').evaluate(x=>x.textContent)
   const result={lang,w,before,after,centre,price,delta:metrics.delta}
   log('plus-centre',result)
   const rubles=Number(lang==='en'?price.replace(/[^\d.]/g,''):price.replace(/[^\d,]/g,'').replace(',','.'))
   check('S-04',lang+' cart '+w,centre.visible&&centre.clickable&&after===before+1&&metrics.delta===0&&
     Math.round(rubles*100)===after*99999999999,result)
   if(w===320)await shot(p,'S-04-cart-'+lang,true)
  }
  await width(p,320)
  const before=await quantity()
  await plus.press('Enter');await sleep(400)
  check('S-04',lang+' keyboard',await quantity()===before+1,[before,await quantity()])
  log('big-cart',[await p.locator('main').innerText(),await info(p)])
 }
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
 await p.waitForURL(/payment\/\?order=1025/);await sleep(500)
 log('order',[await p.locator('main').innerText(),await info(p)])
 await shot(p,'S-04-order',true)
 await width(a,320);await go(a,'/admin/#orders/1025');log('order-admin',[await a.locator('main').innerText(),await info(a)])
 const copy=await a.locator('main').innerText()
 check('S-T36','admin order',copy.includes(name)&&copy.includes('a'.repeat(60)+'@'+'b'.repeat(60)+'.example.test')&&copy.includes('Р'.repeat(323))&&(await info(a)).delta===0,copy.slice(0,200))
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
 const data=[],log=(k,result)=>{data.push({k,result});console.log(k,JSON.stringify(result).slice(0,250));writeFileSync(ev+'S-verify'+tag+'.json',JSON.stringify(data,null,1))}
 const cur=()=>a.evaluate(()=>[document.activeElement.tagName,document.activeElement.className,document.activeElement.innerText.slice(0,25),getComputedStyle(document.activeElement).outline])
 await login(a,'manager')
 for(const w of [1366,375,320]){
  await a.setViewportSize({width:w,height:710});await go(a,'/admin/#products')
  await a.locator('.ac-entry').nth(3).waitFor()
  const item=a.locator('.ac-entry').nth(3)
  await item.getByText('Скрыть').focus()
  await a.keyboard.press('Tab')
  const baseline=await cur()
  log('tab-without-dialog-'+w,baseline)
  await item.getByText('Скрыть').press('Enter');await a.locator('dialog').waitFor()
  log('dialog-start-'+w,await cur());await a.keyboard.press('Escape');await sleep(250)
  log('dialog-escape-'+w,await cur())
  const returned=await item.getByText('Скрыть').evaluate(el=>document.activeElement===el)
  await shot(a,'S-06-escape-'+w)
  await a.keyboard.press('Tab');log('after-tab-'+w,await cur())
  const next=await cur()
  check('S-06','escape '+w,returned&&next[0]===baseline[0]&&next[1]===baseline[1]&&next[1]!=='skip-link',[returned,baseline,next])
  await item.getByText('Изменить').click()
  await a.locator('[name=ozon]').fill('https://ozon.ru/s/alifba')
  await a.locator('.ac-commit button').click()
  await a.locator('[role=alert]:visible').filter({hasText:/ozon/i}).first().waitFor()
  await sleep(180)
  const notices=(await a.locator('[role=alert]:visible').allInnerTexts()).filter(s=>s.trim())
  const saveButton=await clickTarget(a.locator('.ac-commit button'))
  const alertVisible=await a.locator('.store-alert button').isVisible()
  const dimensions=await info(a)
  const metrics={notices,saveButton,alertVisible,dimensions}
  log('alerts-'+w,metrics)
  check('S-05','alert '+w,notices.length===1&&/ozon/i.test(notices[0])&&saveButton.clickable&&saveButton.visible&&!alertVisible&&dimensions.delta===0,metrics)
  await shot(a,'S-05-alert-'+w)
  await a.locator('[name=ozon]').fill('')
  await a.locator('.ac-commit button').click()
  await a.locator('.ac-entry').first().waitFor()
  const remaining=await a.locator('[role=alert]:visible').evaluateAll(nodes=>nodes.map(el=>[el.tagName,el.id,el.className,el.innerText]))
  const success=await a.locator('.admin-notice[role=status]').first().innerText()
  check('S-05','recovery '+w,remaining.every(row=>!row[3].trim())&&success.includes('Изменения сохранены')&&
      !(await a.locator('.store-alert').count()),{remaining,success})
 }
 await p.setViewportSize({width:375,height:800})
 for(const path of ['/delivery/','/en/delivery/']){
  await go(p,path)
  await p.locator('.footer-links a[href$="#returns"]').click();await sleep(600)
  const href=await p.locator('.language-switch a').getAttribute('href')
  log('anchor-source',[p.url(),href])
  await p.locator('.language-switch a').click();await sleep(500)
  log('anchor-target',p.url())
  const pos=await p.locator('#returns').boundingBox()
  check('S-02',path+' returns',p.url()===base+(path.startsWith('/en')?'/delivery/':'/en/delivery/')+'#returns'&&pos.y<800&&pos.y+pos.height>0,[p.url(),pos])
  await shot(p,'S-02-returns-'+(path.startsWith('/en')?'ru':'en'))
 }
 for(const prefix of ['','/en']){
  await go(p,prefix+'/search/?q=e')
  if(!rapid)await p.waitForLoadState('networkidle')
  await p.locator('.pagination a[aria-label$="2"]').click()
  await p.waitForURL(/page=2#search-results$/)
  if(!rapid)await p.waitForLoadState('networkidle')
  await p.locator('.language-switch a').click()
  await p.waitForURL(u=>u.pathname===new URL(base+(prefix?'':'/en')+'/search/').pathname)
  await p.locator('#search-results').waitFor()
  if(!rapid)await p.waitForLoadState('networkidle')
  log('search-target',p.url())
  check('S-02',prefix+' page 2',p.url()===base+(prefix?'':'/en')+'/search/?q=e&page=2#search-results'&&
        await p.locator('.product-card').count()===4,p.url())
  await go(p,prefix+'/contacts/')
  await p.locator('[name=name]').fill('Ася')
  await p.locator('[name=email]').fill('name@site')
  await p.locator('[name=message]').fill('Hello')
  await p.locator('.feedback button').click()
  await p.locator('.success-note,.field-error').first().waitFor()
  log('email-short',[await p.locator('.feedback').innerText(),await p.evaluate(()=>JSON.parse(localStorage['alifba-store-v1']).mail.at(-1))])
 }
}
