import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.woff':'font/woff','.woff2':'font/woff2','.gz':'application/gzip','.wasm':'application/wasm','.svg':'image/svg+xml','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg'};
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'");
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
 try{
  let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(path==='/')path='/engine/';
  if(path.endsWith('/'))path+='index.html';
  if(!/^\/(engine\/|prototype\/|assets\/fonts\/)/.test(path))throw Error();
  const file=await realpath(resolve(root,'.'+path));
  if(!file.startsWith(root+sep)||!types[extname(file)])throw Error();
  const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404).end('Niet gevonden')}
}).listen(8081,'127.0.0.1',()=>console.log('Lokale engine http://127.0.0.1:8081/engine/'));
