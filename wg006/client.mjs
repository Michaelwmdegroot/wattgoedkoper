let csrf=null,sessionPromise=null;
export async function expertRequest(action,body){
 if(!csrf){
  sessionPromise??=fetch('/wg006/api?action=session').then(r=>r.json()).then(d=>{
   if(!d.ok||!d.csrf)throw Error('Lokale sessie niet beschikbaar');return csrf=d.csrf;
  }).finally(()=>{sessionPromise=null});
  await sessionPromise;
 }
 const r=await fetch('/wg006/api?action='+encodeURIComponent(action),{method:'POST',
  headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error?.message||'Verzoek geweigerd');return d;
}
