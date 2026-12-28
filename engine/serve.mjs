import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const types={'.json':'application/json','.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.woff':'font/woff','.woff2':'font/woff2','.gz':'application/gzip','.wasm':'application/wasm','.svg':'image/svg+xml','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg'};
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'");
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
 try{
  let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  const privateFiles={'/intelligence/private-tbt-review.json':'review.json','/intelligence/private-tbt-manifest.json':'proposed-manifest.json','/intelligence/private-tbt-catalog.json':'review-catalog.json'};
  if(Object.hasOwn(privateFiles,path)){
   if(process.env.WG_INTEL_REVIEW!=='1' || !process.env.WG_TBT_PRIVATE_DIR)throw Error();
   if(req.headers.host!=='127.0.0.1:8081' || (req.headers.origin&&req.headers.origin!=='http://127.0.0.1:8081'))throw Error();
   const file=await realpath(resolve(process.env.WG_TBT_PRIVATE_DIR,privateFiles[path]));
   if(file.startsWith(root+sep))throw Error();
   const data=await readFile(file);
   res.writeHead(200,{'Content-Type':'application/json'});res.end(req.method==='HEAD'?undefined:data);return;
  }
  if(path==='/intelligence/tbt-review/')path='/prototype/tbt-review.html';
  if(path==='/intelligence/catalog/current.json'){
   const data=process.env.WG_INTEL_REVIEW==='1' ? Buffer.from((await run('php',[resolve(root,'intelligence/bin/current-snapshot.php')],{timeout:5000,maxBuffer:8*1024*1024})).stdout) : await readFile(resolve(root,'intelligence/catalog/synthetic-v1.json'));
   res.writeHead(200,{'Content-Type':'application/json','X-Catalog-SHA256':createHash('sha256').update(data).digest('hex')});
   res.end(req.method==='HEAD'?undefined:data);return;
  }
  if(path==='/')path='/engine/';
  if(/^\/prototype\/(?:thuisbatterijen\/(?:merken\/|vergelijken\/|keuzehulp\/|[a-z0-9-]+\/[a-z0-9-]+\/)?|offertecheck\/)$/.test(path))path='/prototype/index.html';
  if(path.endsWith('/'))path+='index.html';
  if(!['/wg006/report.mjs','/wg006/client.mjs','/wg006/models.json'].includes(path)&&!/^\/intelligence\/(?:market-review|research-tbt-feed|research-external-prices|market-sources|targeted-source-review)\.json$/.test(path)&&!/^\/docs\/visual-review\/wg-004(?:\.1)?\/[a-z0-9-]+\.png$/.test(path)&&!/^\/(engine\/|prototype\/|comparison\/|assets\/fonts\/)/.test(path)&&!/^\/intelligence\/(?:src\/[a-z-]+\.mjs|catalog\/synthetic-v1\.json)$/.test(path))throw Error();
  const file=await realpath(resolve(root,'.'+path));
  if(!file.startsWith(root+sep)||!types[extname(file)])throw Error();
  const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404).end('Niet gevonden')}
}).listen(8081,'127.0.0.1',()=>console.log('Lokale engine http://127.0.0.1:8081/engine/'));
