<?php
declare(strict_types=1);
require_once dirname(__DIR__).'/lib/bootstrap.php';
require_once dirname(__DIR__).'/lib/delivery.php';
const WG006_CONSENT='wg006-local-v1';
const WG006_STATES=['new','review','scheduled','attempted','contacted','qualified','unqualified','closed','sold'];
function wg006_now(): string {return gmdate('Y-m-d\TH:i:s\Z');}
function wg006_db(array $config): PDO {
 $mysql=isset($config['database']);
 if(($config['origin']??'')!=='http://127.0.0.1:8083'||!is_file($config['private_dir'].'/WG006-LOCAL-ONLY'))throw new RuntimeException('Local sandbox required');
 if($mysql){
  $socket=getenv('WG006_TEST_MYSQL_SOCKET')?:'';$settings=$config['database'];
  if(!preg_match('~^/tmp/wg4-mariadb-[A-Za-z0-9]+/mysql\.sock$~D',$socket)||!file_exists($socket)
   ||ini_get('pdo_mysql.default_socket')!==$socket||($settings['host']??'')!=='localhost'
   ||($settings['name']??'')!=='wattgoedkoper_ci'||($settings['user']??'')!=='wattgoedkoper_ci')throw new RuntimeException('Isolated test socket required');
 }
 $db=wg_db($config);
 $id=$mysql?'VARCHAR(32)':'TEXT';$text=$mysql?'LONGTEXT':'TEXT';$hash=$mysql?'CHAR(64)':'TEXT';
 $serial=$mysql?'BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY':'INTEGER PRIMARY KEY AUTOINCREMENT';
 $suffix=$mysql?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':'';
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_dossiers (
  id $id PRIMARY KEY, report_revision VARCHAR(8) NOT NULL, payload $text NOT NULL, owner_hash $hash NOT NULL, state VARCHAR(20) NOT NULL, consent_at VARCHAR(20) NOT NULL,
  withdrawn_at VARCHAR(20), due_at VARCHAR(20) NOT NULL, FOREIGN KEY(id) REFERENCES leads(id) ON DELETE CASCADE)$suffix");
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_history (id $serial,dossier_id $id NOT NULL, state VARCHAR(30) NOT NULL, at VARCHAR(20) NOT NULL, actor VARCHAR(20) NOT NULL,
  FOREIGN KEY(dossier_id) REFERENCES wg006_dossiers(id) ON DELETE CASCADE)$suffix");
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_events (day VARCHAR(10) NOT NULL,event VARCHAR(40) NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(day,event))$suffix");
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_report_mocks (request_hash $hash PRIMARY KEY,created_at VARCHAR(20) NOT NULL)$suffix");
 return $db;
}
function wg006_event(PDO $db,string $event): void {
 if(!in_array($event,['analysis_started','analysis_completed','analysis_partial','analysis_failed','report_viewed','pdf_action','report_email_mock','advice_requested','qualified','sale'],true))throw new RuntimeException('Invalid event');
 $sql=wg_is_mysql($db)?'INSERT INTO wg006_events(day,event,count) VALUES(?,?,1) ON DUPLICATE KEY UPDATE count=count+1'
  :'INSERT INTO wg006_events(day,event,count) VALUES(?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1';
 $q=$db->prepare($sql);
 $q->execute([gmdate('Y-m-d'),$event]);
}
function wg006_due(DateTimeImmutable $at): string {
 $local=$at->setTimezone(new DateTimeZone('Europe/Amsterdam'))->modify('+1 day');
 while((int)$local->format('N')>5)$local=$local->modify('+1 day');
 return $local->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
}
function wg006_report(array $r): array {
 $fail=static fn()=>wg_fail(422,'REPORT_INVALID','Controleer de rapportgegevens.');
 if(($r['schema']??'')!=='wg-report/1'||!preg_match('/^[a-f0-9]{8}$/D',(string)($r['revision']??''))
  ||!in_array($r['mode']??'', ['market','synthetic'],true)||($r['ruleVersion']??'')!=='wg-comparison/1.1'
  ||!is_string($r['referenceTime']??null)||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$r['referenceTime'])
  ||!is_array($r['offers']??null)||!array_is_list($r['offers'])||count($r['offers'])<1||count($r['offers'])>5)$fail();
 $tech=['usable_kwh','nominal_kwh','inverter_kw','phase','ems','backup','expandable','warranty_years'];
 $statuses=['literal','derived','corrected','manual','unknown','conflict','uncertain','verified'];
 $offers=[];
 foreach($r['offers'] as $i=>$o){
  if(($o['id']??null)!==$i+1||!in_array($o['source']??'', ['manual','document'],true))$fail();
  $t=[];foreach($tech as $k){
   $f=$o['technical'][$k]??null;$v=$f['value']??null;$s=$f['status']??'';
   if(!in_array($s,$statuses,true)||($v!==null&&!(is_int($v)||is_float($v))&&!in_array($v,['included','supported','optional','absent'],true))
    ||(is_numeric($v)&&(!is_finite((float)$v)||$v<0||$v>100000)))$fail();
   $original=$f['original']??null;
   if($original!==null&&!is_int($original)&&!is_float($original)&&!in_array($original,['included','supported','optional','absent'],true))$fail();
   if(is_numeric($original)&&($original<0||$original>100000))$fail();
   $page=$f['page']??null;if($page!==null&&(!is_int($page)||$page<1||$page>50))$fail();
   $t[$k]=['value'=>$v,'status'=>$s,'original'=>$original,'page'=>$page];
  }
  $p=$o['price']['totalInclMinor']??null;$basis=$o['price']['basis']??'';
  if(($p!==null&&(!is_int($p)||$p<0||$p>10000000000))||!in_array($basis,['confirmed','unknown'],true))$fail();
  $model=$o['model']??null;
  if($model!==null&&(!is_string($model)||!preg_match('/^(?:HYXI|AlphaESS|Sigenergy|Demo) (?:AURA Q9|Q9|SMILE|SigenStor|HomeCell 9)$/iD',$model)))$fail();
  $observed=$o['price']['observedMinor']??null;$tax=$o['price']['taxBasis']??'unknown';
  if(($observed!==null&&(!is_int($observed)||$observed<0||$observed>10000000000))||!in_array($tax,['incl','excl','unknown'],true))$fail();
  $scope=$o['installation']??[];$type=$scope['type']??null;
  if($type!==null&&!in_array($type,['material','standard-installation'],true))$fail();
  $inc=array_values(array_intersect(['Materiaal','Plaatsing','Inbedrijfstelling','Meterkastwerk','Bekabeling'],is_array($scope['inclusions']??null)?$scope['inclusions']:[]));
  $exc=array_values(array_intersect(['Meterkastverzwaring','Bouwkundig werk','Extra bekabeling'],is_array($scope['exclusions']??null)?$scope['exclusions']:[]));
  $w=$o['warranty']??[];$coverage=$w['coverage']??null;
  if($coverage!==null&&!in_array($coverage,['product','product-installation'],true))$fail();
  $warranty=['coverage'=>$coverage,'conditions'=>in_array('standaard',is_array($w['conditions']??null)?$w['conditions']:[],true)?['standaard']:[],
   'exclusions'=>in_array('installatiefouten',is_array($w['exclusions']??null)?$w['exclusions']:[],true)?['installatiefouten']:[]];
  $offers[]=['id'=>$i+1,'model'=>$model,'warranty'=>$warranty,'technical'=>$t,'price'=>['totalInclMinor'=>$p,'basis'=>$basis,'observedMinor'=>$observed,'taxBasis'=>$tax],
   'installation'=>['type'=>$type,'inclusions'=>$inc,'exclusions'=>$exc],'source'=>$o['source']];
 }
 $s=$r['situation']??[];$situation=[];
 foreach(['phase'=>['1','3'],'goal'=>['self-use','backup','dynamic'],'solar'=>['yes','no']] as $k=>$allowed){
  $v=$s[$k]??null;if($v!==null&&!in_array($v,$allowed,true))$fail();$situation[$k]=$v;
 }
 foreach(['annual','generation','export'] as $k){
  $v=$s[$k]??null;if($v!==null&&(!(is_int($v)||is_float($v))||$v<0||$v>1000000))$fail();$situation[$k]=$v;
 }
 $interval=$s['interval']??null;$situation['interval']=null;
 if($interval!==null){
  if(!is_array($interval))$fail();$iv=[];
  foreach(['available','demand','hours'] as $k){$v=$interval[$k]??null;if($v!==null&&(!(is_int($v)||is_float($v))||$v<0||$v>1000000))$fail();$iv[$k]=$v;}
  $situation['interval']=$iv;
 }
 $results=[];$allowed=['attractive','cheaper-equivalent','cheaper-different','parity','expert','insufficient'];
 foreach(($r['results']??[]) as $i=>$v){
  if($i>=count($offers)||($v['id']??null)!==$i+1||!in_array($v['conclusion']??'',$allowed,true)||!is_array($v['missing']??null))$fail();
  $missing=array_values(array_intersect($tech,$v['missing']));$alts=[];
  foreach(($v['alternatives']??[]) as $a){
   // No market alternatives enter local dossiers while G2 is open.
   if($r['mode']!=='synthetic'||count($alts)>=3||!preg_match('/^price-Q[1-9]$/D',(string)($a['id']??''))||!is_int($a['amountMinor']??null)||$a['amountMinor']<0)$fail();
   $alts[]=['id'=>$a['id'],'amountMinor'=>$a['amountMinor']];
  }
  if($r['mode']==='market'&&!in_array($v['conclusion'],['expert','insufficient'],true))$fail();
  $attention=array_values(array_intersect(['phase','backup','conflict'],is_array($v['attention']??null)?$v['attention']:[]));
  $results[]=['id'=>$i+1,'conclusion'=>$v['conclusion'],'missing'=>$missing,'attention'=>$attention,'alternatives'=>$alts];
 }
 if(count($results)!==count($offers))$fail();
 $pairs=[];foreach(($r['pairs']??[]) as $p){
  if(count($pairs)>=10||!is_int($p['left']??null)||!is_int($p['right']??null)||$p['left']<1||$p['right']>count($offers)||!is_bool($p['comparable']??null)
   ||(($p['differenceMinor']??null)!==null&&(!is_int($p['differenceMinor'])||$p['differenceMinor']<0)))$fail();
  $pairs[]=array_intersect_key($p,array_flip(['left','right','comparable','differenceMinor']));
 }
 $capacity=[];foreach(($r['capacity']??[]) as $c){
  if(count($capacity)>=count($offers)||!is_int($c['id']??null)||!in_array($c['status']??'',['limited','indicative'],true))$fail();
  foreach(['usable','nominal'] as $k)if(($c[$k]??null)!==null&&(!is_numeric($c[$k])||$c[$k]<0||$c[$k]>100000))$fail();
  $capacity[]=array_intersect_key($c,array_flip(['id','status','usable','nominal']));
 }
 return ['schema'=>$r['schema'],'ruleVersion'=>$r['ruleVersion'],'referenceTime'=>$r['referenceTime'],'mode'=>$r['mode'],
  'situation'=>$situation,'offers'=>$offers,'results'=>$results,'pairs'=>$pairs,'capacity'=>$capacity,
  'limitations'=>['Geen volledige marktvergelijking.','Controleer aansluiting, installatie en garantie met de installateur.'],'revision'=>$r['revision']];
}
function wg006_create(PDO $db,array $config,array $input,string $session): array {
 if(($input['consent']??null)!==true||($input['consentVersion']??'')!==WG006_CONSENT)wg_fail(422,'CONSENT_REQUIRED','Bevestig de vrijwillige adviesaanvraag.');
 $name=$input['name']??'';$phone=$input['phone']??'';$email=$input['email']??'';
 if($name!=='Demo Consument'||$phone!=='+31000000000'||!in_array($email,['','demo@example.test'],true))wg_fail(422,'SYNTHETIC_ONLY','Gebruik uitsluitend de aangegeven fictieve contactgegevens.');
 $report=wg006_report($input['report']??[]);
 $key=$input['key']??'';if(!is_string($key)||!preg_match('/^[a-f0-9-]{36}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige aanvraagcode.');
 $hash=hash_hmac('sha256',$key,$config['hmac_key']);$owner=hash_hmac('sha256',$session,$config['hmac_key']);
 $request=hash_hmac('sha256',json_encode([$name,$phone,$email,$report],JSON_THROW_ON_ERROR),$config['hmac_key']);
 $db->beginTransaction();
 try{
  $q=$db->prepare('SELECT l.id,l.request_hash,d.owner_hash,d.withdrawn_at FROM leads l JOIN wg006_dossiers d ON d.id=l.id WHERE l.idempotency_hash=?');
  $q->execute([$hash]);$old=$q->fetch();
  if($old){
   $db->rollBack();
   if(!hash_equals($old['request_hash'],$request)||!hash_equals($old['owner_hash'],$owner)||$old['withdrawn_at'])wg_fail(409,'IDEMPOTENCY_CONFLICT','Deze aanvraagcode hoort bij een andere of ingetrokken aanvraag.');
   return ['id'=>$old['id'],'replayed'=>true];
  }
  $id='WG-'.strtoupper(bin2hex(random_bytes(6)));$now=wg006_now();
  // Existing NIVO envelope is reused only with an injected, non-network mock.
  $lead=wg_validate_lead(['idempotencyKey'=>$key,'name'=>$name,'phone'=>$phone,'email'=>$email,'consent'=>true,
   'consentVersion'=>WG_CONSENT_VERSION,'partner'=>'nivo','interests'=>['battery'],'summary'=>['modelVersion'=>'wg-report-1']]);
  unset($lead['idempotencyKey']);$lead['acceptedAt']=$now;
  $q=$db->prepare('INSERT INTO leads(id,idempotency_hash,request_hash,created_at,updated_at,status,partner,payload,consent_version) VALUES(?,?,?,?,?,?,?,?,?)');
  $q->execute([$id,$hash,$request,$now,$now,'new','nivo',wg_encrypt($lead,$config),WG_CONSENT_VERSION]);
  $payload=['contact'=>['name'=>$name,'phone'=>$phone,'email'=>$email],'report'=>$report,
   'consent'=>['version'=>WG006_CONSENT,'purpose'=>'local-advice-review','at'=>$now]];
  $q=$db->prepare('INSERT INTO wg006_dossiers(id,report_revision,payload,owner_hash,state,consent_at,due_at) VALUES(?,?,?,?,?,?,?)');
  $q->execute([$id,$report['revision'],wg_encrypt($payload,$config),$owner,'new',$now,wg006_due(new DateTimeImmutable($now))]);
  $q=$db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)');$q->execute([$id,'new',$now,'consumer']);
  wg_delivery_enqueue($db,$id,$now);wg006_event($db,'advice_requested');$db->commit();
  return ['id'=>$id,'replayed'=>false];
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function wg006_mock(PDO $db,array $config): array {
 return wg_delivery_process($db,$config,10,static fn(array $envelope)=>['kind'=>'ack','reference'=>'MOCK-'.$envelope['requestId']]);
}
