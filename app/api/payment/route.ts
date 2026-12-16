import {POST as payment} from '../../../backend/services/payment.js'
import {safePost} from '../../../backend/access.js'
export const runtime='nodejs'
export async function POST(req:Request){
 if(!safePost(req))return Response.json({error:'Invalid origin'},{status:403})
 try{return await payment(req)}catch{return Response.json({error:'Payment unavailable. If debited, contact Sales before retrying.'},{status:503})}
}
