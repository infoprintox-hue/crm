import {createHash,timingSafeEqual} from 'node:crypto'
export function staff(request){
 const {ADMIN_USERNAME,ADMIN_PASSWORD}=process.env
 if(!ADMIN_USERNAME||!ADMIN_PASSWORD)return false
 const expected='Basic '+Buffer.from(ADMIN_USERNAME+':'+ADMIN_PASSWORD).toString('base64')
 const hash=s=>createHash('sha256').update(s).digest()
 return timingSafeEqual(hash(expected),hash(request.headers.get('authorization')||''))
}
export function local(request){
 return process.env.NODE_ENV==='development'&&!process.env.ADMIN_PASSWORD&&!process.env.MONGODB_URI&&['localhost','127.0.0.1'].includes(new URL(request.url).hostname)
}
export function safePost(req){
 const origin=req.headers.get('origin')
 return !!origin&&new URL(origin).host===req.headers.get('host')&&req.headers.get('content-type')==='application/json'
}
