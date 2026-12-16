const startupScope=[
 ['Design',['Modern UI/UX','Responsive layout','5–7 pages','Custom header','Custom footer','Navigation menu','Mobile menu','Reusable sections','404 page','Simple animations']],
 ['SEO',['On-page SEO','SEO-friendly structure','Page titles','Meta descriptions','Heading hierarchy','Image ALT text','Image optimisation']],
 ['Integrations',['Breadcrumbs','Internal links','WhatsApp','Email button','Click to call','Social icons','Newsletter signup']],
 ['Enquiries',['Contact form','Field validation','Email alerts','Spam protection','Form messages']],
 ['Performance',['Lazy loading','Image compression','Optimised assets','Fast loading','Cross-browser testing','Mobile optimisation']],
 ['Launch & support',['Domain connection','SSL / HTTPS','Live deployment','Bug fixes','2 minor revisions','6 months AMC','Source code']],
 ['Charged separately',['Domain & hosting','Advanced SEO','Paid integrations','Email automation','Extra pages','Custom backend']]
]
function plansFor(x){return tier(x)==='enterprise'?[100]:[50,60]}
const startupPackage={tier:'startup',name:'Startup Website',price:15600,detail:'Introduce your business, showcase your services and receive enquiries by email, phone or WhatsApp.'}
function upgradeSample(p){
 if(p.selected===null&&['demo-vl-lead','standalone-v5'].includes(p.id)&&p.packages?.[0]?.name==='Essential website'&&p.packages[0].price===10000&&p.packages[0].detail==='Business website with a contact form for enquiries.')p.packages[0]={...startupPackage}
 return prepare(p)
}
const tier=x=>x?.tier||({'startup website':'startup','business website':'business','premium website':'brand','brand signature website':'brand','custom enterprise':'enterprise'}[x?.name?.toLowerCase()]||'proposal')
const indiaDate=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
function duration(p,x=p.packages[p.selected]){
 if(p.days)return +p.days
 if(/company profile/i.test(p.service)&&!/website/i.test(p.service))return 3
 if(tier(x)==='enterprise'||/custom|software/i.test(p.service))return 8
 return tier(x)==='brand'?8:7
}
function netPrice(p,i,cms=false){
 return Math.round(p.packages[i].price*(100-(couponUsed(p)?p.discount:0)))/100+(cms&&tier(p.packages[i])==='startup'?10000:0)
}
function selectPlan(p,i,split,cms){
 const x=p.packages[i]
 if(p.selected!==null||!x||!(x.price>0)||!plansFor(x).includes(split)||cms&&tier(x)!=='startup')throw Error('Please check your quote and payment plan.')
 p.applied=couponUsed(p)?p.discount:0;p.selected=i;p.split=split;p.cms=!!cms;p.total=netPrice(p,i,cms)
 if(!p.billId){p.billId='demo-work-'+p.id;p.bill='INV-WORK-'+p.id.slice(-6)}
}
function prepare(p){
 if(!p.createdDay)p.createdDay=indiaDate()
 if(p.selected!==null)return p
 const web=p.packages.some(x=>tier(x)==='startup')
 if(web){
 for(const x of p.packages){
 x.tier=tier(x)
 if(x.tier==='brand'&&/^premium website$/i.test(x.name)){
 x.name='Brand Signature Website'
 if(x.price===50000)x.price=55000
 }
 }
 if(!p.packages.some(x=>tier(x)==='enterprise'))p.packages.push({name:'Custom Enterprise',tier:'enterprise',price:0,detail:'Discuss workflows, integrations and delivery with our team.'})
 }
 return p
}
const businessScope=[
 ['Design',['Custom UI/UX','Brand discovery','Visual storytelling','Responsive layouts','Service pages','Mobile navigation']],
 ['Content management',['CMS included','Admin dashboard','Page editing','Image updates','Menu management','Content publishing']],
 ['Enquiries & email',['Enquiry forms','Email notifications','Inbox sync','Spam protection','WhatsApp link','Click to call']],
 ['Google setup',['Workspace purchase help','Business email setup','Domain verification','Business Profile setup']],
 ['Search & performance',['Keyword mapping','On-page SEO','Meta descriptions','Image ALT text','XML sitemap','Search Console','Internal linking','Speed optimisation']],
 ['Launch & care',['SSL setup','Browser testing','Source code','12 months AMC']],
 ['Not included',['Bespoke graphics','Payment gateway','CRM setup','Custom APIs','Paid subscriptions','Domain & hosting']]
]
const brandScope=[
 ['Design & branding',['Up to 20 pages','Page-by-page design','Brand storytelling','Audience research','Customer journey','Custom graphics','Web banners','Responsive layouts']],
 ['CMS & sales',['CMS included','Admin dashboard','Basic CRM','Enquiry tracking','Lead capture','Email sync','Payment gateway','Agreed API integrations']],
 ['Search & growth',['Keyword mapping','On-page SEO','XML sitemap','Search Console','Business Profile setup','Workspace setup','Image optimisation','Speed optimisation']],
 ['Launch & care',['SSL setup','Browser testing','Source code','12 months AMC']],
 ['Not included',['Gateway fees','Paid API usage','Domain & hosting','Workspace subscription','Advertising spend','Extra custom layouts']]
]
const enterpriseScope=[
 ['Enterprise planning',['Discovery call','Scope review','Workflow mapping','Integration planning']],
 ['Defined in quote',['Custom modules','API connections','Data migration','Support terms']]
]

function couponOpen(p){return !p.steps[0].paid&&!p.steps[0].submitted&&!p.steps[0].rejected}
function couponUsed(p){return p.discount>0&&(p.applied===p.discount||p.selected!==null&&p.applied===undefined)}
function applyCoupon(p){
 if(!couponOpen(p)||!p.discount)throw Error('Coupon unavailable.')
 p.applied=p.discount
 if(p.selected!==null)p.total=netPrice(p,p.selected,p.cms)
}
function validSample(u){try{const v=new URL(u);return v.protocol==='https:'&&!v.username&&!v.password&&u.length<1800}catch{return false}}
