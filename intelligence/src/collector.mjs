import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';
// Network sources require a separately reviewed host, path and rights record.
export function publicIPv4(ip){
 if(isIP(ip)!==4)return false; // IPv6 is intentionally disabled until reviewed.
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===2)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
export function validateSource(url,policy){
 const u=new URL(url);
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.search||
  !policy||policy.rights!=='approved'||policy.automation!=='approved'||policy.robots!=='allowed'||
  u.hostname!==policy.host||!policy.paths?.includes(u.pathname))throw Error('Bron niet toegestaan');
 return u;
}
export async function collect(url,policy,{resolve=lookup,fetchPinned}={}){
 const u=validateSource(url,policy);
 const addresses=await resolve(u.hostname,{all:true,family:4});
 if(!addresses.length||addresses.some(a=>!publicIPv4(a.address)))throw Error('Netwerkadres geblokkeerd');
 const fetcher=fetchPinned||((target,ip)=>new Promise((resolve,reject)=>{
  const req=request(target,{method:'GET',lookup:(_host,_opts,cb)=>cb(null,ip,4),timeout:5000,headers:{Accept:'application/json,text/csv'}},res=>{
   if(res.statusCode!==200){res.resume();reject(Error('Bronantwoord geweigerd'));return}
   let size=0;const chunks=[];
   res.on('data',chunk=>{size+=chunk.length;if(size>1048576){req.destroy(Error('Bron te groot'));return}chunks.push(chunk)});
   res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));res.on('error',reject);
  });
  req.on('timeout',()=>req.destroy(Error('Bron time-out')));req.on('error',reject);req.end();
 }));
 return fetcher(u,addresses[0].address);
}
export function csvCell(value){
 const s=String(value??'');return '"'+(/^[\s]*[=+@-]/.test(s)?"'"+s:s).replaceAll('"','""')+'"';
}
