import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {planImport} from '../src/tbt-import.mjs';
function csv(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}
  else if(c==='"'){if(cell)throw Error('Ongeldige CSV');quoted=true}
  else if(c===','){row.push(cell);cell=''}
  else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell=''}
  else cell+=c;
 }
 if(quoted)throw Error('Onvolledige CSV');
 if(cell||row.length){row.push(cell);rows.push(row)}
 const header=rows.shift();if(!header||new Set(header).size!==header.length)throw Error('Ongeldige header');
 return rows.filter(r=>r.some(Boolean)).map(r=>{if(r.length!==header.length)throw Error('Ongeldige rij');return Object.fromEntries(header.map((k,i)=>[k,k==='price_minor'&&/^\d+$/.test(r[i])?Number(r[i]):r[i]]))});
}
const [mode,path,version='csv-local']=process.argv.slice(2);
if(!['--dry-run','--stage'].includes(mode)||!path)throw Error('Gebruik --dry-run|--stage bestand.json|bestand.csv [versie]');
const text=await readFile(path,'utf8');
if(Buffer.byteLength(text)>1048576)throw Error('Bestand te groot');
const feed=path.endsWith('.csv')?{schema:'wi-tbt-public/1',version,rows:csv(text)}:JSON.parse(text);
const store=fileURLToPath(new URL('./import-store.php',import.meta.url));
function db(mode,input){const r=spawnSync('php',[store,mode],{input,encoding:'utf8'});if(r.status!==0)throw Error('Lokale importstore niet beschikbaar');return JSON.parse(r.stdout)}
const previous=process.env.WG_INTEL_REVIEW==='1'?db('previous'):[];
const plan=planImport(feed,previous);
if(mode==='--stage'){if(process.env.WG_INTEL_REVIEW!=='1')throw Error('Lokale reviewcontext vereist');db('stage',JSON.stringify({version:feed.version,checksum:createHash('sha256').update(JSON.stringify(feed)).digest('hex'),plan}))}
console.log(JSON.stringify({mode,plan},null,2));
