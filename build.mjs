import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
const read=f=>fs.readFileSync('app/'+f,'utf8')
const assets={}
for(let name of ['index.html','crm.html','project.webp','examples.webp','sales.webp']){
 let data=name.endsWith('webp')?fs.readFileSync('app/'+name):read(name).replace('/*finishCSS*/',()=>read('finish.css')).replace('/*owners*/',()=>read('assignments.js')).replace('/*ownersCSS*/',()=>read('assignments.css')).replace('/*catalog*/',()=>read('catalog.js')).replace('/*shared*/',()=>read('shared.js')).replace('/*style*/',()=>read('mobile.css')).replace('/*script*/',()=>read('mobile.js'))
 assets['/'+name]=gzipSync(data).toString('base64')
}
// Share the CRM's exact print template and rounding rules without shipping CRM records to customers.
const crm=read('crm.html')
function slice(start,end){
 const i=crm.indexOf(start),j=crm.indexOf(end,i+start.length)
 if(i<0||j<0)throw Error('Missing billing module boundary '+start)
 return crm.slice(i,j)
}
const pdfRenderer=[
 '(()=>{const exports={};',
 slice('const shortDate = value =>','exports.shortDate = shortDate;'),
 slice('function documentTotals(doc) {','async function sha256(value)'),
 'const business_1={shortDate,documentTotals,uid:()=>""};',
 slice('const loaders = new Map();','\n},\n"components/views/Team.jsx"'),
 'const invoicePdf_1={downloadInvoice};',
 slice('exports.DOCUMENT_TYPES = [','function printBillingDocumentLegacy('),
 'window.portalPDF=doc=>printBillingDocument(doc,{},true);})();'
].join('\n')
new Function(pdfRenderer)
for(const name of ['html2canvas','jspdf','portal-pdf']){
 const source=name==='portal-pdf'?pdfRenderer:read('vendor/'+name+'.js')
 assets['/vendor/'+name+'.js']=gzipSync(source).toString('base64')
}
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js',read('catalog.js')+'\n'+fs.readFileSync('server.mjs','utf8')+'\nconst assets='+JSON.stringify(assets)+';assets["/"]=assets["/index.html"]')

