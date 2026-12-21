import {chromium} from 'playwright'
import {readdirSync} from 'node:fs'
const root=process.env.STATIC_DIR||'out', base=process.env.BASE||'http://127.0.0.1:42861/alifba2'
const paths=readdirSync(root,{recursive:true}).filter(x=>/(^|\/)index\.html$/.test(x)&&!/^(_not-found|404)\//.test(x)).map(x=>'/'+x.slice(0,-10)).sort()
const targets=new Set(), errors=[], external=new Set(), anchors=new Map(), browser=await chromium.launch({channel:'chrome'})
const ctx=await browser.newContext()
const p=await ctx.newPage()
p.on('pageerror',e=>errors.push([p.url(),e.message]))
p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
p.on('console',m=>{if(m.type()==='error')errors.push([p.url(),m.text().slice(0,200)])})
for(const path of paths){
 await p.goto(base+path)
 await p.waitForTimeout(170)
 const data=await p.evaluate(()=>({
  title:document.title,lang:document.documentElement.lang,
  ids:[...document.querySelectorAll('[id]')].map(n=>n.id),anchors:[...document.querySelectorAll('a[href]')].map(n=>n.href),
  sources:[...document.querySelectorAll('img[src]')].map(n=>n.src), headings:document.querySelector('h1')?.innerText
 }))
 console.log(path,data.lang,data.title,data.headings)
 anchors.set(p.url().split(/[?#]/)[0],data.ids)
 for(const url of [...data.anchors,...data.sources])if(url.startsWith(new URL(base).origin))targets.add(url);else external.add(url.slice(0,120))
}
for(const url of targets){
 const [href,hash]=url.split('#'),path=href.split('?')[0]
 if(!href.startsWith(base+'/'))errors.push(['prefix',url])
 if(hash&&anchors.has(path)&&!anchors.get(path).includes(hash))errors.push(['fragment',url])
 const res=await ctx.request.head(href);if(!res.ok())errors.push([res.status(),url]);await res.dispose()
}
console.log({pages:paths.length,targets:targets.size,external:[...external],errors})
await browser.close()
