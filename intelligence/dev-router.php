<?php
declare(strict_types=1);
// Only started explicitly on loopback by start-review.sh. Never included by production.
if (getenv('WG_INTEL_REVIEW')!=='1' || !in_array($_SERVER['REMOTE_ADDR']??'',['127.0.0.1','::1'],true)) { http_response_code(404); exit; }
$root=dirname(__DIR__);
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
if ($path==='/admin/' || $path==='/admin/index.html') {
 $html=file_get_contents($root.'/admin/index.html');
 $html=str_replace('</nav>','<a class="nav-link" href="/admin/intelligence">◫ <span>Product &amp; Market Intelligence</span></a></nav>',$html);
 echo $html;exit;
}
if ($path==='/admin/intelligence') { readfile(__DIR__.'/admin.html'); exit; }
$static=['/admin/admin.mjs'=>'text/javascript','/admin/operations.css'=>'text/css','/admin/dashboard-v2.css'=>'text/css','/assets/brand-mark.svg'=>'image/svg+xml','/admin/admin.css'=>'text/css','/assets/fonts/manrope.woff'=>'font/woff','/assets/fonts/dm-serif-display.woff'=>'font/woff'];
if ($path==='/intelligence/admin.mjs') {header('Content-Type: text/javascript');readfile(__DIR__.'/admin.mjs');exit;}
if (isset($static[$path])) {header('Content-Type: '.$static[$path]);readfile($root.$path);exit;}
if ($path==='/api/' || $path==='/api/index.php') {
 $action=$_GET['action']??'';
 if (in_array($action,['session','admin_login','admin_logout'],true)) {require $root.'/api/index.php';exit;}
}
if ($path!=='/intelligence/api') {http_response_code(404);exit;}
require $root.'/lib/bootstrap.php';
require __DIR__.'/src/Platform.php';
require __DIR__.'/src/Access.php';
wg_headers();
try {
 $config=wg_require_config(wg_config());wg_auth($config);
 $role=$config['intelligence_role']??'';
 if(!WattGoedkoper\Intelligence\Access::allows($role,'read'))wg_fail(403,'ROLE_DENIED','Geen toegang.');
 $db=new PDO('sqlite:'.wg_private_dir().'/intelligence.sqlite');
 $db->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
 $platform=new WattGoedkoper\Intelligence\Platform($db);
 if ($_SERVER['REQUEST_METHOD']==='GET') {
  $tables=['observations'=>'wi_observation','families'=>'wi_family','categories'=>'wi_category','listings'=>'wi_listing','scopes'=>'wi_scope','compatibility'=>'wi_compatibility','warranties'=>'wi_warranty','brand'=>'wi_brand','models'=>'wi_model','configurations'=>'wi_configuration','components'=>'wi_component','aliases'=>'wi_alias','prices'=>'wi_price','providers'=>'wi_provider','sources'=>'wi_source','imports'=>'wi_import','reviews'=>'wi_review','facts'=>'wi_fact','releases'=>'wi_release','active'=>'wi_active','audit'=>'wi_audit'];
  $data=[];foreach($tables as $key=>$table)$data[$key]=$db->query("SELECT * FROM $table")->fetchAll(PDO::FETCH_ASSOC);
  $data['default_manifest']=json_decode(file_get_contents(wg_private_dir().'/manifest.json'),true,512,JSON_THROW_ON_ERROR);
  if(isset($_GET['manifest']))wg_json(['ok'=>true,'data'=>['default_manifest'=>$data['default_manifest']]]);
  wg_json(['ok'=>true,'data'=>$data]);
 }
 $input=wg_input($config);$action=$input['action']??'';
 if(!is_string($action)||!WattGoedkoper\Intelligence\Access::allows($role,$action))wg_fail(403,'ROLE_DENIED','Geen toegang tot deze actie.');$at=(new DateTimeImmutable('now',new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.u\Z');
 if ($action==='import') {
  if(!is_array($input['bundle']??null))throw new RuntimeException('Ongeldige import');
  $platform->importBundle($input['bundle'],$config['admin_username'],$at);
 } elseif ($action==='draft') {
  if(!is_array($input['record']??null))throw new RuntimeException('Ongeldig concept');
  if(($input['type']??'')==='configuration_component')$platform->attachComponent($input['record'],$config['admin_username'],$at);
  else $platform->draft((string)($input['type']??''),$input['record'],$config['admin_username'],$at);
 } elseif ($action==='review') {
  $type=$input['type']??'';$id=$input['id']??'';$decision=$input['decision']??'';$reason=trim((string)($input['reason']??''));
  $tables=['technical'=>'wi_listing','commercial'=>'wi_listing','observation'=>'wi_observation','fact'=>'wi_fact','price'=>'wi_price','alias'=>'wi_alias','brand'=>'wi_brand','family'=>'wi_family','model'=>'wi_model','configuration'=>'wi_configuration','component'=>'wi_component','source'=>'wi_source','provider'=>'wi_provider','listing'=>'wi_listing','compatibility'=>'wi_compatibility','warranty'=>'wi_warranty','scope'=>'wi_scope'];
  if (!isset($tables[$type])||!is_string($id)||strlen($id)>96||$reason===''||strlen($reason)>300) throw new RuntimeException('Ongeldig besluit');
  $q=$db->prepare('SELECT id FROM '.$tables[$type].' WHERE id=?');$q->execute([$id]);if (!$q->fetchColumn())throw new RuntimeException('Onbekend record');
  $platform->review(bin2hex(random_bytes(16)),$type,$id,$decision,$config['admin_username'].' · '.$reason,$at);
 } elseif ($action==='release') {
  $id='local-'.bin2hex(random_bytes(8));$review='review-'.bin2hex(random_bytes(8));
  $platform->review($review,'release',$id,'approved',$config['admin_username'],$at);
  $manifest=$input['manifest']??null;$mode=$input['mode']??'synthetic';
  if(!is_array($manifest)||!array_is_list($manifest)||count($manifest)>500)throw new RuntimeException('Ongeldig manifest');
  $platform->release($id,$manifest,$review,$at,$mode);
  $db->prepare("UPDATE wi_active SET release_id=? WHERE id='catalog'")->execute([$id]);
 } elseif ($action==='rollback') {
  $id=$input['id']??'';$platform->currentExport($id,$at);
  $db->prepare("UPDATE wi_active SET release_id=? WHERE id='catalog'")->execute([$id]);
  $platform->review(bin2hex(random_bytes(16)),'release',$id,'approved',$config['admin_username'].' rollback',$at);
 } else throw new RuntimeException('Onbekende actie');
 $snapshot=$platform->export($db->query("SELECT release_id FROM wi_active WHERE id='catalog'")->fetchColumn());
 // The consumer endpoint projects the active immutable release against current decisions on every read.
 wg_json(['ok'=>true]);
} catch (WgHttpError $e) {wg_json(['ok'=>false,'error'=>['message'=>$e->getMessage()]],$e->status);}
catch (Throwable $e) {wg_json(['ok'=>false,'error'=>['message'=>'Actie geweigerd. Controleer het besluit en de referenties.']],422);}
