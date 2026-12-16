let version=0,editKey='',saved=false
const linkCache=new Map()
function publicLink(p){
 let alias=linkCache.get(p.token)
 try{alias=alias||localStorage.getItem('customerAlias:'+p.token)}catch{}
 return location.origin+'/#'+(alias||'work='+p.token)
}
function rememberAlias(token,alias){
 if(!alias||!token)return
 linkCache.set(token,alias)
 if(editKey)try{localStorage.setItem('customerAlias:'+token,alias)}catch{}
}
async function copyCustomerLink(token,button){
 if(!publicLink({token}).includes('#work='))return vlClipboard(publicLink({token}),button)
 try{
 const response=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,action:'read',version:0})})
 if(response.ok)rememberAlias(token,(await response.json()).short)
 }catch{}
 return vlClipboard(publicLink({token}),button)
}
async function sync(p,action='read'){
 const res=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:p.token,alias:p.alias,key:editKey,version,action,record:action==='read'?undefined:p})})
 if(!res.ok)throw Error(res.status===409?'Project updated. Reopen it to see the latest details.':res.status===404?'Project link unavailable. Please contact Sales.':'Could not save or load this project. Please retry.')
 let data=await res.json();rememberAlias(data.record?.token,data.short);version=data.version;return data.record
}
let people=[],assignedId='',suggested=[]
function teamData(lead){
 const d=window.vlTeamData?.()||{}
 people=(d.team||[]).filter(m=>m.active!==false&&m.name)
 assignedId=people.find(m=>m.accessRole==='sales'&&m.assignedLeadIds?.map(String).includes(String(lead.id)))?.id||''
 suggested=(d.tasks||[]).filter(t=>t.leadId&&t.leadId===lead.id).flatMap(t=>t.assignees||[t.assignee])
}
function photoSrc(src){
 if(src==='/sales.webp')return src;return typeof src==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)?src:''
}
function portrait(m){
 const src=photoSrc(m.avatar)
 return src?'<img class="personPic" src="'+src+'" alt="">':'<span class="personPic">'+wkEsc(m.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())+'</span>'
}
function teamEditor(p){
 const selected=p.members||[]
 const id=assignedId||selected.find(m=>m.sales)?.id||''
 const sales=people.filter(m=>m.accessRole==='sales'||m.role==='Sales Executive')
 const others=people.filter(m=>!sales.includes(m))
 return `<section class="teamEdit"><h3>Project team</h3>
 ${people.length?`<label>Sales contact<select id="contact"><option value="">Unassigned</option>${sales.map(m=>`<option value="${wkEsc(m.id)}" ${id===m.id?'selected':''}>${wkEsc(m.name)}</option>`).join('')}</select></label>
 <div id="contactPreview"></div>
 <p class="wk-muted">Customers see each assigned member’s name, photo, role and the shared email sales@visitinglink.com.</p>
 ${others.map(m=>`<label class="memberRow"><input name="projectMember" type="checkbox" value="${wkEsc(m.id)}" ${(p.members?selected.some(x=>x.id===m.id):suggested.includes(m.id))?'checked':''}>${portrait(m)}<span>${wkEsc(m.name)}<small>${wkEsc(m.role)}</small></span></label>`).join('')}`:'<p>Add staff in CRM → Team, then reopen Start Work to assign them.</p>'}</section>`
}
const salesEmail='sales@visitinglink.com'
function salesCount(m){
 const assigned=new Set((m.assignedLeadIds||[]).map(String)),seen=new Set()
 let count=0
 for(const l of window.vlTeamData?.()?.leads||[]){
 const id=String(l.id)
 if(!assigned.has(id)||seen.has(id))continue
 seen.add(id)
 const sold=Object.values(l.services||{}).filter(s=>s==='bought').length
 const converted=['Converted','Converted / Payment Done'].includes(l.stage)
 count+=sold||(converted?(!l.services&&l.service==='Company Profile + Website'?2:1):0)
 }
 return count
}
function salesCard(m,rating,admin=false){
 const image=m.placeholder?'<img class="personPic" alt="" src="/sales.webp">':portrait(m)
 const count=Number.isInteger(m.salesCount)?m.salesCount:null
 return `<div class="salesCard">
 ${image}
 <div class="repIdentity"><strong>${wkEsc(m.name)}</strong><span>Sales Executive</span><span>Visitinglink${m.placeholder?' · Demo':''}</span>
 ${count!==null?'<small>'+count.toLocaleString('en-IN')+(count===1?' sale':' sales')+'</small>':''}</div>
 <div class="repScore"><small>Avg. rating</small><b><span>★</span> 4.8</b>
 <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.9" stroke-linecap="round" aria-hidden="true"><path d="M24 2.5 C40 2.5 45.5 7 45.5 24 S40 45.5 24 45.5 2.5 41 2.5 24 8 2.5 24 2.5Z"/><g><path d="M16.5 18.5v6M31.5 18.5v6"/></g></svg></div>
 <a href="mailto:${salesEmail}">${salesEmail}</a>
 ${admin&&rating?'<small>Customer rating · '+rating+'/5</small>':''}</div>`
}
function publicMember(m,sales){
 return {id:m.id,name:m.name,role:m.role||m.department||'Team member',avatar:photoSrc(m.avatar),sales,...(sales?{salesCount:salesCount(m)}:{})}
}
function teamRow(m){
 const image=m.placeholder?'<img class="personPic" alt="" src="/sales.webp">':portrait(m)
 return `<div class="person">${image}<div><strong>${wkEsc(m.name)}</strong>${m.role?'<small>'+wkEsc(m.role)+'</small>':''}<a href="mailto:${salesEmail}">${salesEmail}</a></div></div>`
}
function teamView(p){
 const list=p.members||[],sales=list.find(x=>x.sales)||(['demo-vl-lead','standalone-v5'].includes(p.id)?{name:'Rohan Mehta',placeholder:true}:null),others=list.filter(x=>!x.sales)
 return `<section class="people">${sales?salesCard(sales,p.salesRating):'<a href="mailto:'+salesEmail+'">'+salesEmail+'</a>'}${others.length?'<details open><summary>Project team ('+others.length+')</summary>'+others.map(teamRow).join('')+'</details>':''}</section>`
}
function readTeam(p){
 const select=document.getElementById('contact')
 if(!select)return
 const selected=[...document.querySelectorAll('[name="projectMember"]:checked')].map(x=>x.value)
 const sales=people.find(x=>x.id===select.value)
 if(p.members?.find(m=>m.sales)?.id!==sales?.id)delete p.salesRating
 p.members=[...(sales?[publicMember(sales,true)]:[]),...people.filter(m=>selected.includes(m.id)).map(m=>publicMember(m,false))]
}

function salesBrief(lead){
 const fields=[...(lead.formFields||[]),...(lead.metaAllFields||[]),...Object.entries(lead.metaAnswers||{}).map(([key,value])=>({key,value}))]
 const brief=fields.filter(f=>/^(project details|project type|website type|website requirements?|requirements?|pages|number of pages|features|services? required)$/i.test(String(f.label||f.key).replace(/_/g,' ').replace(/[?:*]+$/,'').trim())).map(f=>String(f.value||f.displayValue||'').trim()).filter(v=>v&&!/@|(?:\d[\s-]*){8}|https?:|location|address|city:/i.test(v))
 return [...new Set(brief)].join(' · ')||(lead.id==='demo-vl-lead'?'A responsive business website with a contact form.':'')
}
async function wkOpen(lead,docs,callback,billing){
 if(typeof matchMedia==='function'&&matchMedia('(max-width: 760px), (max-width: 980px) and (pointer: coarse)').matches){alert('Open Start Work on a desktop to edit this project.');return}
 teamData(lead)
 const bill=(docs||[]).find(d=>d.leadId===lead.id&&['invoice','sales_invoice'].includes(d.kind))
 let total=bill?req('lib/client/business.js').documentTotals(bill).grand:Number(lead.quote||lead.deal||0)
 let ref=JSON.parse(localStorage.getItem('start:'+lead.id)||'null')
 version=0;editKey=ref?.key||crypto.randomUUID();wkCallback=callback;wkMode='admin'
 try{
 if(ref){
 wkActive=await sync(ref)
 if(wkActive.selected!==null&&callback)await callback(wkActive)
 }else{
 wkActive=wkNew(lead,bill,total||10000)
 wkActive.packages=vlPackagesFor(wkActive.service,total)
 wkActive.discussion=salesBrief(lead);wkActive.logo=photoSrc(lead.clientLogo)
 wkActive.token=crypto.randomUUID()
 }
 wkActive.invoices=publishedInvoices(lead.id,docs||[],wkActive)
 if(!wkActive.conversationDay)wkActive.conversationDay=leadDate(vlLeadTime(lead))||wkActive.createdDay||indiaDate()
 await loadSamples(wkActive);prepare(wkActive);wkRender();wkRoot().scrollTop=0
 }catch(e){alert(e.message)}
}
async function startCustomer(){
 let hash=location.hash
 if(!hash){location.replace("/crm");return}
 if(hash==='#sales'){location.replace('/crm.html#sales');return}
 try{
 if(hash.startsWith('#work=')||/^#(?:[a-z0-9]{1,10}\.)?[A-Za-z0-9_-]{16}$/.test(hash)){
 wkActive=await sync(hash.startsWith('#work=')?{token:hash.slice(6)}:{alias:hash.slice(1)})
 if(hash.startsWith('#work=')&&linkCache.has(wkActive.token))history.replaceState(null,'',location.pathname+location.search+'#'+linkCache.get(wkActive.token))
 }
 else throw Error('Please open your project link from Sales.')
 if(!hash&&new URLSearchParams(location.search).get('review')==='feedback'){
 const demo=structuredClone(VL_INITIAL)
 upgradeSample(demo);selectPlan(demo,0,60,false)
 Object.assign(demo,{reviewDemo:true,steps:[{paid:true},{paid:true},{paid:true}],requirements:'Website design',approved:true,finalApproved:true,delivered:true})
 wkActive=demo
 }else if(!hash&&new URLSearchParams(location.search).get('review')==='invoices'){
 const demo=structuredClone(VL_INITIAL);upgradeSample(demo)
 demo.billDemo=true
 demo.invoices=['invoice','quotation'].map((kind,i)=>{
 const amount=i?35000:15600,number=i?'DEMO-Q-001':'DEMO-INV-001',date='2026-12-15'
 const pdf={kind,title:'SAMPLE · '+billNames[kind],number,date,clientName:demo.company,seller:{name:'Visitinglink Demo',email:salesEmail,phone:''},items:[{name:i?'Business Website':'Startup Website',qty:1,rate:amount,amount}],termRows:[{text:'Demonstration only. No payment due.'}]}
 return {kind,number,date,amount,paid:i?0:amount,pdf}
 })
 wkActive=demo
 }else upgradeSample(wkActive);wkMode='public';wkRender()
 }catch(e){wkRoot().textContent=e.message}
 window.onhashchange=()=>location.reload()
}
async function saveAction(p,a){
 if(!p.token&&(p.reviewDemo||p.billDemo))return
 if(!p.token){localStorage.setItem('sample-v6',JSON.stringify(p));return}
 if(editKey){
 localStorage.setItem('pending:'+p.id,JSON.stringify({key:editKey,token:p.token}))
 }
 wkActive=await sync(p,a)
 if(editKey){
 localStorage.setItem('start:'+p.id,localStorage.getItem('pending:'+p.id));localStorage.removeItem('pending:'+p.id);window.dispatchEvent?.(new Event('vl-project-saved'))
 }
 saved=true
}
function leadDate(value){
 if(!value||!Number.isFinite(new Date(value).getTime()))return ''
 return new Date(new Date(value).getTime()+19800000).toISOString().slice(0,10)
}
function conversationDay(p){
 return p.conversationDay||(['demo-vl-lead','standalone-v5'].includes(p.id)?'2026-12-15':p.createdDay||'')
}
function clientCard(p){
 const date=conversationDay(p)
 const when=date?new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}):''
 return `<section class="profile">
 <div class="clientInfo"><h1>${wkEsc(p.name)}</h1>${p.company?'<p>'+wkEsc(p.company)+'</p>':''}</div>
 ${when?'<div class="firstContact"><small>Conversation started</small><time datetime="'+wkEsc(date)+'">'+wkEsc(when)+'</time></div>':''}
 <div class="clientProject">${wkEsc(p.service==='Website'?'Website design':p.service)}${p.discount?'<span>'+p.discount+'% discount '+(couponUsed(p)?'applied':'available')+'</span>':''}</div></section>`
}
function guideContent(p,i){
 const pay=[2,5,8].indexOf(i),m=p.meetings.enterprise
 if(p.feedback)return ['Feedback received','Thank you, '+wkEsc(p.name.split(' ')[0])+'!','Your project is complete. Your final files are available in Delivery.']
 if(pay>=0){
 const s=p.steps[pay],amount=wkMoney(wkAmounts(p)[pay]),part=milestone(p.split,pay)
 if(s.submitted&&!s.paid)return [part,'Payment under review','Sales will check your '+amount+' payment. You don’t need to pay again.']
 if(s.rejected)return [part,'Payment not found · Check with Sales','If your account was debited, contact Sales before paying again.']
 return [part,'Pay '+amount+' '+(p.split===100?'in full':['to start','for the next stage','for delivery'][pay]),'Sales will confirm your payment before the next step opens.']
 }
 const custom=p.packages.find(x=>tier(x)==='enterprise')
 if(i===1&&m?.request&&!custom?.price)return ['Meeting requested',m.url?'Join your Google Meet':'Waiting for Sales','Open Custom Enterprise for your meeting details. Your quote will appear there after the call.']
 if(i===1&&custom?.price)return ['Quote ready','Review your custom quote','Check the agreed scope and full payment amount under Custom Enterprise.']
 if(i===4&&p.draftFeedback&&!p.approved)return ['Changes requested','Review the revised draft','Check the latest file with your designer before approving it.']
 return ({
 0:['Getting started','Discuss your project','Tell Sales what you need, your deadline and preferred style.'],
 1:[p.discussion?'Discussion complete':'Your proposal','Choose your package','Compare features, check your total and choose how to pay.'],
 3:['Payment verified','Prepare your files','Gather your logo, text, images and references. Share them with your designer.'],
 4:['Requirements confirmed',p.design?'Check your first draft':'Your draft is in progress','Review the draft with your designer. Approve it or request changes.'],
 6:[p.split===100?'Design approved':'Second payment verified','List your corrections','Mention the page and the exact change. Add each correction separately.'],
 7:['Corrections reviewed','Review the final design','Confirm the changes with your designer before final approval.'],
 9:[p.delivered?'Files delivered':p.split===100?'Final design approved':'Final payment verified',p.delivered?'Download your files':'Get ready for delivery','Your team will share the final files here. Save a copy for your records.'],
 10:['Delivery complete','Share your feedback','Download your files in Delivery, then rate your sales and design experience.']
 })[i]
}

function scheduleUI(el,p,stages,admin){
 const paidInFull=p.split===100
 const labels=['Discussion','Package',paidInFull?'Payment':'Advance','Requirements','Design review','Second payment','Corrections','Approval','Final payment','Delivery','Feedback']
 const rules=['Discuss your goals and scope with Sales.','Review features and choose a package.','Choose a priced package and confirm the payment plan.','Sales verifies your first payment. Share your content and project requirements.','Requirements must be confirmed. Review the draft with your designer.','Approve the design to open the second payment.','Complete the design review and any payment due before requesting changes.','Resolve all changes and schedule both review meetings before approval.','Approve the final design before paying the remaining 10%.','Complete final approval and all payments. Your team will release the files.','Receive the final files, then rate your project and sales experience.']
 const rows=stages.map((s,i)=>({s,i,label:labels[i],done:s.querySelector('.wk-chip').classList.contains('done'),lock:s.querySelector('.wk-chip').textContent==='Locked'})).filter(r=>!paidInFull||![5,8].includes(r.i))
 const current=p.selected===null?1:(p.steps[1].paid||p.split===100&&p.approved)&&p.meetings.correction?.date&&!p.finalApproved&&p.corrections.every(c=>c.closed)?7:(rows.find(r=>r.i>1&&!r.done)?.i??10)
 const nav=document.createElement('section');nav.className='timeline'
 nav.innerHTML=`<div class="wk-row"><h3>Project timeline</h3><div class="period"></div></div><div class="track" aria-label="Project steps"></div><button id="more" aria-expanded="false">All steps ⌄</button><div class="all" hidden></div><div class="explain" hidden></div>`
 stages[0].before(nav)
 const guide=document.createElement('section')
 guide.className='nextGuide'
 guide.setAttribute('aria-live','polite')
 nav.after(guide)
 const [last,title,tip]=guideContent(p,current)
 const seq=rows.findIndex(r=>r.i===current)+1
 nav.dataset.seq=seq;nav.dataset.current=current
 guide.innerHTML=`<div><span>${last}</span><strong>${title}</strong><p>${tip}</p></div><div class="stepDisc" style="--part:${seq/rows.length*360}deg"><b>${p.feedback?'✓':String(seq).padStart(2,'0')}</b><small>of ${rows.length}</small></div>`
 if(admin)guide.hidden=true
 if(p.discussion&&!admin){const b=document.createElement('p');b.className='projectBrief';b.textContent=p.discussion;el.querySelector('.profile').append(b)}
 const track=nav.querySelector('.track'),all=nav.querySelector('.all'),more=nav.querySelector('#more'),hint=nav.querySelector('.explain')
 const lock='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>'
 function expand(v){all.hidden=!v;more.setAttribute('aria-expanded',String(v));more.textContent=v?'Close ⌃':'All steps ⌄'}
 more.onclick=()=>{expand(all.hidden);hint.hidden=true}
 let view=current
 function show(i){
 guide.hidden=admin||i!==current
 view=i;stages.forEach((s,k)=>s.hidden=i!==k)
 nav.querySelectorAll('[data-step]').forEach(b=>b.classList.toggle('active',+b.dataset.step===i))
 }
 show(current)
 return function render(x,plan=p.selected===null?null:p.split,price=p.total){
 const days=duration(p,x),base=p.startDate||p.verifiedDay||p.createdDay||indiaDate()
 const date=d=>new Date(Date.parse(base+'T00:00:00Z')+86400000*d).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
 const offsets=[0,0,0,0,Math.floor((days-1)*.5),Math.floor((days-1)*.5),Math.floor((days-1)*.7),Math.max(1,days-2),days-1,days-1,days-1]
 nav.querySelector('.period').textContent=(p.startDate||p.verifiedDay?'Planned':'Estimated')+' '+(date(0).slice(-3)===date(days-1).slice(-3)?date(0).split(' ')[0]:date(0))+'–'+date(days-1)+' · '+days+' days'
 track.replaceChildren();all.replaceChildren();hint.hidden=true
 rows.forEach(({i,label,done,lock:closed},j)=>{
 const dt=date(offsets[i])
 const k=[2,5,8].indexOf(i)
 const due=k>=0&&plan&&!(plan===100&&k)
 if(due)label=milestone(plan,k)
 const detail=due?wkMoney(wkAmounts({split:plan,total:price})[k])+' · ':''
 
 for(const container of [track,all]){
 const b=document.createElement('button')
 b.dataset.step=i;b.className=(done?'done ':'')+(view===i?'active ':'')+(closed?'future':'')
 b.setAttribute('aria-label',label+', '+detail+dt+(closed?', show requirements':''))
 b.innerHTML='<i>'+(done?'✓':j+1)+'</i><span>'+label+'</span><time>'+dt+'</time>'+(container===all?'<small>'+(closed?lock:done?'Done':i===current?'Current':'Open')+'</small>':closed?'<em>'+lock+'</em>':'')
 b.onclick=()=>{
 if(closed){
 const same=!hint.hidden&&hint.dataset.step===String(i)
 hint.hidden=same;hint.dataset.step=i
 if(!same){
 hint.innerHTML='<strong>Step '+(j+1)+' · '+label+' · '+dt+'</strong><p>'+detail+rules[i]+'</p>'
 if(container===all)b.after(hint);else track.after(hint)
 hint.scrollIntoView({block:'nearest'})
 }
 return
 }
 hint.hidden=true;expand(false);show(i)
 const t=track.querySelector('[data-step="'+i+'"]')
 track.scrollTo({left:t.offsetLeft-track.clientWidth/2+t.offsetWidth/2,behavior:'smooth'})
 }
 container.append(b)
 }
 })
 const focus=track.querySelector('[data-step="'+view+'"]')
 if(focus)track.scrollLeft=focus.offsetLeft-focus.offsetWidth
 }
}
function enterprisePanel(p,x,admin){
 const m=p.meetings.enterprise||{}
 const url=m.url&&/^https:\/\/meet\.google\.com\/[a-z0-9-]+(?:\?[^\s]*)?$/i.test(m.url)?m.url:''
 return `<section class="consult"><h4>Scope discussion</h4>
 ${m.date?'<p>'+wkEsc(m.date.replace('T',' '))+' IST</p>':''}
 ${url?'<a class="meet" href="'+wkEsc(url)+'" target="_blank" rel="noopener noreferrer">Join Google Meet ↗</a>':''}
 ${x.price?'<p>Quote ready · '+wkMoney(x.price)+' before discount</p>':admin?'<p>Save your meeting and quote in Start Work.</p>':m.request?'<p>Requested · '+wkEsc(m.request.replace('T',' '))+' IST</p>'+(url?'':'<button disabled>Join Google Meet</button><small>Sales will activate this button when your meeting is scheduled.</small>'):!url&&p.selected===null?'<label>Preferred time (IST)<input type="datetime-local" id="request-enterprise"></label>'+wkBtn('request-enterprise','Request Google Meet'):''}
 ${!admin&&(m.request||url)?'<button type="button" class="reloadOffer">↻ Refresh meeting & quote</button>':''}
 ${!admin&&p.selected===null&&x.price?'<p>Your payment link is ready. Continue below to pay.</p>':''}
 ${!x.price?'<p>Sales will post your quote here after the discussion.</p>':''}</section>`
}
function scheduleEditor(p){
 const m=p.meetings.enterprise||{},custom=p.packages.find(x=>tier(x)==='enterprise')
 return `<label>Conversation started (IST)<input type="date" id="conversationDay" value="${wkEsc(conversationDay(p))}"></label><label>Planned start date (IST)<input id="planDate" type="date" value="${wkEsc(p.startDate||'')}"></label>
 <label>Calendar days<select id="planDays"><option value="">Use package timeline</option>${Array.from({length:10},(_,i)=>'<option '+(p.days===i+1?'selected':'')+'>'+(i+1)+'</option>').join('')}</select></label>
 ${custom&&p.selected===null?`<section class="consult"><h3>Custom Enterprise</h3>
 ${m.request?'<p>Requested · '+wkEsc(m.request.replace('T',' '))+' IST</p>':''}
 <label>Google Meet time (IST)<input id="consultDate" type="datetime-local" value="${wkEsc(m.date||'')}"></label>
 <label>Google Meet link<input id="consultLink" type="url" placeholder="https://meet.google.com/…" value="${wkEsc(m.url||'')}"></label>
 <label>Quote after discussion (₹)<input id="customPrice" type="number" min="1" placeholder="Leave blank until agreed" value="${custom.price||''}"></label>
 <label>Agreed scope<textarea id="customDetail">${wkEsc(custom.detail)}</textarea></label></section>`:''}
 <p>Razorpay · Amount calculated from the current instalment</p>`
}
function saveSchedule(p){
 p.conversationDay=wkVal('conversationDay')||conversationDay(p)
 p.startDate=wkVal('planDate');p.days=+wkVal('planDays')||null

 const x=p.packages.find(x=>tier(x)==='enterprise')
 if(!x||p.selected!==null)return
 const date=wkVal('consultDate'),url=wkVal('consultLink')
 if(url&&!/^https:\/\/meet\.google\.com\/[a-z0-9-]+(?:\?[^\s]*)?$/i.test(url))throw Error('Enter a Google Meet link.')
 p.meetings.enterprise={...p.meetings.enterprise,date,url}
 x.price=+wkVal('customPrice');x.detail=wkVal('customDetail')
 if(!x.detail||wkVal('customPrice')&&!(x.price>0&&x.price<1e9))throw Error('Check the enterprise quote and scope.')
}
const billNames={invoice:'Invoice',sales_invoice:'Sales Invoice',quotation:'Quotation',estimate:'Estimate',proforma:'Proforma Invoice'}
function isPublished(d){
 return Object.hasOwn(billNames,d.kind)&&d.number&&['sent','accepted','issued','partial','paid','unpaid','overdue','active','partially paid','final','approved'].includes(String(d.status).toLowerCase())
}
function printableFields(doc){
 const pick=(x,keys)=>Object.fromEntries(keys.split(' ').filter(k=>['string','number','boolean'].includes(typeof x?.[k])).map(k=>[k,x[k]]))
 const pdf=pick(doc,'number date title kind clientAddress clientCity clientState clientName clientGstin clientPan poNumber notes additionalInfo showAmountWords bankEnabled upiEnabled discount gstMode gstRate terms')
 pdf.seller=pick(doc.seller,'name address country state gstin pan email phone')
 const image=value=>/^data:image\/(png|jpe?g|webp);base64,/i.test(value||'')?value:''
 pdf.seller.logo=image(doc.seller?.logo)
 pdf.signature=image(doc.signature)
 if(doc.bankEnabled!==false&&doc.bankAccount?.bankName)pdf.bankAccount=pick(doc.bankAccount,'accountName accountNumber ifsc bankName')
 if(doc.upiEnabled)pdf.upiId=doc.upiId
 pdf.printSettings=pick(doc.printSettings,'marginTop marginBottom marginLeft marginRight')
 for(const [key,fields] of Object.entries({items:'name details qty rate amount',additionalCharges:'label amount',termRows:'text group',customFields:'label value'})){
 pdf[key]=(doc[key]||[]).map(row=>pick(row,fields))
 }
 return pdf
}
function publishedInvoices(id,documents,p){
 return documents.filter(d=>id&&d.leadId===id&&isPublished(d)).map(d=>({
 number:String(d.number),kind:d.kind,date:String(d.date||''),amount:req('lib/client/business.js').documentTotals(d).grand,paid:Number(d.paid)||0,pdf:printableFields(d)
 }))
}
async function syncBilling(id,documents){
 const ref=JSON.parse(localStorage.getItem('start:'+id)||'null')
 if(!ref?.token||!ref.key)return false
 const invoices=publishedInvoices(id,documents).map(d=>({...d,leadId:id}))
 const response=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'billing-sync',token:ref.token,key:ref.key,record:{leadId:id,invoices}})})
 if(!response.ok)throw Error('Sync failed')
 return true
}
function customerMessages(p){
 const list=p.announcements||[]
 return list.length?list.slice().reverse().map(m=>'<div class="updateLine"><time>'+wkEsc(new Date(m.at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}))+' IST</time><p>'+wkEsc(m.text)+'</p></div>').join(''):'<p class="wk-muted">No team announcements yet.</p>'
}
function invoiceList(p){
 const list=p.invoices||[]
 const offers=['quotation','estimate','proforma']
 const money=n=>Number(n).toLocaleString('en-IN',{style:'currency',currency:'INR'})
 const rows=list.map((d,i)=>{
 const offer=offers.includes(d.kind)
 const fields=offer?[['Quoted amount',d.amount]]:[['Amount',d.amount],['Paid',d.paid],['Balance',Math.max(0,d.amount-d.paid)]]
 return '<div class="invoiceRow"><div><small>'+wkEsc(billNames[d.kind]||'Invoice')+'</small><strong>'+wkEsc(d.number)+'</strong><small>'+wkEsc(d.date)+'</small></div><div class="billFigures">'+fields.map(([label,value])=>'<div><small>'+label+'</small><b>'+money(value)+'</b></div>').join('')+'</div>'+(d.pdf?'<button class="primary" data-pdf="'+i+'">↓ Download PDF</button>':'<small>Awaiting PDF from Sales</small>')+'</div>'
 }).join('')
 const paid=p.steps.reduce((sum,x,i)=>sum+(x.paid?wkAmounts(p)[i]:0),0)
 return (rows||'<p class="wk-muted">No invoices or quotations have been issued yet.</p>')+(p.selected===null?'':'<div class="wk-note">Project total · '+money(p.total)+'　 Verified · '+money(paid)+'　 Balance · '+money(Math.max(0,p.total-paid))+'</div>')
}
async function downloadCustomerPDF(button,p){
 const doc=p.invoices?.[+button.dataset.pdf]?.pdf
 if(!doc)return
 button.disabled=true;button.textContent='Preparing PDF…'
 try{
 if(wkStandalone){
 if(!window.portalPDF)await new Promise((resolve,reject)=>{
 const script=document.createElement('script');script.src='/vendor/portal-pdf.js';script.onload=resolve;script.onerror=reject;document.head.appendChild(script)
 })
 await window.portalPDF(doc)
 }else await req('components/views/Billing.jsx').printBillingDocument(doc,{},true)
 }catch{alert('Could not prepare the PDF. Please try again.')}
 finally{button.disabled=false;button.textContent='↓ Download PDF'}
}
function header(p,admin){
 const link=admin&&version?publicLink(p):''
 return `<div class="wk-wrap"><header>${wkLogo}</header>
 ${clientCard(p)}
 ${!admin?teamView(p):''}
 ${admin?`<section class="wk-card editor"><div class="wk-row"><h3>Start Work</h3>${wkBtn('close','Back to CRM')}</div>
 ${link?vlProjectLinks(p):''}
 <label>Customer name<input id="customer" value="${wkEsc(p.name)}"></label><label>Company<input id="company" value="${wkEsc(p.company)}"></label>
 ${teamEditor(p)}<label>Business logo (optional)<input id="brandLogo" type="file" accept="image/jpeg,image/webp,image/png"></label>${p.logo?'<label class="removeLogo"><input id="removeLogo" type="checkbox"> Remove saved logo</label>':''}
 ${sampleEditor(p)}${scheduleEditor(p)}<label>Project<input id="service" list="serviceOptions" value="${wkEsc(p.service)}" ${p.selected!==null?'readonly':''}><datalist id="serviceOptions">${req('lib/services.js').products.map(n=>'<option value="'+wkEsc(n)+'"></option>').join('')}</datalist></label>
 ${p.selected===null?'<button id="useCatalog" type="button">Load current packages for this category</button>':''}
 <div class="teamNews"><label>Announcement for this customer<textarea id="customerUpdate" rows="2" maxlength="1200" placeholder="Write an update. Save changes to publish it on this link."></textarea></label><small>Visible to anyone with this customer link.</small>${p.announcements?.length?'<details><summary>Previous updates</summary>'+customerMessages(p)+'</details>':''}</div>
 <label>Project brief · visible to customer<textarea id="discussion">${wkEsc(p.discussion)}</textarea></label>
 ${couponOpen(p)?`<label>Customer coupon (%)<input type="number" id="discount" min="0" max="99" value="${p.discount}" required></label>`:""}
 ${p.selected===null?`<details><summary>Edit packages</summary>${p.packages.map((x,i)=>tier(x)==='enterprise'?'':`<label>Package ${i+1}<input id="name${i}" value="${wkEsc(x.name)}"></label><label>Price (₹)<input id="price${i}" type="number" value="${x.price}"></label><label>Details<textarea id="detail${i}">${wkEsc(x.detail)}</textarea></label>`).join('')}</details>`:'<p>Price locked after selection</p>'}
 ${wkBtn('save',link?'Save changes':'Save & create customer link',true)}
</section>`:''}
 <p id="wk-error" role="status">${saved&&admin?'Saved successfully':''}</p>`
}
function v5Layout(el,p=wkActive,admin=wkMode==='admin'){
 const stages=[...el.querySelectorAll('.wk-stage')]
 
 if(!admin&&p.selected!==null&&couponOpen(p))stages[2].querySelector('.wk-row').insertAdjacentHTML('afterend',couponUI(p))
 if(wkStandalone)el.addEventListener('click',checkOffer)
 const preview=el.querySelector('#customerPreview')
 if(preview)preview.onclick=()=>vlPreview(p.token)
 const useCatalog=el.querySelector('#useCatalog')
 if(useCatalog)useCatalog.onclick=()=>{
 const category=wkVal('service')
 if(!category||!req('lib/services.js').products.includes(category))return wkError('Choose a project category first.')
 const packages=vlPackagesFor(category,p.packages[0]?.price)
 if(!confirm('Replace the packages in this form with the current '+category+' packages? Save to update the customer link.'))return
 const inputs=[...el.querySelectorAll('.editor input,.editor textarea,.editor select')].filter(x=>x.id&&!/^(name|detail|price)\d+$|^custom(Detail|Price)$/.test(x.id))
 p.service=category;p.packages=packages
 wkRender()
 for(const input of inputs){
 const replacement=document.getElementById(input.id)
 if(!replacement)continue
 if(input.type==='file')replacement.files=input.files
 else {replacement.value=input.value;replacement.checked=input.checked}
 }
 el.querySelector('#contact')?.onchange()
 el.querySelector('#useCatalog')?.scrollIntoView({block:'center'})
 }
 const contact=el.querySelector('#contact')
 if(contact){contact.onchange=()=>{const m=people.find(m=>m.id===contact.value);el.querySelector('#contactPreview').innerHTML=m?salesCard(publicMember(m,true),p.members?.find(x=>x.sales)?.id===m.id?p.salesRating:null,true):''};contact.onchange()}
 const renderSchedule=scheduleUI(el,p,stages,admin)
 renderSchedule()
 const stage=stages[1],packs=stage.querySelector('.wk-packages')
 stage.querySelector(':scope > .wk-muted')?.remove()
 const split=stage.querySelector('#split')
 if(split)split.closest('.wk-controls').remove()
 const photo=(i,large=false)=>`<span class="example shot${i} ${large?'wide':''}" aria-hidden="true"><img src="/examples.webp" alt=""></span>`
 const ticks=(items,extra=false)=>'<ul class="ticks'+(extra?' extraCost':'')+'">'+items.map(text=>'<li>'+wkEsc(text)+'</li>').join('')+'</ul>'
 const scopes={startup:startupScope,business:businessScope,brand:brandScope,enterprise:enterpriseScope}
 const details=x=>(x.scope||scopes[tier(x)]||[]).map(([title,items])=>'<section><h4>'+wkEsc(title)+'</h4>'+ticks(items,/separately|Not included/i.test(title))+'</section>').join('')
 const standard=[startupPackage.detail,'Responsive business pages with an enquiry form.','Custom design, additional pages and advanced enquiry forms.']
 stage.querySelector('.wk-title h3').textContent=p.selected===null?'Website packages':'Your package';if(!p.packages.some(x=>tier(x)==='startup'))stage.querySelector('.wk-title h3').textContent='Your proposal'
 const cmsFlags=p.packages.map((x,i)=>p.selected===i&&!!p.cms)
 function price(x,i){
 if(!x.price)return 'Get quote'
 return (couponUsed(p)?'<s>'+wkMoney(x.price+(cmsFlags[i]?10000:0))+'</s>':'')+wkMoney(netPrice(p,i,cmsFlags[i]))
 }
 packs.innerHTML=p.packages.map((x,i)=>{
 const k=tier(x),shot=['startup','business','brand'].indexOf(k)
 const text=x.tagline!==undefined?wkEsc(x.tagline):{startup:'5–7 pages · CMS optional',business:'CMS · 1 year AMC',brand:'20 pages · CMS + CRM',enterprise:'Scope & pricing by Meet'}[k]||'View details'
 const pic=k==='proposal'?'<span class="customIcon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5"/></svg></span>':shot<0?'<span class="customIcon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 5h13v14H3zM16 10l6-4v12l-6-4z"/></svg></span>':photo(shot)
 return `<article><button type="button" class="option" aria-expanded="false" aria-controls="scope-${i}">${pic}<span class="planName">${wkEsc(x.name)}<small>${p.selected===i?'Selected package':text}</small></span><span class="price">${price(x,i)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button>
 <div id="scope-${i}" class="scope" hidden>
 ${details(x)}
 ${x.scope||!standard.includes(x.detail)?'<p class="scopeNote">'+wkEsc(x.detail)+'</p>':''}
 ${k==='startup'?`<div class="cmsBox"><label><input class="cmsCheck" type="checkbox" ${cmsFlags[i]?'checked':''} ${admin||p.selected!==null?'disabled':''}>Add CMS <small>Optional</small><b>+ ₹10,000</b></label><p>Manage your website from one dashboard, without calling a developer for routine changes.</p>${ticks(['Edit page text','Replace images','Update menus','Add service pages','Save drafts','Publish updates'])}<small>New layouts and custom features are quoted separately.</small></div>`:''}
 ${['business','brand'].includes(k)?'<p class="scopeNote">Edit content through your CMS. Google Business Profile setup is for eligible businesses. Workspace and hosting fees are separate.</p>':''}
 ${k==='brand'?'<p class="scopeNote">We design up to 20 pages individually. Create unlimited internal pages using the CMS templates. Gateway approval and fees depend on your provider.</p>':''}
 ${k==='enterprise'?enterprisePanel(p,x,admin):''}
 <div class="checkout"></div>
 ${shot>=0?sampleGrid(p):''}
 <button class="collapse" type="button">Close details ↑</button></div></article>`
 }).join('')
 let open=-1
 const buttons=[...packs.querySelectorAll('.option')]
 const payment=document.createElement('div')
 const choices=new Map()
 function amounts(){
 if(!split||open<0)return
 const pack=p.packages[open]
 if(!pack.price){payment.remove();return}
 const options=plansFor(pack),chosen=choices.get(open)||options[0],total=netPrice(p,open,cmsFlags[open])
 const reduction=Math.round((pack.price+(cmsFlags[open]?10000:0)-total)*100)/100
 const row=(name,value,cls='')=>'<div class="receiptLine '+cls+'"><span>'+wkEsc(name)+'</span><b>'+wkEsc(value)+'</b></div>'
 const savedAmount=Math.round((pack.price-netPrice({...p,applied:p.discount},open,false))*100)/100
 const offer=couponUI(p).replace('Apply '+p.discount+'% off','Apply '+p.discount+'% off · Save '+wkMoney(savedAmount))
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6M9 13h4"/></svg>'
 const summary=row(pack.name,wkMoney(pack.price))+(cmsFlags[open]?row('CMS add-on',wkMoney(10000)):'')+
 (reduction?row('Package discount ('+p.discount+'%)','−'+wkMoney(reduction),'saving'):'')+
 row('Bill total',wkMoney(total),'receiptTotal')
 const plans=options.length>1?'<div class="planTabs" role="group" aria-label="Choose payment plan">'+options.map(n=>'<label><input type="radio" name="instalments" value="'+n+'" '+(n===chosen?'checked':'')+'><span>Advance '+n+'% · After design '+(90-n)+'% · Final 10%</span></label>').join('')+'</div>':''
 payment.className='vlReceipt'
 payment.innerHTML='<div class="billItems"><div class="receiptTitle">'+icon+'Bill details</div>'+summary+offer+'</div>'+
 '<div class="billPlan"><div class="receiptTitle">Payment plan</div>'+plans+'<div class="billDue" aria-live="polite"></div><button type="button" class="primary confirm"></button></div>'
 split.hidden=true;split.disabled=true;payment.append(split)
 function refresh(n){
 choices.set(open,n);split.value=String(n)
 const values=wkAmounts({...p,split:n,total})
 if(typeof renderSchedule==='function')renderSchedule(pack,n,total)
 const later=Math.round((total-values[0])*100)/100
 payment.querySelector('.billDue').innerHTML=n===100?row('Full payment · 100%',wkMoney(total),'now'):
 row('Advance now · '+n+'%',wkMoney(values[0]),'now')+
 row('After design · '+(90-n)+'%',wkMoney(values[1]))+
 row('Final payment · 10%',wkMoney(values[2]))+
 row('Balance after advance',wkMoney(later),'later')
 payment.querySelector('.confirm').textContent='Pay '+wkMoney(values[0])+' · '+n+'%'+(n===100?' in full':' advance')+' →'
 }
 payment.querySelectorAll('input').forEach(r=>r.onchange=()=>refresh(+r.value))
 refresh(chosen)
 payment.querySelector('.confirm').dataset.wk='choose-'+open
 }
 function toggle(i,returnToTop=false){
 open=open===i?-1:i
 buttons.forEach((b,k)=>{
 b.setAttribute('aria-expanded',String(k===open))
 b.nextElementSibling.hidden=k!==open
 })
 renderSchedule(open>=0&&p.selected===null?p.packages[open]:undefined)
 if(open>=0&&split){buttons[open].nextElementSibling.querySelector('.checkout').append(payment);amounts()}
 if(admin&&(returnToTop||buttons[i].getBoundingClientRect().top<0||buttons[i].getBoundingClientRect().top>innerHeight*.6)){
 buttons[i].focus({preventScroll:true});buttons[i].scrollIntoView({block:'start'})
 }
 }
 buttons.forEach((b,i)=>{
 const box=b.nextElementSibling.querySelector('.cmsCheck')
 if(box)box.onchange=()=>{cmsFlags[i]=box.checked;b.querySelector('.price').innerHTML=price(p.packages[i],i);amounts()}
 b.onclick=()=>toggle(i)
 b.nextElementSibling.querySelector('.collapse').onclick=()=>toggle(i,true)
 })
 if(p.selected===null&&(p.meetings.enterprise?.request||p.meetings.enterprise?.url)&&!admin){const idx=p.packages.findIndex(x=>tier(x)==='enterprise');if(idx>=0)toggle(idx)}
 if(admin)arrangeWork(el,true)
 else{
 if(open<0&&buttons.length)toggle(p.selected??0)
 projectDashboard(el,p,stages,buttons,open,ticks)
 }
 saved=false
}
let checking=false
async function refreshProject(manual=false){
 if(checking)return
 if(document.querySelector('#vl-work input[type=file]:valid:not(:placeholder-shown)[data-dirty],#vl-work textarea:focus,#request-enterprise:focus')||!wkStandalone||!wkActive?.token||document.hidden||document.querySelector('#vl-work button[data-wk]:disabled')||Array.from(document.querySelectorAll('#vl-work input[type=file]')).some(f=>f.files.length))return
 checking=true
 const old=version
 try{
 const r=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:wkActive.token,action:'read',version:old})})
 if(!r.ok)throw Error()
 const data=await r.json()
 if(version===old&&(data.version!==old||data.record&&data.record.sampleRev!==wkActive.sampleRev)&&!document.querySelector('#vl-work button[data-wk]:disabled')){const restore=rememberView();version=data.version;wkActive=data.record;wkRender();restore()}
 }catch(err){if(manual===true)throw err}finally{checking=false}
}
setInterval(refreshProject,15000)
window.addEventListener('focus',refreshProject)

let pendingSamples
async function sampleApi(p,action,extra={}){
 const res=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:p.token,key:editKey,action:'portfolio-'+action,record:{group:p.sampleGroup,...extra}})})
 if(!res.ok)throw Error('Portfolio unavailable. Reopen Start Work to check it.')
 return res.json()
}
async function loadSamples(p){
 if(!p.sampleGroup){
 p.sampleGroup=localStorage.getItem('vl-portfolio')||crypto.randomUUID()
 const data=await sampleApi(p,'read')
 p.samples=data.links;p.sampleRev=data.rev
 }
 localStorage.setItem('vl-portfolio',p.sampleGroup)
}
function sampleEditor(p){
 return '<details><summary>Shared design portfolio</summary><p>Saved links appear on all projects using this CRM portfolio. Clear a link to remove it.</p>'+Array.from({length:4},(_,i)=>'<div class="sampleFields"><label>Design '+(i+1)+'<input maxlength="60" placeholder="Brand name" id="brand'+i+'" value="'+wkEsc(p.samples?.[i]?.name)+'"></label><label>Website URL<input type="url" id="site'+i+'" placeholder="https://…" value="'+wkEsc(p.samples?.[i]?.url)+'"></label></div>').join('')+'</details>'
}
function collectSamples(p){
 const links=[]
 for(let i=0;i<4;i++){
 const url=wkVal('site'+i),name=wkVal('brand'+i)||'Design '+(i+1)
 if(!url)continue
 if(!validSample(url))throw Error('Use an HTTPS link for Design '+(i+1)+'.')
 links.push({name,url})
 }
 pendingSamples=JSON.stringify(links)===JSON.stringify(p.samples||[])?null:{links,rev:p.sampleRev||0}
}
async function publishSamples(p){
 if(!pendingSamples)return
 const result=await sampleApi(p,'write',pendingSamples)
 p.samples=result.links;p.sampleRev=result.rev;pendingSamples=null
}
function sampleGrid(p){
 const links=(p.samples||[]).filter(x=>validSample(x.url))
 return links.length?'<section class="samples"><h4>Design samples</h4><div>'+links.map(x=>'<a target="_blank" rel="noopener noreferrer" href="'+wkEsc(x.url)+'">'+wkEsc(x.name)+' ↗</a>').join('')+'</div></section>':''
}
function couponUI(p){
 if(!couponOpen(p))return ''
 return '<div class="coupon">'+(couponUsed(p)?'<span>✓ '+p.discount+'% off applied</span>':p.discount?'<button data-wk="apply-coupon">Apply '+p.discount+'% off</button>':'<span>Check for a discount</span>')+(p.token?'<button type="button" class="reloadOffer">↻ Refresh</button>':'')+'</div>'
}
async function checkOffer(e){
 const b=e.target.closest('.reloadOffer')
 if(!b)return
 b.disabled=true;b.textContent='Checking…'
 try{await refreshProject(true);if(b.isConnected)b.textContent='✓ Refreshed'}
 catch{b.textContent='↻ Retry'}
 finally{b.disabled=false}
}
function rememberView(){
 const b=document.querySelector('.option[aria-expanded=true]')
 const i=[...document.querySelectorAll('.wk-packages .option')].indexOf(b)
 const cms=b?.nextElementSibling.querySelector('.cmsCheck')?.checked
 const split=wkVal('split'),preferred=wkVal('request-enterprise')
 const page=document.querySelector('.rail nav [aria-current=page]')?.textContent
 const target='.checkout:not(:empty) .coupon,.wk-stage:not([hidden])>.coupon'
 const y=document.querySelector(target)?.getBoundingClientRect().top
 return ()=>{
 if(page&&page!=='Packages')Array.from(document.querySelectorAll('.rail nav button')).find(b=>b.textContent===page)?.click()
 if(preferred&&document.getElementById('request-enterprise'))document.getElementById('request-enterprise').value=preferred
 const next=document.querySelectorAll('.wk-packages .option')[i]
 if(next&&wkActive.selected===null){
 if(next.getAttribute('aria-expanded')!=='true')next.click()
 const scope=next.nextElementSibling
 if(cms)scope.querySelector('.cmsCheck:not(:checked)')?.click()
 scope.querySelector('input[name=instalments][value="'+split+'"]')?.click()
 }
 const now=document.querySelector(target)
 if(now&&y!==undefined){const delta=now.getBoundingClientRect().top-y;if(wkRoot().scrollHeight>wkRoot().clientHeight)wkRoot().scrollTop+=delta;else window.scrollBy(0,delta)}
 }
}
function vlSavedProject(id){
 try{
 const ref=JSON.parse(localStorage.getItem('start:'+id)||'null')
 return /^[0-9a-f-]{36}$/.test(ref?.token)&&ref.key?ref.token:''
 }catch{return ''}
}
function vlProjectLinks(p){
 return '<section class="vl-project-links"><div class="wk-row"><strong>Customer link</strong><button type="button" id="customerPreview">Preview</button></div><div class="linkPair"><input aria-label="Customer link" readonly id="wk-link" value="'+wkEsc(publicLink(p))+'">'+wkBtn('copy','Copy')+'</div><details><summary>Sales edit link</summary><small>Opens this lead in the CRM browser that created the project. Keep this shortcut internal.</small><div class="linkPair"><input aria-label="Sales edit link" readonly id="sales-link" value="'+wkEsc(location.origin+'/crm#edit='+p.token)+'">'+wkBtn('copy-sales','Copy')+'</div></details></section>'
}
async function vlPreview(token){
 if(!/^[0-9a-f-]{36}$/.test(token)||document.querySelector('.vl-preview'))return
 const dialog=document.createElement('dialog')
 dialog.className='vl-preview wideReview'
 dialog.setAttribute('aria-label','Saved customer page')
 dialog.innerHTML='<header><strong>Customer preview</strong><button type="button">Back to CRM</button></header><small>Saved version · Preview only</small><div class="previewBody">Loading…</div>'
 const editor=document.querySelector('#vl-work')
 document.body.append(dialog)
 const close=dialog.querySelector('button')
 const modes=document.createElement('div');modes.className='viewModes'
 for(const label of ['Desktop','Phone']){
 const btn=document.createElement('button');btn.textContent=label
 btn.onclick=()=>{dialog.classList.toggle('wideReview',label==='Desktop');for(const b of modes.children)b.setAttribute('aria-pressed',String(b===btn))}
 btn.setAttribute('aria-pressed',String(label==='Desktop'))
 modes.append(btn)
 }
 close.before(modes)
 const scrollPos=editor?.scrollTop
 if(editor){close.textContent='Back to edit';editor.hidden=true;editor.id='vl-work-editor'}
 close.onclick=()=>dialog.close()
 dialog.onclose=()=>{dialog.remove();if(editor){editor.id='vl-work';editor.hidden=false;editor.scrollTop=scrollPos}}
 dialog.showModal()
 const view=dialog.querySelector('.previewBody')
 try{
 const res=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,action:'read',version:0})})
 if(!res.ok)throw Error()
 const record=(await res.json()).record
 if(!dialog.open)return
 view.id='vl-work'
 view.innerHTML=wkPage(record,false)
 v5Layout(view,record,false)
 vlReadOnly(view,true)
 }catch{view.textContent='Unable to load the saved project. Close this preview and try again.'}
}
function vlReadOnly(el,preview=false){
 if(!preview&&(!wkStandalone||new URLSearchParams(location.search).get('preview')!=='1'))return
 el.querySelectorAll('.reloadOffer').forEach(b=>b.remove())
 el.querySelectorAll('[data-wk],input[type=file]').forEach(control=>{control.disabled=true;control.title='Preview only'})
 el.querySelectorAll('a').forEach(a=>{a.removeAttribute('href');a.setAttribute('aria-disabled','true')})
 if(el.dataset.preview)return
 el.dataset.preview='1'
 el.addEventListener('click',e=>{
 if(e.target.closest('[data-wk],a')){e.preventDefault();e.stopImmediatePropagation()}
 },true)
}
function arrangeWork(el,admin){
 const wrap=el.querySelector('.wk-wrap')
 wrap.classList.add(admin?'salesWork':'customerWork')
 const col=(name)=>{const node=document.createElement('div');node.className=name;return node}
 const left=col('workLeft'),right=col('workRight')
 const editor=el.querySelector('.editor')
 if(admin){
 const toolbar=col('workBar')
 toolbar.append(...editor.querySelector('.wk-row').children,editor.querySelector('[data-wk="save"]'))
 toolbar.insertBefore(toolbar.lastChild,toolbar.children[1])
 wrap.querySelector('header').after(toolbar)
 const links=editor.querySelector('.vl-project-links')
 if(links)right.append(links)
 const blocks=[
 ['Customer & project',['#customer','#company','#service','#useCatalog','#discussion','#brandLogo','.removeLogo']],
 ['Sales & team',['.teamEdit','.teamNews']],
 ['Project timeline',['#conversationDay','#planDate','#planDays']],
 ['Coupons & payment',['#discount','#payURL']],
 ['Enterprise quote',['.consult']],
 ['Portfolio & packages',['details']]
 ]
 editor.querySelector('.wk-row').remove()
 for(const [title,selectors] of blocks){
 const fold=document.createElement('details')
 fold.className='workFold'
 const summary=document.createElement('summary')
 summary.textContent=title
 fold.append(summary)
 const group=col('editGroup')
 fold.append(group)
 
 for(const selector of selectors){
 for(const item of editor.querySelectorAll(selector==='details'?':scope > details':selector))group.append(item.closest('label')||item)
 }
 if(group.children.length){
 if(title==='Portfolio & packages'){
 for(const item of Array.from(group.children)){item.classList.add('workFold');left.append(item)}
 }else left.append(fold)
 }
 }
 if(editor.children.length)left.append(editor);else editor.remove()
 left.classList.add('editor')
 }
 left.prepend(wrap.querySelector('.profile'))
 if(!admin)left.append(wrap.querySelector('.people'))
 const error=wrap.querySelector('#wk-error')
 if(admin)wrap.querySelector('.workBar').after(error)
 else right.append(error)
 const timeline=el.querySelector('.timeline')
 if(admin)right.append(timeline)
 else left.append(timeline)
 right.append(el.querySelector('.nextGuide'),...wrap.querySelectorAll(':scope > .wk-card'))
 const stats=wrap.querySelector(':scope > .wk-grid')
 if(stats){
 const items=[wrap.querySelector(':scope > .wk-note'),stats].filter(Boolean)
 if(admin)left.append(...items)
 else right.prepend(...items)
 }
 if(!admin){
 const intro=col('deskIntro')
 intro.append(wrap.querySelector('header'),left.querySelector('.profile'),left.querySelector('.people'))
 left.prepend(intro)
 }
 wrap.querySelector('footer').before(left,right)
}

function projectDashboard(el,p,stages,buttons,open,ticks){
 const $=s=>el.querySelector(s),wrap=$('.wk-wrap'),nav=$('.timeline'),track=$('.track')
 const seq=+nav.dataset.seq,current=+nav.dataset.current,total=track.children.length,pct=Math.round(seq/total*100)
 const paths=[
 'M3 10l9-8 9 8v11h-6v-7H9v7H3z',
 'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 'M5 2h14v20l-4-2-3 2-3-2-4 2zM9 7h6M9 11h6M9 15h4',
 'M3 20l1-5a9 9 0 1 1 4 4z',
 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 2M12 17v.2',
 'M2 4h20v13H2zM12 17v4M8 21h8','M4 5h16v12H4zM4 17l-3 3h22l-3-3',
 'M2 9l5-6h10l5 6-10 12zM2 9h20M12 21L8 9l3-6M12 21l4-12-3-6',
 'M2 21h20M4 21V7h5M9 21V3h10v18M13 7h2m-2 4h2m-2 4h2',
 'M6 3h3l2 5-3 2q2 4 6 6l2-3 5 2v4q-1 4-9-1T3 6z',
 'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 20q2 3 4 0','M3 5h18M3 12h18M3 19h18',
 'M3 5h18v14H3zM3 6l9 7 9-7']
 const icon=i=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>'
 const make=(cls,html='')=>{const d=document.createElement('div');d.className=cls;d.innerHTML=html;return d}
 wrap.classList.add('dash')
 if(wkStandalone&&new URLSearchParams(location.search).get('view')==='phone')el.classList.add('phoneReview')
 const profile=$('.profile'),people=$('.people'),guide=$('.nextGuide'),error=$('#wk-error'),stats=$('.wk-grid'),note=$('.wk-wrap > .wk-note')
 const mail=subject=>'mailto:'+salesEmail+'?subject='+encodeURIComponent(subject+' · '+p.company+' · '+p.name)
 const side=make('rail','<div class="brand">'+wkLogo+'<button aria-label="Project updates">'+icon(11)+'</button><button aria-label="Menu">'+icon(12)+'</button></div><nav>'+['My Project','Packages','Invoices'].map((x,i)=>'<button>'+icon(i+1)+x+'</button>').join('')+'</nav><div class="owner">'+wkEsc(p.name)+'<small>'+wkEsc(p.company)+'</small></div>')
 const body=make('canvas'),crumb=make('crumb')
 const top=make('overview','<div class="meter"><div>Project Progress <span>'+seq+' of '+total+' ('+pct+'%)</span></div><input type="range" aria-label="Explore project steps" min="1" max="'+total+'" value="'+seq+'" style="--pct:'+pct+'%"><output aria-live="polite" hidden></output></div><button class="callback">'+icon(10)+' Request a Call</button>')
 const rep=people.querySelector('.salesCard')
 if(rep){
 rep.querySelector('.repIdentity strong').insertAdjacentHTML('afterend','<small class="live">● '+(p.feedback?'Complete':p.delivered?'Delivered':'In Progress')+'</small>')
 rep.querySelector('a').insertAdjacentHTML('afterbegin',icon(13))
 }
 top.prepend(people)
 const details=people.querySelector('details')
 if(details){details.open=false;profile.append(details)}
 const pop=make('infoPane');pop.hidden=true
 const panel=(title,html,node)=>{
 pop.innerHTML='<button aria-label="Close">×</button><h3>'+title+'</h3>'+html
 if(node)pop.append(node)
 pop.hidden=false;pop.querySelector('button').onclick=()=>pop.hidden=true;el.scrollTop=0
 }
 const contact=()=>panel('Request a call','<p>Email your preferred time to your sales executive.</p><a href="'+mail('Please call me')+'">Open email draft ↗</a>')
 top.querySelector('button').onclick=contact
 const menu=side.querySelector('nav')
 const overview=make('summaryView'),news=make('news','<h3>Team updates</h3>'+customerMessages(p))
 overview.append(profile,news)
 const invoices=make('invoiceView','<h2>Invoices & quotations</h2>'+invoiceList(p))
 invoices.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>downloadCustomerPDF(b,p))
 const projectLabel=p.service==='Website'?'Website Design':p.service
 const paymentStages=[2,5,8]
 if(p.selected!==null){
 const pack=p.packages[p.selected]
 const base=Number(pack.price),extra=p.cms?10000:0
 const saving=Math.round((base+extra-p.total)*100)/100
 const line=(title,value,cls='')=>'<div class="dueLine '+cls+'"><span>'+wkEsc(title)+'</span><b>'+wkEsc(value)+'</b></div>'
 paymentStages.forEach((step,i)=>{
 if(i&&p.split===100)return
 const card=stages[step],state=p.steps[i],amount=wkMoney(wkAmounts(p)[i])
 const link=card.querySelector('a.vlPay'),report=card.querySelector('[data-wk^="paid-notice-"]'),coupon=card.querySelector('.coupon')
 const receipt=make('dueBill','<h3>Bill details</h3>'+line(pack.name,wkMoney(base))+(extra?line('CMS add-on',wkMoney(extra)):'')+(saving>0?line('Discount'+(couponUsed(p)?' ('+p.discount+'%)':''),'−'+wkMoney(saving),'savedLine'):'')+line('Project total',wkMoney(p.total),'totalLine'))
 if(coupon&&(!couponUsed(p)||coupon.querySelector('.reloadOffer')))receipt.append(coupon)
 const pay=make('dueActions')
 const heading=state.paid?'Payment verified':state.submitted?'Awaiting verification':link?'Due now':'Upcoming payment'
 pay.innerHTML='<div class="dueHeading"><span>'+heading+'</span><b>'+milestone(p.split,i)+'</b></div><strong>'+amount+'</strong>'
 if(state.paid)pay.append(make('dueHint','Verified by Sales'+(state.date?' · '+wkEsc(state.date):'')))
 else if(state.submitted)pay.append(make('dueHint','Sales is checking your payment. Please don’t pay again.'))
 else if(link&&report){
 if(state.rejected)pay.append(make('dueHint','Payment not found. If debited, contact Sales before paying again.'))
 link.textContent='Pay '+amount+' on Razorpay'+' ↗'
 const check=document.createElement('button')
 check.type='button';check.className='checkGateway';check.textContent='Check Razorpay payment'
 pay.append(link,make('dueHint','Amount filled automatically on Razorpay.'),check)
 report.textContent='I’ve paid via QR'
 const qr=make('upiChoice',`<div class="qrHeader"><b>Scan & pay via UPI</b><strong>${amount}</strong></div>
 <a href="/visitinglink-qr.webp" target="_blank" rel="noopener" aria-label="Open full-size UPI QR code"><img src="/visitinglink-qr.webp" alt="Visitinglink UPI QR for Jitesh Singh" width="1600" height="840"></a>
 <p>Enter ${amount} in your UPI app. Check that the recipient is Jitesh Singh.</p>
 <a download="Visitinglink-QR.webp" href="/visitinglink-qr.webp">Download QR</a>`)
 qr.append(report)
 card.classList.add('withQR')
 pay.append(make('dueHint','Use one payment method only. If debited, do not pay again.'))
 card.qr=qr
 }
 card.classList.add('dueCard')
 card.replaceChildren(receipt,pay);if(card.qr)card.append(card.qr)
 })
 }
 function route(page,stage,scroll=true){
 menu.classList.remove('shown');pop.hidden=true
 ;[...menu.children].forEach((b,i)=>b.setAttribute('aria-current',i===page?'page':'false'))
 crumb.innerHTML=wkEsc(menu.children[page].textContent)+'　›　<b>'+wkEsc(projectLabel)+'</b>'
 overview.hidden=page!==0;invoices.hidden=page!==2
 for(const x of [note,stats].filter(Boolean))x.hidden=page!==0
 stages.forEach((s,i)=>s.hidden=i!==stage)
 const paymentFirst=page===0&&p.selected!==null&&paymentStages.includes(stage)
 body.classList.toggle('payFirst',paymentFirst)
 guide.hidden=paymentFirst||page!==0||stage!==current
 if(paymentFirst&&scroll&&wkStandalone)window.scrollTo(0,0)
 nav.hidden=page===2
 if(scroll)el.scrollTop=0
 }
 function project(){
 if(current===1)route(0,-1)
 else track.querySelector('[data-step="'+current+'"]').click()
 }
 function packages(){track.querySelector('[data-step="1"]').click()}
 if(p.selected===null){
 const choose=document.createElement('button');choose.className='primary';choose.textContent='View packages →';choose.onclick=packages;overview.append(choose)
 }
 ;[...menu.children].forEach((b,i)=>b.onclick=[project,packages,()=>route(2,-1)][i])
 side.querySelector('[aria-label=Menu]').onclick=()=>menu.classList.toggle('shown')
 side.querySelector('button').onclick=()=>panel('Project updates',customerMessages(p))
 if(p.announcements?.length)side.querySelector('button').classList.add('hasNews')
 nav.addEventListener('click',e=>{
 const step=e.target.closest('button[data-step]')
 if(!step||step.classList.contains('future'))return
 const i=+step.dataset.step
 route(i===1?1:0,i)
 })
 if(wkStandalone&&p.billDemo)route(2,-1,false)
 else route(current===1?1:0,current,false)
 const range=top.querySelector('input'),out=top.querySelector('output')
 range.oninput=()=>{
 const i=+range.value,b=track.children[i-1]
 range.style.setProperty('--pct',i/total*100+'%')
 out.hidden=false;out.textContent='Step '+i+' · '+b.querySelector('span').textContent+' · '+b.querySelector('time').textContent+(i===seq?' · Current':'')
 range.setAttribute('aria-valuetext',out.textContent)
 track.scrollLeft=b.offsetLeft-track.offsetLeft-track.clientWidth/2+b.offsetWidth/2
 }
 range.onchange=()=>{clearTimeout(range.timer);range.timer=setTimeout(()=>{range.value=seq;range.oninput();out.hidden=true},3500)}
 const tabs=make('planBar')
 stages[1].classList.add('optionsPage')
 stages[1].prepend(tabs)
 const activate=i=>[...tabs.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
 buttons.forEach((b,i)=>{
 const x=p.packages[i],k=tier(x),scope=b.nextElementSibling,checkout=scope.querySelector('.checkout')
 const tab=document.createElement('button')
 const short={'Brand Signature Website':'Premium Website','Custom Enterprise':'Enterprise'}
 tab.innerHTML=icon(6+(['startup','business','brand','enterprise'].indexOf(k)+4)%4)+'<span>'+wkEsc(short[x.name]||x.name)+'</span>'
 tabs.append(tab);tab.onclick=()=>{if(b.getAttribute('aria-expanded')!=='true')b.click()}
 b.addEventListener('click',()=>activate(i))
 const sections=[...scope.querySelectorAll(':scope > section:not(.consult)')].filter(s=>s.querySelector('.ticks'))
 const desc=x.tagline||x.detail||''
 const info=make('scopeInfo','<h2>'+wkEsc(x.name)+'</h2><p>'+wkEsc(desc)+'</p>')
 const features=make('featureGrid')
 for(const section of sections){
 if(section.querySelector('.extraCost'))section.classList.add('excluded')
 features.append(section)
 }
 if(sections.length)info.append(features)
 for(const item of [...scope.children])if(item!==checkout&&!item.matches('.collapse')&&item.textContent!==desc)info.append(item)
 scope.replaceChildren(info,checkout)
 if(p.selected!==null)checkout.innerHTML='<div class="priceHead">'+(i===p.selected?'Selected package':'Package Price')+'<strong>'+(i===p.selected?wkMoney(p.total):x.price?wkMoney(x.price):'By quote')+'</strong></div>'
 })
 activate(open)
 const arrow=document.createElement('button');arrow.className='nextSteps';arrow.textContent='›';arrow.ariaLabel='More steps'
 arrow.onclick=()=>{track.scrollTo({left:track.scrollLeft+track.clientWidth>=track.scrollWidth-2?0:track.scrollLeft+track.clientWidth*.8,behavior:'smooth'})}
 track.after(arrow)
 const feedback=stages[10];feedback.classList.add('feedbackPage')
 if(p.reviewDemo)feedback.querySelector('.wk-row').after(make('sampleNote','Feedback preview · Responses stay on this page.'))
 feedback.querySelectorAll('select').forEach(sel=>{
 const stars=make('stars')
 const name=sel.parentNode.firstChild.textContent
 sel.hidden=true;sel.after(stars)
 for(let n=1;n<=5;n++){
 const b=document.createElement('button');b.type='button';b.textContent='★';b.ariaLabel=name+' '+n+' of 5'
 b.onclick=e=>{e.preventDefault();sel.value=n;[...stars.children].forEach((v,j)=>v.setAttribute('aria-pressed',String(j<n)))}
 stars.append(b)
 }
 })
 const skyline=make('skyline','<svg viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true"><path fill="#f7f8fb" d="M0 85Q180 12 400 66T780 53T1200 88V120H0Z"/><g fill="#e9ecf2"><path d="M50 108h150V80h22v28h45V68h17V54h12v54h18V47h16v61h64V74h22v34h41V49h21V27h9V11h3v16h8v81h11V64h20v44h12V37h25v71h17V79h44v29h12V53h14v55h117V65h25v43h11V36l17 12v60h31V71h26v37h200v10H50Z"/><path d="M690 112l10-90 10 90zm88 0 10-75 10 75z"/></g><g fill="none" stroke="#e0e4ed" stroke-width="2"><circle cx="370" cy="81" r="30"/><path d="M356 112l14-31 14 31M605 111l95-80 88 14 105 66M640 111l60-80 39 80 49-66 62 66M680 111l20-80 20 80M580 99h350"/></g></svg>')
 body.append(crumb,top,pop,error,overview,invoices,...[note,stats].filter(Boolean),guide,...stages,nav,skyline)
 const appointments=Object.entries(p.meetings||{}).filter(([key,m])=>m?.updated&&/^https:\/\/meet\.google\.com\//i.test(m.url))
 if(appointments.length){
  const block=make('sharedMeetings')
  for(const [key,m] of appointments.sort((a,b)=>b[1].updated.localeCompare(a[1].updated))){
   const link=document.createElement('a')
   link.href=m.url;link.target='_blank';link.rel='noopener noreferrer'
   link.textContent='Join Google Meet ↗'
   const line=make('meetingRow')
   line.append(({call:'Sales call',enterprise:'Enterprise',intro:'Requirements',design:'Design review',correction:'Corrections',final:'Final review'})[key]+' · '+m.date.replace('T',' ')+' IST',link)
   block.append(line)
  }
  top.after(block)
 }
 wrap.replaceChildren(side,body)
 if(wkStandalone&&body.classList.contains('payFirst')){el.scrollTop=0;window.scrollTo(0,0)}
 requestAnimationFrame(()=>{const b=track.children[seq-1];if(b)track.scrollLeft=b.offsetLeft-track.offsetLeft-b.offsetWidth})
}

if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',async e=>{
 const btn=e.target.closest('a.vlPay,.checkGateway')
 if(!btn||!wkStandalone)return
 if(!wkActive?.token){e.preventDefault();e.stopImmediatePropagation();alert('Open the customer link issued by Sales.');return}
 e.preventDefault()
 e.stopImmediatePropagation()
 if(btn.dataset.busy||new URLSearchParams(location.search).get('preview')==='1')return
 const check=!btn.matches('a'),index=wkActive.steps.findIndex(s=>!s.paid)
 btn.dataset.busy='1'
 const label=btn.textContent
 btn.textContent=check?'Checking payment…':'Preparing payment…'
 try{
  const res=await fetch('/api/payment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:wkActive.token,index,expected:Math.round(wkAmounts(wkActive)[index]*100),check})})
  const result=await res.json()
  if(!res.ok)throw Error(result.error)
  if(result.url&&new URL(result.url).protocol==='https:')location.assign(result.url)
  else location.reload()
 }catch(err){alert(err.message)}finally{btn.textContent=label;delete btn.dataset.busy}
},true)
