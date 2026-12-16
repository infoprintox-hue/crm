const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'cache-control':'no-store'}})
const uuid=/^[0-9a-f-]{36}$/
function update(p,q,a){
 const check=x=>{if(!x)throw Error()}
 const str=x=>{check(typeof x==='string'&&x.trim()&&x.length<=4000);return x}
 const date=new Date().toISOString()
 if(a==='apply-coupon')applyCoupon(p)
 else if(a==='request-enterprise'&&p.selected===null&&p.packages.some(x=>tier(x)==='enterprise'&&!x.price)&&!p.meetings.enterprise?.url){
 const request=str(q.meetings.enterprise.request)
 check(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(request))
 p.meetings.enterprise={...p.meetings.enterprise,request}
 }else if(/^choose-[0-9]+$/.test(a)){
 selectPlan(p,+a.slice(7),q.split,q.cms===true)
 }else if(/^paid-notice-[012]$/.test(a)){
 const i=+a.slice(-1)
 check(p.selected!==null&&(p.split!==100||i===0)&&!p.steps[i].paid&&!p.steps[i].submitted&&[true,p.approved,p.finalApproved][i])
 p.steps[i]={submitted:date,paid:false,method:'UPI QR'}
 }else if(a==='request-intro'&&p.steps[0].paid&&!p.meetings.intro?.date)p.meetings.intro={request:str(q.meetings.intro.request)}
 else if(a==='draft-feedback'&&p.design&&!p.approved)p.draftFeedback=str(q.draftFeedback)
 else if(a==='approve'&&p.design&&p.meetings.design?.date)p.approved=true
 else if(a==='correction'&&(p.steps[1].paid||p.split===100&&p.approved)&&!p.finalApproved&&p.corrections.length<100)p.corrections.push({text:str(q.corrections.at(-1).text),closed:false,date})
 else if(a==='final-approve'&&(p.steps[1].paid||p.split===100&&p.approved)&&p.corrections.every(c=>c.closed)&&p.meetings.final?.date&&p.meetings.correction?.date)p.finalApproved=true
 else if(a==='feedback'&&p.delivered&&!p.feedback){
 let {sales,quality,designer,team,comment}=q.feedback;check([sales,quality,designer,team].every(x=>Number.isInteger(x)&&x>=1&&x<=5));p.salesRating=sales;p.feedback={sales,quality,designer,team,comment:String(comment).slice(0,4000)}
 }else throw Error()
 p.history.push({action:a,actor:'Customer',date});return p
}
async function taskRoom(db,q){
 const {room,key,action,task,text}=q
 if(!uuid.test(room)||!uuid.test(key))return reply({},400)
 const path='threads/'+room
 for(let attempt=0;attempt<3;attempt++){
 const obj=await db.get(path)
 let record=obj?await obj.json():null
 if(action==='sync'){
 if(record&&key!==record.owner)return reply({},403)
 if(!task||!task.name||!Array.isArray(task.members)||task.members.some(m=>!uuid.test(m.key)||!m.name))return reply({},400)
 record={owner:key,task,messages:record?.messages||[]}
 }
 if(!record)return reply({},404)
 const author=key===record.owner?record.task.creator:record.task.members.find(m=>m.key===key)?.name
 if(!author)return reply({},403)
 if(action==='message'){
 if(typeof text!=='string'||!text.trim()||text.length>1500)return reply({},422)
 record.messages.push({by:author,text:text.trim(),at:new Date().toISOString()})
 record.messages=record.messages.slice(-200)
 }
 if(action!=='read'&&!await db.put(path,JSON.stringify(record),{onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}}))continue
 const t=record.task
 return reply({name:t.name,due:t.due,time:t.time,status:t.status,notes:t.notes,author,members:t.members.map(m=>m.name),messages:record.messages})
 }
 return reply({},409)
}

// Each private member link grants only the role assigned by the CRM owner.
async function boardRequest(db,q){
 const {room,key,action}=q
 if(!uuid.test(room)||!uuid.test(key)||!['sync','read','assign'].includes(action))return reply({},400)
 const path='assignment-board/'+room
 const obj=await db.get(path)
 let b=obj?await obj.json():null
 if(!b&&action!=='sync')return reply({},404)
 const owner=!b||b.owner===key
 const person=b?.people.find(m=>m.key===key)
 if(!owner&&!person)return reply({},403)
 const manage=owner||['admin','subadmin','teamlead'].includes(person.role)
 const allowed=(row,ids,people)=>Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(id=>people.some(m=>m.id===id&&(id!=='admin'||row.kind==='Appointments')&&(row.kind==='Tasks'||['sales','admin','subadmin','teamlead'].includes(m.role))))
 if(action==='sync'){
 if(!owner)return reply({},403)
 if((b?.rev||0)!==q.rev)return reply({},409)
 if(!Array.isArray(q.people)||!Array.isArray(q.rows)||q.people.some(m=>!uuid.test(m.key)||!m.name)||q.rows.some(r=>!allowed(r,r.ids,q.people)))return reply({},422)
 b={owner:key,people:q.people,rows:q.rows,rev:q.rev}
 }
 if(action==='assign'){
 if(!manage)return reply({},403)
 if(q.rev!==b.rev)return reply({},409)
 const r=b.rows.find(r=>r.kind===q.kind&&r.id===q.id)
 if(!r||!allowed(r,q.ids,b.people)||(!q.ids.length&&r.kind==='Tasks'))return reply({},422)
 r.ids=q.ids
 }
 if(action!=='read'){
 b.rev++
 if(!await db.put(path,JSON.stringify(b),{onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}}))return reply({},409)
 }
 const rows=b.rows.filter(r=>manage||r.ids.includes(person.id))
 const people=b.people.filter(m=>manage||person.id===m.id||rows.some(r=>r.ids.includes(m.id))).map(({id,name,avatar,role})=>({id,name,avatar,role}))
 return reply({rev:b.rev,manage,name:owner?'Admin':person.name,people,rows:rows.map(({thread,...row})=>({...row,chat:person&&thread?.members?.find(m=>m.id===person.id)?{room:thread.room,key:thread.members.find(m=>m.id===person.id).key}:undefined}))})
}

// Use the fragment as a bearer link. Store the mapping only after a project exists.
async function shareCode(db, token, name){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('customer/'+token))
 const code=btoa(String.fromCharCode(...new Uint8Array(hash,0,12))).replaceAll('+','-').replaceAll('/','_')
 const key='short/'+code
 let row=await db.get(key)
 if(!row){
  const slug=String(name||'').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,10)
  const alias=(slug?slug+'.':'')+code
  if(await db.put(key,JSON.stringify({token,alias}),{onlyIf:{etagDoesNotMatch:'*'}}))return alias
  row=await db.get(key)
 }
 const saved=await row?.json()
 return saved?.token===token?saved.alias:''
}
export default {async fetch(req,env){
 let path=new URL(req.url).pathname
 if(path==='/crm-mobile')return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visitinglink · Mobile CRM</title><style>body{margin:0;background:#f1eff8}iframe{display:block;border:none;margin:auto;width:min(100%,390px);height:100dvh;background:white;box-shadow:0 0 40px #48347710}</style><iframe title="Mobile CRM" src="/crm#leads"></iframe></html>`,{headers:{'content-type':'text/html;charset=utf-8'}})
 if(path==='/assignments'){
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||+req.headers.get('content-length')>6000000)return reply({},400)
 try{return await boardRequest(env.BUCKET,await req.json())}catch{return reply({},422)}
 }
 if(path==='/task-thread'){
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||+req.headers.get('content-length')>200000)return reply({},400)
 try{return await taskRoom(env.BUCKET,await req.json())}catch{return reply({},422)}
 }
 if(path!='/project'){
 let asset=assets[path]||assets[path+'.html'];if(!asset)return new Response('Not found',{status:404})
 return new Response(new Response(Uint8Array.from(atob(asset),c=>c.charCodeAt(0))).body.pipeThrough(new DecompressionStream('gzip')),{headers:{'content-type':path.endsWith('webp')?'image/webp':path.endsWith('.js')?'application/javascript; charset=utf-8':'text/html; charset=utf-8','referrer-policy':'no-referrer','cache-control':'no-cache'}})
 }
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||+req.headers.get('content-length')>8500000)return reply({},400)
 try{
 let {token,key,action,record,version,alias}=await req.json()
 if(alias!==undefined){
  if(action!=='read'||key||typeof alias!=='string'||!/^(?:[a-z0-9]{1,10}\.)?[A-Za-z0-9_-]{16}$/.test(alias))return reply({},404)
  const entry=await env.BUCKET.get('short/'+alias.slice(-16))
  const saved=await entry?.json()
  if(!saved||saved.alias!==alias)return reply({},404)
  token=saved.token
 }
 if(!uuid.test(token))return reply({},404)
 const id='work/'+token,db=env.BUCKET
 let obj=await db.get(id),item=obj?await obj.json():null
 if(!item&&!['portfolio-read','portfolio-write'].includes(action)&&!(action==='save'&&uuid.test(key)))return reply({},404)
 if(key&&item&&key!==item.key)return reply({},403)
 if(item)upgradeSample(item.p)
 const staff=!!key&&uuid.test(key)
 if(action==='billing-sync'){
 if(!staff||!item||record?.leadId!==item.p.id)return reply({},403)
 if(!Array.isArray(record.invoices)||record.invoices.some(d=>d.leadId!==item.p.id||!d.pdf||!d.number))return reply({},422)
 item.p.invoices=record.invoices.map(({leadId,...d})=>d)
 item.version++
 if(!await db.put(id,JSON.stringify(item),{onlyIf:{etagMatches:obj.etag}}))return reply({},409)
 return reply({version:item.version})
 }
 if(action==='portfolio-read'||action==='portfolio-write'){
 if(!staff||!uuid.test(record?.group))return reply({},403)
 const path='samples/'+record.group
 const file=await db.get(path)
 if(action==='portfolio-read')return reply(file?await file.json():{links:[],rev:0})
 const {links,rev}=record
 if(!Array.isArray(links)||links.length>4||links.some(x=>typeof x.name!=='string'||x.name.length>60||!validSample(x.url)))return reply({},400)
 if(rev!==(file?(await file.json()).rev:0))return reply({},409)
 const value={links,rev:rev+1}
 if(!await db.put(path,JSON.stringify(value),{onlyIf:file?{etagMatches:file.etag}:{etagDoesNotMatch:'*'}}))return reply({},409)
 return reply(value)
 }
 if(action==='read'&&version===item.version&&!staff&&!item.p.sampleGroup)return reply({version})
 if(item?.p?.steps)for(const step of item.p.steps)delete step.proof
 if(action!=='read'){
 if(item&&version!==item.version)return reply({},409)
 let p
 if(action.startsWith('review-')){
  if(!staff||!item||record.id!==item.p.id)return reply({},403)
  p=item.p
  const date=new Date().toISOString()
  if(action==='review-meet'){
   const {stage,url,date:when}=record
   if(!['call','intro','enterprise','design','correction','final'].includes(stage)||!/^https:\/\/meet\.google\.com\/[a-z0-9-]+(?:\?[^\s]*)?$/i.test(url)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(when)||!Number.isFinite(Date.parse(when)))return reply({},422)
   p.meetings[stage]={...p.meetings[stage],date:when,url,updated:date}
  }else{
   if(p.selected===null||!p.packages[p.selected])return reply({},422)
   if(action==='review-package')p.packageReview={index:p.selected,total:p.total,date}
   else{
    const i=record.i
    if(![0,1,2].includes(i)||i!==p.steps.findIndex(s=>!s.paid)||(i&&p.split===100)||![true,p.approved,p.finalApproved][i])return reply({},422)
    if(action==='review-payment'){
     p.steps[i]={...p.steps[i],date,paid:true}
     delete p.steps[i].rejected
     if(!i)p.verifiedDay=indiaDate()
    }else if(action==='review-reject'&&p.steps[i].submitted&&!p.steps[i].razorpay)p.steps[i]={paid:false,rejected:true}
    else return reply({},422)
   }
  }
  p.history.push({action,actor:'Sales',date,stage:record.stage??record.i})
 }else p=staff?record:update(item.p,record,action)
 if(staff){
 if(p.steps?.some(s=>s.proof))return reply({},422)
 delete p.samples;delete p.sampleRev
 const rep=x=>x?.members?.find(m=>m.sales)?.id
 if(item&&rep(item.p)===rep(p))p.salesRating=item.p.salesRating
 else delete p.salesRating
 }
 if(p.token!==token||!Number.isFinite(p.discount)||p.discount<0||p.discount>99||!Array.isArray(p.packages)||!p.packages.length)return reply({},400)
 item={key:item?.key||key,p,version:(item?.version||0)+1}
 if(!await db.put(id,JSON.stringify(item),{onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}}))return reply({},409)
 }
 let data={...item.p}
 if(uuid.test(data.sampleGroup)){
 const file=await db.get('samples/'+data.sampleGroup)
 const portfolio=file?await file.json():{links:[],rev:0}
 data.samples=portfolio.links;data.sampleRev=portfolio.rev
 }
 if(!staff){
 delete data.sampleGroup
 data.history=[]
 data.members=(data.members||[]).map(({name,role,avatar,sales,salesCount})=>({name,role,avatar,sales,salesCount}))
 }
 const short=alias||((action==='read'||action==='save')?await shareCode(db,token,data.name).catch(()=>''):'')
 return reply({record:data,version:item.version,short})
 }catch(e){return reply({error:'Unable to process this project.'},422)}
}}
