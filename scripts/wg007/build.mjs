import {cp,mkdir,readFile,writeFile,rm,chmod} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {buildSeo} from './seo.mjs';
import {createHash} from 'node:crypto';
const root=process.cwd(),out=path.join(root,'dist-wg007');
if(!root.endsWith('/wattgoedkoper'))throw Error('Start vanuit de repositoryroot');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
async function put(src,dest=src){await mkdir(path.dirname(path.join(out,dest)),{recursive:true});await cp(path.join(root,src),path.join(out,dest),{recursive:true});}
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const legacy=tracked.filter(f=>/^(?:\.htaccess|404\.html|index\.html|privacy\.html|rekenmodel\.html|robots\.txt|sitemap\.xml|favicon\.ico|apple-touch-icon\.png|site\.webmanifest)$/.test(f)||/^(?:assets|kennis|nieuwsbrief|admin|api|lib)\//.test(f));
for(const f of legacy)await put(f);
for(const f of ['lib/offer-dossiers.php','lib/offer-report.php','lib/offer-market.php','lib/offer-models.json'])if(!legacy.includes(f))await put(f);
for(const f of ['deliver-leads.php','maintenance.php','operations.php','backup-create.php','backup-inspect.php','backup-preflight.php'])await put('scripts/'+f);
await put('release/offer-api.php','api/offertecheck.php');
for(const f of ['index.html','app.mjs','offer.css'])await put('release/offer/'+f,'offertecheck/'+f);
const rt='offertecheck/runtime/';
for(const f of ['engine/process.mjs','engine/model.mjs','engine/product-models.mjs','engine/ocr-host.js','engine/lang/eng.traineddata.gz','engine/lang/nld.traineddata.gz',
 'comparison/engine.mjs','comparison/view.mjs','comparison/quote-controls.mjs','intelligence/src/identify.mjs','intelligence/src/price-policy.mjs'])await put(f,rt+f);
await put('release/offer/report.mjs',rt+'report.mjs');
for(const f of ['Platform.php','Fields.php','Price.php','ReleasePolicy.php'])await put('intelligence/src/'+f,'intelligence/src/'+f);
for(const f of ['styles.css','journey.css'])await put('prototype/'+f,rt+f);
await put('prototype/inter-400.woff2',rt+'inter-400.woff2');
await put('assets/fonts/manrope.woff',rt+'assets/fonts/manrope.woff');
// The source CSS refers to ../assets/fonts; rewrite to the runtime-local asset directory.
for(const f of ['styles.css','journey.css']){
 const p=path.join(out,rt,f);let css=await readFile(p,'utf8');
 css=css.replaceAll('../assets/fonts/manrope.woff','./assets/fonts/manrope.woff').replace(/@font-face\{font-family:DM;[^}]+\}/g,'').replace(/font-family:DM,serif/g,'font-family:Manrope,Arial,sans-serif');
 await writeFile(p,css);
}
// The production runtime has no synthetic comparison mode or fixture registry.
const eng=path.join(out,rt,'comparison/engine.mjs');
await writeFile(eng,(await readFile(eng,'utf8'))
 .replaceAll("mode==='synthetic-test'?a.mode==='synthetic':a.mode==='market'&&a.g2_approved===true","a.mode==='market'&&a.g2_approved===true")
 .replace("snapshot.data_mode!==(mode==='synthetic-test'?'synthetic':'market')","snapshot.data_mode!=='market'")
 .replace("mode:mode==='synthetic-test'?'synthetic':'market'","mode:'market'"));
await writeFile(path.join(out,rt,'engine/product-models.mjs'),'export const PRODUCT_MODELS=Object.freeze('+await readFile('lib/offer-models.json','utf8')+');\n');
await writeFile(path.join(out,rt,'models.mjs'),'export default '+await readFile('lib/offer-models.json','utf8')+';\n');
for(const f of ['pdfjs-dist/build/pdf.mjs','pdfjs-dist/build/pdf.worker.mjs','tesseract.js/dist/tesseract.min.js',
 'tesseract.js/dist/worker.min.js','tesseract.js-core/tesseract-core-lstm.wasm.js','tesseract.js-core/tesseract-core-lstm.wasm']){
 await put('engine/node_modules/'+f,rt+'engine/node_modules/'+f);
}
for(const [pkg,file] of [['pdfjs-dist','LICENSE'],['tesseract.js','LICENSE.md'],['tesseract.js-core','LICENSE']]){
 await put('engine/node_modules/'+pkg+'/'+file,rt+'licenses/'+pkg+'.txt');
}
await put('assets/fonts/OFL-manrope.txt',rt+'licenses/manrope.txt');
await put('prototype/INTER-LICENSE.txt',rt+'licenses/inter.txt');
await writeFile(path.join(out,'offertecheck/.htaccess'),`<IfModule mod_headers.c>
Header always unset Content-Security-Policy
Header always set Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"
Header always set X-Robots-Tag "noindex, nofollow"
Header always set Cache-Control "no-store"
</IfModule>
<IfModule mod_mime.c>
AddType application/wasm .wasm
AddType application/gzip .gz
RemoveEncoding .gz
</IfModule>
<FilesMatch "^(eng|nld)\\.traineddata\\.gz$">
Require all granted
</FilesMatch>
`);
// The approved consumer entry becomes the candidate home. Preserve the existing
// energy planner at a stable, separately reviewable route.
const legacyHome=await readFile(path.join(out,'index.html'),'utf8');
await mkdir(path.join(out,'energieplanner'),{recursive:true});
await writeFile(path.join(out,'energieplanner/index.html'),legacyHome.replaceAll('https://wattgoedkoper.nl/\"','https://wattgoedkoper.nl/energieplanner/\"'));
const home=(await readFile('release/offer/index.html','utf8'))
 .replace('<meta name="robots" content="noindex,nofollow">','<link rel="canonical" href="https://wattgoedkoper.nl/"><meta name="description" content="Controleer je thuisbatterijofferte en vergelijk de gegevens van je offertes.">')
 .replaceAll('href="./','href="/offertecheck/').replaceAll('src="./','src="/offertecheck/');
await writeFile(path.join(out,'index.html'),home);
const sitemap=path.join(out,'sitemap.xml');
await writeFile(sitemap,(await readFile(sitemap,'utf8')).replace('</urlset>','<url><loc>https://wattgoedkoper.nl/energieplanner/</loc></url>\n</urlset>'));
await put('release/admin.html','admin/offerte.html');await put('release/admin.mjs','admin/offerte.mjs');
const admin=path.join(out,'admin/index.html');
await writeFile(admin,(await readFile(admin,'utf8')).replace('</nav>','<a class="nav-link" href="/admin/offerte.html">Offertedossiers</a></nav>'));

const ht=path.join(out,'.htaccess');await writeFile(ht,(await readFile(ht,'utf8')).replace('RewriteEngine On','RewriteEngine On\nRewriteRule ^intelligence(?:/|$) - [F,L]\nRewriteRule ^release-checksums\\.json$ - [F,L]'));
await buildSeo(out);
const files=[];
async function walk(dir){const {readdir}=await import('node:fs/promises');for(const e of await readdir(dir,{withFileTypes:true})){
 const p=path.join(dir,e.name);if(e.isDirectory())await walk(p);else files.push(p);
}}
await walk(out);
const manifest={schema:'wg-release/1',files:{}};
for(const f of files.sort()){manifest.files[path.relative(out,f)]=createHash('sha256').update(await readFile(f)).digest('hex');}
await writeFile(path.join(out,'release-checksums.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Release candidate:',files.length,'files',out);
