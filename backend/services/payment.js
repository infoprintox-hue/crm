import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto'
import {database} from '../db.js'
const reply=(status,error)=>Response.json({error},{status})
export function due(p) {
 const i=p.steps.findIndex(s=>!s.paid)
 if(p.selected==null||i<0||i>2||![50,60,100].includes(p.split)||i&&p.split===100||![true,p.approved,p.finalApproved][i])return null
 const total=Math.round(p.total*100)
 const a=Math.round(total*p.split/100),b=Math.round(total*(90-p.split)/100)
 const amount=[a,b,total-a-b][i]
 return Number.isSafeInteger(amount)&&amount>=100?{i,amount}:null
}
async function razor(path,body){
 const auth=Buffer.from(process.env.RAZORPAY_KEY_ID+':'+process.env.RAZORPAY_KEY_SECRET).toString('base64')
 const res=await fetch('https://api.razorpay.com/v1/payment_links'+path,{method:body?'POST':'GET',headers:{Authorization:'Basic '+auth,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error('Razorpay request failed')
 return res.json()
}
export function matches(link,row){
 return link.id===row.linkId&&link.reference_id===row.reference&&link.status==='paid'&&link.currency==='INR'&&link.amount===row.amount&&link.amount_paid===row.amount
}
async function record(db,row,link){
 if(!matches(link,row))return reply(409,'Payment not confirmed yet. If debited, do not pay again.')
 const store=db.collection('portal_store')
 for(let n=0;n<4;n++){
  const doc=await store.findOne({_id:'work/'+row.token})
  if(!doc)break
  const item=JSON.parse(doc.body),p=item.p,step=p.steps[row.i]
  if(step?.razorpay===link.id)return Response.json({ok:true})
  const current=due(p)
  if(current?.i!==row.i||current.amount!==row.amount)break
  const date=new Date().toISOString()
  Object.assign(step,{submitted:date,razorpay:link.id,receivedPaise:row.amount,rejected:false})
  p.history.push({date,actor:'Razorpay',action:'Received '+link.id+' · awaiting sales verification'})
  item.version++
  if((await store.updateOne({_id:doc._id,etag:doc.etag},{$set:{body:JSON.stringify(item),etag:randomUUID()}})).modifiedCount)return Response.json({ok:true})
 }
 return reply(409,'Payment requires reconciliation by Sales.')
}
export async function POST(request){
 const {token,index,expected,check}=await request.json()
 if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET||!process.env.RAZORPAY_WEBHOOK_SECRET)return reply(503,'Razorpay is not configured. Please contact Sales.')
 if(typeof token!=='string'||!/^[a-f0-9-]{36}$/.test(token))return reply(404,'Invalid project')
 const {db}=await database()
 const doc=await db.collection('portal_store').findOne({_id:'work/'+token})
 if(!doc)return reply(404,'Unknown project')
 const p=JSON.parse(doc.body).p,current=due(p)
 if(!current||index!==current.i||expected!==current.amount||p.steps[index].submitted)return reply(409,'Refresh the project to check your current payment.')
 const links=db.collection('gateway_links'),_id=token+'.'+index
 const row=await links.findOne({_id})
 if(row){
  if(!row.linkId)return reply(409,'Payment link is being prepared. Please check with Sales if this persists.')
  const link=await razor('/'+row.linkId)
  if(link.status==='paid')return record(db,row,link)
  if(['expired','cancelled'].includes(link.status)&&!link.amount_paid)await links.deleteOne({_id,reference:row.reference})
  else if(row.amount!==current.amount||link.amount!==current.amount||link.status!=='created'||link.currency!=='INR')return reply(409,'Please ask Sales to reconcile the previous payment link.')
  else return check?reply(409,'Payment is not confirmed yet. If debited, do not pay again.'):Response.json({url:link.short_url})
 }
 if(check)return reply(409,'No active payment found. Please contact Sales.')
 const reference=randomUUID()
 try{await links.insertOne({_id,token,...current,reference,createdAt:new Date()})}catch(e){if(e.code===11000)return reply(409,'Please refresh.');throw e}
 const link=await razor('',{amount:current.amount,currency:'INR',accept_partial:false,reference_id:reference,description:'Visitinglink - '+['Advance','After design','Final'][index],expire_by:Math.floor(Date.now()/1000)+1800})
 if(!link.id||!link.short_url||link.amount!==current.amount||link.currency!=='INR')throw Error('Payment link mismatch')
 await links.updateOne({_id,reference},{$set:{linkId:link.id}})
 return Response.json({url:link.short_url})
}
export function validSignature(raw,sig,secret){
 return !!secret&&/^[a-f0-9]{64}$/i.test(sig)&&timingSafeEqual(createHmac('sha256',secret).update(raw).digest(),Buffer.from(sig,'hex'))
}
export async function webhook(req){
 const raw=Buffer.from(await req.arrayBuffer())
 if(!validSignature(raw,req.headers.get('x-razorpay-signature')||'',process.env.RAZORPAY_WEBHOOK_SECRET))return reply(401,'Invalid signature')
 const event=JSON.parse(raw)
 if(event.event!=='payment_link.paid')return Response.json({ignored:true})
 const link=event.payload.payment_link.entity
 if(typeof link.id!=='string')return reply(400,'Invalid link')
 const {db}=await database()
 const row=await db.collection('gateway_links').findOne({linkId:link.id})
 return row?record(db,row,link):Response.json({ignored:true})
}
