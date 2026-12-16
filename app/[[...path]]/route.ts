import site from '../../dist/server/index.js'
import {BUCKET} from '../../backend/db.js'
import {staff,local,safePost} from '../../backend/access.js'
export const runtime='nodejs'
export const dynamic='force-dynamic'
const deny=()=>new Response('Staff sign-in required',{status:401,headers:{'WWW-Authenticate':'Basic realm="Visitinglink CRM", charset="UTF-8"','Cache-Control':'no-store'}})
const records:Map<string,any>=(globalThis as any).vlLocal??=new Map()
const memory={
 async get(k){return records.get(k)},
 async put(k,s,{onlyIf}){
  if(onlyIf.etagMatches&&records.get(k)?.etag!==onlyIf.etagMatches||onlyIf.etagDoesNotMatch&&records.has(k))return null
  records.set(k,{etag:crypto.randomUUID(),json:()=>JSON.parse(s)});return true
 }
}
async function run(req:Request){
 const path=new URL(req.url).pathname
 if(path.startsWith('/crm')&&!local(req)&&!staff(req))return deny()
 if(req.method==='POST'){
  if(!safePost(req))return new Response(null,{status:403})
  const data=await req.clone().json()
  if(!local(req)&&!staff(req)&&(path!=='/project'||data.key||data.action==='save'||data.action?.startsWith('review-')))return deny()
 }
 if(!['/','/index.html','/crm','/crm.html','/crm-mobile','/assignments','/task-thread','/project','/sales.webp','/project.webp','/examples.webp','/vendor/jspdf.js','/vendor/html2canvas.js','/vendor/portal-pdf.js'].includes(path))return new Response(null,{status:404})
 return site.fetch(req,{BUCKET:local(req)?memory:BUCKET})
}
export const GET=run
export const POST=run
