import worker from '../dist/server/index.js'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=await(await worker.fetch(new Request('https://test/crm'))).text()
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
const local=new Map(),db=new Map()
const BUCKET={get:async k=>db.get(k),put:async(k,s)=>{db.set(k,{etag:crypto.randomUUID(),json:()=>JSON.parse(s)});return true}}
const fetch=(path,init)=>worker.fetch(new Request('https://test'+path,init),{BUCKET})
function boot(){
 const ctx=vm.createContext({location:{hash:''},fetch,localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},Event,structuredClone,crypto,React:{useEffect(){},createElement:(...args)=>args,useState:x=>[typeof x==='function'?x():x,()=>{}]},console,window:{addEventListener(){},dispatchEvent(){}},setInterval(){},alert:msg=>{throw Error(msg)}})
 const run=s=>vm.runInContext(s,ctx)
 run(scripts[0].slice(scripts[0].indexOf('const modules='))+'\n'+scripts[1]+'\n'+scripts[2].split('ReactDOM.createRoot')[0])
 run("wkRender=()=>{};wkRoot=()=>({});let call=operation=>req('lib/client/api.js').api('/api/state',{method:'POST',body:JSON.stringify({operation})})")
 return run
}
let run=boot()
assert.equal(run("req('lib/client/business.js').workspacePages('admin').slice(0,6).join(',')"),'overview,appointments,sales,tasks,billing,meetings')
const doc={leadId:'one',kind:'invoice',number:'AB',status:'paid',items:[{amount:35000}],paid:35000,internal:'private'}
const docs=[doc,{...doc,leadId:'two'},{...doc,status:'draft'},{...doc,kind:'quotation'}]
const result=run("publishedInvoices('one',"+JSON.stringify(docs)+",{selected:null})")
assert.equal(result.length,2)
assert.equal(result[0].amount,35000)
assert(!('internal' in result[0]))
await run("wkOpen({name:'Sample',id:'one',service:'Website'},"+JSON.stringify(docs)+",null)")
await run("wkActive.announcements=[{text:'Team update',at:new Date().toISOString()}];saveAction(wkActive,'save')")
const record=(await (await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:run('wkActive.token'),action:'read',version:0})})).json()).record
assert.equal(record.announcements[0].text,'Team update')
assert.equal(record.invoices.length,2)
console.log('Sidebar, customer announcement, invoice filtering and saved link passed')
assert.equal(record.invoices[1].pdf.kind,'quotation')
assert(!JSON.stringify(record.invoices).includes('private'))
const read=async()=> (await (await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:run('wkActive.token'),action:'read',version:0})})).json()).record
const changed=[{...doc,number:'AB2',status:'cancelled'}, {...doc,kind:'quotation',number:'Q42',status:'sent'}]
await run("syncBilling('one',"+JSON.stringify(changed)+")")
assert.deepEqual((await read()).invoices.map(x=>x.number),['Q42'])
const res=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:run('wkActive.token'),action:'billing-sync',record:{leadId:'one',invoices:[]}})})
assert.equal(res.status,403)
await run("syncBilling('one',[])")
assert.equal((await read()).invoices.length,0)
for(const name of ['html2canvas','jspdf','portal-pdf']){
 const script=await fetch('/vendor/'+name+'.js')
 assert.equal(script.status,200)
 assert.match(script.headers.get('content-type'),/javascript/)
 new vm.Script(await script.text())
}
console.log('Issued quotes, revoked invoices, staff key enforcement and PDF scripts passed')
const sample={id:'t11',company:'Sunrise',name:'Test User',phone:'0000000000',address:'Demo Street',city:'Pune',state:'MH',gstin:'DemoGST',pan:'DemoPAN',email:'sample@example.com',service:'Website',deal:23000,quote:24000}
const code=html.slice(html.indexOf('function customerBillFields'),html.indexOf('function BillingEditor({ onRemove'))
const fields=vm.runInNewContext(code+';customerBillFields(sample)',{sample})
assert.equal(fields.leadId,sample.id)
assert.equal(fields.clientName,sample.company)
for(const [key,field] of Object.entries({phone:'Phone',email:'Email',address:'Address',city:'City',state:'State',gstin:'Gstin',pan:'Pan'}))assert.equal(fields['client'+field],sample[key])
for(const kind of ['invoice','quotation']){
 const item=vm.runInNewContext(code+';customerBillLine(sample,kind)',{sample,kind,EMPTY_LINE:()=>({qty:1}),isInvoice:v=>v==='invoice'})
 assert.equal(item.name,'Website')
 assert.equal(item.amount,kind==='invoice'?23000:24000)
 assert.equal(item.rate,item.amount)
}
console.log('Linked contact details, service, invoice and quotation amounts passed')
