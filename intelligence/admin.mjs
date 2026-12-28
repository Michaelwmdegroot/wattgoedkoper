const $=s=>document.querySelector(s);
let csrf=null,data={};
const status=t=>{$('#status').textContent=t};
async function request(path,body){
 const res=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CSRF-Token':csrf||''}:{},body:body?JSON.stringify(body):undefined});
 const out=await res.json();if(!res.ok||!out.ok)throw Error(out.error?.message||'Verzoek geweigerd');return out;
}
const auth=action=>'/api/?action='+action;
function option(value,label){const el=document.createElement('option');el.value=value;el.textContent=label;return el}
function show(){
 $('#login').hidden=true;$('#workspace').hidden=false;
 $('#overview').textContent=Object.entries(data).map(([k,v])=>k+': '+v.length).join(' · ');
 const table=document.createElement('table');
 for(const p of data.prices){const row=table.insertRow();for(const v of [p.id,p.listing_id,p.amount_minor+' cent',p.currency,p.tax_basis,p.observed_at])row.insertCell().textContent=v}
 $('#price-list').replaceChildren(table);
 const select=$('[name=record]');select.replaceChildren();
 for(const [type,key] of [['technical','listings'],['commercial','listings'],['observation','observations'],['fact','facts'],['price','prices'],['alias','aliases'],['brand','brand'],['family','families'],['model','models'],['configuration','configurations'],['component','components'],['source','sources'],['provider','providers'],['listing','listings'],['scope','scopes'],['compatibility','compatibility'],['warranty','warranties']])for(const r of data[key])select.append(option(type+':'+r.id,type+' · '+r.id));
 const detail=()=>{const [type,id]=select.value.split(':');const key={technical:'listings',commercial:'listings',observation:'observations',fact:'facts',price:'prices',alias:'aliases',brand:'brand',family:'families',model:'models',configuration:'configurations',component:'components',source:'sources',provider:'providers',listing:'listings',scope:'scopes',compatibility:'compatibility',warranty:'warranties'}[type];$('#record-detail').textContent=JSON.stringify(data[key]?.find(r=>r.id===id)||{},null,2)};
 select.onchange=detail;detail();
 $('#release-select').replaceChildren(...data.releases.map(r=>option(r.id,r.id)));
 $('#register').replaceChildren(...Object.keys(data).map(k=>option(k,k)));
 const register=()=>{$('#register-data').textContent=JSON.stringify(data[$('#register').value],null,2)};
 $('#register').onchange=register;register();
}
async function refresh(){data=(await request('/intelligence/api')).data;$('#manifest').value=JSON.stringify(data.default_manifest||[],null,2);delete data.default_manifest;show()}
async function act(body){try{await request('/intelligence/api',body);await refresh();status('Besluit vastgelegd.')}catch(e){status(e.message)}}
$('#login').onsubmit=async e=>{e.preventDefault();try{const f=new FormData(e.target);const r=await request(auth('admin_login'),Object.fromEntries(f));csrf=r.csrf;e.target.reset();await refresh();status('')}catch(e){status(e.message)}};
$('#review-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const [type,id]=f.get('record').split(':');act({action:'review',type,id,decision:f.get('decision'),reason:f.get('reason')})};
$('#publish').onclick=()=>{if(confirm('Deze lokale testselectie expliciet vrijgeven?'))publish()};
$('#rollback').onclick=()=>{if(confirm('Deze lokale release terugzetten?'))act({action:'rollback',id:$('#release-select').value})};
$('#logout').onclick=async()=>{try{await request(auth('admin_logout'),{});location.reload()}catch(e){status(e.message)}};
try{const s=await request(auth('session'));csrf=s.csrf;$('#login button').disabled=false;if(s.authenticated)await refresh()}catch(e){status(e.message)}

const contracts={
 configuration_component:['configuration_id','component_id','quantity'],
 observation:['id','source_id','external_id','title','amount_minor','sale_minor','currency','tax_basis','scope_type','availability','observed_at','payload_json'],
 brand:['id','name'],category:['id','label'],family:['id','brand_id','category_id','name'],
 model:['id','family_id','model_number','generation','region'],configuration:['id','model_id','region','data_mode'],
 component:['id','kind','model_number'],alias:['id','model_id','alias','kind'],
 provider:['id','name','relationship'],source:['id','source_type','locator','document_version','rights_status','document_status'],
 evidence:['id','source_id','location_ref','checked_at'],fact:['id','subject_type','subject_id','field_name','value_json','quality','evidence_id','derivation_json','supersedes_id'],
 scope:['id','scope_type','inclusions_json','exclusions_json'],listing:['id','configuration_id','provider_id','external_id','sku'],
 price:['id','listing_id','scope_id','evidence_id','amount_minor','currency','tax_basis','observed_at','payload_json','supersedes_id'],
 compatibility:['id','configuration_id','component_id','evidence_id'],warranty:['id','configuration_id','terms_json','evidence_id']
};
const type=$('#draft-form [name=type]');
type.replaceChildren(...Object.keys(contracts).map(k=>option(k,k)));
function fields(){
 const root=$('#draft-fields');root.replaceChildren();
 for(const key of contracts[type.value]){
  const label=document.createElement('label');label.textContent=key+' ';
  const input=document.createElement('input');input.name=key;if(key==='data_mode')input.value='market';input.maxLength=4096;input.placeholder=key.endsWith('_json')?'JSON':'';
  label.append(input);root.append(label);
 }
}
type.onchange=fields;fields();
$('#draft-form').onsubmit=async e=>{
 e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const kind=f.type;delete f.type;
 for(const k of Object.keys(f))if(f[k]==='')f[k]=null;
 try{await request('/intelligence/api',{action:'draft',type:kind,record:f});fields();await refresh();status('Concept opgeslagen voor beoordeling.')}catch(err){status(err.message)}
};

try { $('#manifest').value=JSON.stringify((await request('/intelligence/api?manifest=default')).data.default_manifest||[],null,2); } catch {}
async function publish(){
 try{await act({action:'release',mode:$('#release-mode').value,manifest:JSON.parse($('#manifest').value)})}catch(e){status(e.message)}
}
$('#import-form').onsubmit=async e=>{
 e.preventDefault();try{const bundle=JSON.parse(new FormData(e.target).get('bundle'));await request('/intelligence/api',{action:'import',bundle});await refresh();e.target.reset();status('Import als concept opgeslagen.')}catch(err){status(err.message)}
};
