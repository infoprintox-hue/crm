import worker from '../dist/server/index.js'
import vm from 'node:vm'
import assert from 'node:assert/strict'
let customer
for(let path of ['/','/crm.html']){
let html=await(await worker.fetch(new Request('https://test'+path))).text()
for(let script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)){new vm.Script(script[1]);if(path==='/')customer=script[1]}
}
let ctx={window:{addEventListener(){}},setInterval(){},console}
let p=vm.runInNewContext(customer.replace(/startCustomer\(\)\s*$/,'')+`
let salesperson={id:'12',accessRole:'sales',assignedLeadIds:['id'],name:'A',avatar:'data:image/png;base64,YQ==',phone:'123',email:'demo@example.org',pinHash:'secret'}
window.vlTeamData=()=>({team:[salesperson]})
teamData({id:'id'})
if(assignedId!=='12'||JSON.stringify(publicMember(salesperson,true)).includes('secret')||publicMember(salesperson,false).phone||teamView({members:[publicMember(salesperson,true)]}).includes('tel:123')||!teamView({}).includes('sales@visitinglink.com'))throw Error('team')
if(!wkPage(VL_INITIAL,false).includes('profile'))throw Error('profile')
VL_INITIAL`,ctx)
let token=crypto.randomUUID();p.token=token
let item={version:1,key:crypto.randomUUID(),p}
for(let [index,split,status] of [[0,50,200],[0,60,200],[1,50,200],[1,60,200],[2,50,200],[2,60,200]]){
let req=new Request('https://test/project',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'choose-'+index,record:{split},token,version:1})})
let response=await worker.fetch(req,{BUCKET:{get:async()=>({etag:'a',json:()=>structuredClone(item)}),put:async()=>true}})
assert.equal(response.status,status)
}
console.log('HTML scripts, sales assignment, contact fields and all payment combinations passed')
const amount=vm.runInNewContext(`
window.vlTeamData=()=>({leads:[{id:1,services:{a:'bought',b:'bought'},stage:'Converted'},{id:2,stage:'Converted / Payment Done'},{id:3,stage:'Converted'},{id:4,stage:'Proposal Sent'}]})
salesCount({assignedLeadIds:['1','2','4']})`,ctx)
assert.equal(amount,3)
item.p.members=[{name:'Test',sales:true,role:'Sales Executive',id:'a',phone:'12345',email:'hidden',salesCount:3}]
const env={BUCKET:{get:async()=>({etag:'a',json:()=>structuredClone(item)}),put:async(k,v)=>{item=JSON.parse(v);return true}}}
async function rate(action,n,status){
 const req=new Request('https://test/project',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,record:{salesRating:n},token,version:item.version})})
 const res=await worker.fetch(req,env);assert.equal(res.status,status);return (await res.json()).record
}
const base=structuredClone(item)
async function post(action,record={},status=200,staff=false){
const r=await worker.fetch(new Request('https://test/project',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,action,record,version:action==='read'?0:item.version,key:staff?item.key:''})}),env)
assert.equal(r.status,status,action)
return (await r.json()).record
}
let d=await post('read')
assert.equal(d.packages.length,4)
assert.equal(d.packages[2].price,55000)
assert.equal(d.members[0].phone,undefined)
await post('apply-coupon');assert.equal((await post('choose-0',{split:60,cms:true})).total,24040)
item=structuredClone(base)
await post('rate-sales',{salesRating:5},422)
await post('feedback',{feedback:{sales:5}},422)
await post('choose-3',{split:100},422)
await post('request-enterprise',{meetings:{enterprise:{request:'2026-12-16T12:00'}}})
let staff=await post('read',{},200,true)
staff.packages[3].price=100000;staff.meetings.enterprise.url='https://meet.google.com/abc-defg-hij'
await post('save',staff,200,true)
await post('apply-coupon');assert.equal((await post('choose-3',{split:100})).total,90000)
await post('proof-0',{steps:[{proof:'data:image/png;base64,YQ=='}]},422)
await post('verify-0',{},422)
await post('paid-notice-1',{},422)
const pending=await post('paid-notice-0',{steps:[{paid:true}]})
assert(pending.steps[0].submitted&&!pending.steps[0].paid)
await post('paid-notice-0',{},422)
staff=await post('read',{},200,true);staff.steps[0].paid=true;staff.requirements='A';staff.design={name:'A',data:''};staff.meetings.design=staff.meetings.final=staff.meetings.correction={date:'test'}
await post('save',staff,200,true)
await post('approve');await post('final-approve')
staff=await post('read',{},200,true);staff.delivered=true;await post('save',staff,200,true)
assert.equal((await post('feedback',{feedback:{sales:4,quality:4,designer:5,team:5,comment:'ok'}})).salesRating,4)
console.log('CMS, server totals, custom request, quote, full payment, design, feedback gates passed')
const cards=vm.runInNewContext(`[clientCard(VL_INITIAL),teamView({...VL_INITIAL,members:[]}),teamView({id:'client',members:[publicMember(salesperson,true)]}),teamView({id:'client'})]`,ctx)
assert(cards[0].includes('15 Dec 2026')&&!cards[0].includes('<img'))
assert(cards[1].includes('Rohan Mehta')&&cards[1].includes('4.8')&&!cards[1].includes('Best Sales Person'))
assert(cards[2].includes('>A<')&&cards[2].includes('data:image/png')&&!cards[2].includes('123')&&!cards[2].includes('Rohan Mehta'))
assert(!cards[3].includes('Rohan Mehta'))
console.log('Assigned photo, demo isolation, date and contact checks passed')
const db=new Map()
const bucket={get:async k=>db.get(k),put:async(k,s)=>{db.set(k,{etag:crypto.randomUUID(),json:()=>JSON.parse(s)});return true}}
const group=crypto.randomUUID(),key=crypto.randomUUID()
async function call(token,action,record,version=0,staff=true){
 const r=await worker.fetch(new Request('https://test/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,key:staff?key:'',action,record,version})}),{BUCKET:bucket})
 assert.equal(r.status,200,action)
 return (await r.json()).record
}
const other=crypto.randomUUID()
for(let id of [token,other])await call(id,'save',{...base.p,token:id,sampleGroup:group})
await call(token,'portfolio-write',{group,rev:0,links:[{name:'Sample',url:'https://example.org'}]})
let otherRecord=await call(other,'read',{},0,false)
assert.equal(otherRecord.sampleGroup,undefined)
assert.equal(otherRecord.samples[0].name,'Sample')
assert.equal((await call(other,'choose-0',{split:60,cms:true},1,false)).total,25600)
assert.equal((await call(other,'apply-coupon',{discount:90},2,false)).total,24040)
assert.equal((await call(token,'read',{},0,false)).selected,null)
console.log('Shared links, coupon after selection, private offer isolation passed')
item=structuredClone(base)
const id=item.p.id
await post('review-package',{id},422,true)
await post('choose-0',{split:60})
await post('review-package',{id},403)
await post('review-package',{id:'wrong'},403,true)
await post('review-package',{id},200,true)
assert.equal(item.p.packageReview.total,item.p.total)
assert.ok(!item.p.steps[0].paid)
await post('review-meet',{id,stage:'call',date:'2026-12-20T15:00',url:'https://meet.google.com/abc-defg-hij'},200,true)
assert.equal((await post('read')).meetings.call.date,'2026-12-20T15:00')
await post('paid-notice-0')
await post('review-payment',{id,i:0},403)
await post('review-payment',{id,i:1},422,true)
await post('review-reject',{id,i:0},200,true)
assert.ok(!item.p.steps[0].paid)
await post('review-payment',{id,i:0},200,true)
assert.ok((await post('read')).steps[0].paid)
await post('review-payment',{id,i:0},422,true)
console.log('Sales verification, meeting, isolation, rejection and repeat-payment tests passed')
const renderReceipt=customer.slice(customer.indexOf('function amounts(){'),customer.indexOf('function toggle(i,returnToTop'))
const receiptTest=vm.runInNewContext('(()=>{'+`
return (idx,discount,applied,cms,change)=>{
 ${renderReceipt}
 const p=structuredClone(VL_INITIAL),open=idx,split={},choices=new Map(),cmsFlags={[idx]:cms},admin=false
 p.discount=discount;p.applied=applied
 if(idx===3)p.packages[idx]={tier:"enterprise",name:"Custom Enterprise",price:45000}
 const bill={},button={dataset:{}},radio={}
 const payment={append(){},querySelector:k=>k==='.billDue'?bill:button,querySelectorAll:()=>[radio]}
 amounts()
 if(change){radio.value=change;radio.onchange()}
 return [payment.innerHTML,bill.innerHTML,button.textContent,button.dataset.wk].join(' ')
}
})()`,Object.assign(ctx,{structuredClone}))
for(const [args,expected] of [
 [[0,10,0,false],['Save ₹1,560','₹7,800','₹6,240','₹1,560','choose-0']],
 [[0,10,10,false],['−₹1,560','₹14,040','₹7,020','₹5,616','₹1,404']],
 [[0,10,10,true],['CMS add-on','₹24,040','₹12,020','₹9,616','₹2,404']],
 [[0,0,0,false,60],['₹9,360','₹4,680','₹1,560']],
 [[1,0,0,false,50],['₹17,500','₹14,000','₹3,500','choose-1']],
 [[3,0,0,false],['Full payment','₹45,000','choose-3']]
]){const output=receiptTest(...args);for(const part of expected)assert.ok(output.includes(part),part)}
console.log('Receipt, CMS, savings, instalments and full payment passed')
