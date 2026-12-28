<?php
// Loopback-only preview of the built artifact. Never deploy this router.
if(getenv('WG007_REVIEW')==='1')require __DIR__.'/../../tests/wg007-review-guard.php';
$root=realpath(__DIR__.'/../../dist-wg007');
$path=rawurldecode(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH)??'/');
if(!$root||str_contains($path,'..')||preg_match('~(?:^|/)\.|^/(?:lib|scripts|intelligence)(?:/|$)|^/release-checksums\.json$~',$path)){http_response_code(404);exit;}
if($path==='/api/'||$path==='/api')$path='/api/index.php';
$f=realpath($root.$path);
if($f&&is_dir($f))$f=realpath($f.'/index.html');
if(!$f||!str_starts_with($f,$root.'/')||!is_file($f)){http_response_code(404);exit('Not found');}
header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow');
$csp="default-src 'self'; script-src 'self'".(str_starts_with($path,'/offertecheck/')?" 'wasm-unsafe-eval'":"")."; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
header('Content-Security-Policy: '.$csp);
if(str_starts_with($path,'/offertecheck/')||str_starts_with($path,'/admin/'))header('X-Robots-Tag: noindex, nofollow');
if(str_ends_with($f,'.php')){require $f;return true;}
$ext=pathinfo($f,PATHINFO_EXTENSION);
$types=['html'=>'text/html; charset=utf-8','mjs'=>'text/javascript','js'=>'text/javascript','css'=>'text/css','json'=>'application/json','wasm'=>'application/wasm','gz'=>'application/gzip','woff'=>'font/woff','woff2'=>'font/woff2','svg'=>'image/svg+xml','xml'=>'application/xml','txt'=>'text/plain'];
if(isset($types[$ext]))header('Content-Type: '.$types[$ext]);
readfile($f);return true;
