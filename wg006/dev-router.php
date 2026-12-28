<?php
declare(strict_types=1);
// Explicit loopback-only development entrypoint. Never included by the production API.
if(getenv('WG006_LOCAL')!=='1'||!in_array($_SERVER['REMOTE_ADDR']??'',['127.0.0.1','::1'],true)
 ||($_SERVER['HTTP_HOST']??'')!=='127.0.0.1:8083'){http_response_code(404);exit;}
$private=getenv('WG_PRIVATE_DIR');
if(!$private||!is_file($private.'/WG006-LOCAL-ONLY')){http_response_code(404);exit;}
$root=dirname(__DIR__);$path=rawurldecode((string)parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH));
header('Cache-Control: no-store');header('X-Robots-Tag: noindex, nofollow');header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
if($path==='/wg006/api'){require __DIR__.'/api.php';exit;}
if($path==='/api/' && in_array($_GET['action']??'',['session','health','admin_login','admin_logout','admin_stats','admin_leads','admin_operations','admin_mail_status'],true)){
 // Only the existing authentication actions are available here.
 require $root.'/api/index.php';exit;
}
if($path==='/admin/'||$path==='/admin/index.html'){
 $html=file_get_contents($root.'/admin/index.html');
 echo str_replace('</nav>','<a class="nav-link" href="/wg006/admin">◫ <span>Expertdossiers</span></a></nav>',$html);exit;
}
if($path==='/wg006/admin'){header('Content-Type: text/html; charset=utf-8');readfile(__DIR__.'/admin.html');exit;}
if($path==='/prototype/'||$path==='/'){header('Content-Type: text/html; charset=utf-8');readfile($root.'/prototype/index.html');exit;}
$adminAssets=['/admin/admin.mjs'=>'text/javascript','/admin/admin.css'=>'text/css','/admin/operations.css'=>'text/css',
 '/admin/dashboard-v2.css'=>'text/css','/assets/brand-mark.svg'=>'image/svg+xml'];
if(isset($adminAssets[$path])){header('Content-Type: '.$adminAssets[$path]);readfile($root.$path);exit;}
if(str_contains($path,'..')||str_contains($path,"\0")||!preg_match('~^/(prototype|comparison|engine|intelligence/src|intelligence/catalog|wg006|assets/fonts)/[a-zA-Z0-9_./@-]+$~D',$path)){http_response_code(404);exit;}
$types=['mjs'=>'text/javascript','js'=>'text/javascript','css'=>'text/css','html'=>'text/html','json'=>'application/json','svg'=>'image/svg+xml','woff'=>'font/woff','woff2'=>'font/woff2','wasm'=>'application/wasm','gz'=>'application/gzip','png'=>'image/png','pdf'=>'application/pdf'];
$file=realpath($root.$path);$ext=pathinfo($path,PATHINFO_EXTENSION);
if(!$file||!str_starts_with($file,$root.'/')||!isset($types[$ext])||!is_file($file)){http_response_code(404);exit;}
header('Content-Type: '.$types[$ext]);readfile($file);
