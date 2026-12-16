import assert from 'node:assert/strict'
import {createHmac,randomBytes} from 'node:crypto'
import {matches,due,validSignature} from '../backend/services/payment.js'
for(const [split,amounts] of [[50,[780000,624000,156000]],[60,[936000,468000,156000]],[100,[1560000]]]){
 const p={total:15600,selected:0,steps:[{},{},{}],split}
 for(const [i,amount] of amounts.entries()){
  if(i)assert.equal(due(p),null)
  if(i===1)p.approved=true
  if(i===2)p.finalApproved=true
  assert.deepEqual(due(p),{i,amount})
  p.steps[i].paid=true
 }
 assert.equal(due(p),null)
}
const row={linkId:'test',reference:'ref',amount:780000}
const link={id:'test',reference_id:'ref',currency:'INR',status:'paid',amount:780000,amount_paid:780000}
assert(matches(link,row))
for(const patch of [{currency:'USD'},{amount:1},{amount_paid:1},{id:'other'},{reference_id:'other'},{status:'created'}])assert(!matches({...link,...patch},row))
const secret=randomBytes(32),raw=JSON.stringify(link),sig=createHmac('sha256',secret).update(raw).digest('hex')
assert(validSignature(raw,sig,secret))
assert(!validSignature(raw+' ',sig,secret))
assert(!validSignature(raw,'',secret))
console.log('Payment amounts, approval gates, references, INR and signatures passed')
