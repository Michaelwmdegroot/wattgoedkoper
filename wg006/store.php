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
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_revisions (dossier_id $id NOT NULL, revision VARCHAR(8) NOT NULL, payload $text NOT NULL, created_at VARCHAR(20) NOT NULL, PRIMARY KEY(dossier_id,revision), FOREIGN KEY(dossier_id) REFERENCES wg006_dossiers(id) ON DELETE CASCADE)$suffix");
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_events (day VARCHAR(10) NOT NULL,event VARCHAR(40) NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(day,event))$suffix");
 $db->exec("CREATE TABLE IF NOT EXISTS wg006_report_mocks (request_hash $hash PRIMARY KEY,created_at VARCHAR(20) NOT NULL)$suffix");
 return $db;
}
function wg006_event(PDO $db,string $event): void {
 if(!in_array($event,['analysis_started','analysis_completed','analysis_partial','analysis_failed','report_viewed','pdf_action','report_email_mock','advice_requested','qualified','sale'],true))throw new RuntimeException('Invalid event');
 $sql=wg_is_mysql($db)?'INSERT INTO wg006_events(day,event,count) VALUES(?,?,1) ON DUPLICATE KEY UPDATE count=count+1'
  :'INSERT INTO wg006_events(day,event,count) VALUES(?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1';
 $q=$db->prepare($sql);
 $q->execute([(new DateTimeImmutable('now',new DateTimeZone('Europe/Amsterdam')))->format('Y-m-d'),$event]);
}
function wg006_due(DateTimeImmutable $at): string {
 $local=$at->setTimezone(new DateTimeZone('Europe/Amsterdam'))->modify('+1 day');
 while((int)$local->format('N')>5)$local=$local->modify('+1 day');
 return $local->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
}
function wg006_revision(array $r): string {
 unset($r['revision']);
 $json=json_encode($r,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_LINE_TERMINATORS|JSON_THROW_ON_ERROR);
 $h=2166136261;foreach(unpack('C*',$json) as $b){$h=(($h^$b)*16777619)&0xffffffff;}
 return sprintf('%08x',$h);
}
function wg006_report(array $r): array {
 $fail=static fn()=>wg_fail(422,'REPORT_INVALID','Controleer de rapportgegevens.');
 if(($r['schema']??'')!=='wg-report/2'||($r['ruleVersion']??'')!=='wg-comparison/1.1'
  ||!is_string($r['revision']??null)||!hash_equals(wg006_revision($r),$r['revision'])
  ||!in_array($r['mode']??'', ['market','synthetic'],true)
  ||!is_string($r['referenceTime']??null)||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$r['referenceTime'])
  ||!is_array($r['offers']??null)||!array_is_list($r['offers'])||count($r['offers'])<1||count($r['offers'])>5)$fail();
 $models=json_decode(file_get_contents(__DIR__.'/models.json'),true,512,JSON_THROW_ON_ERROR);
 $tech=['usable_kwh','nominal_kwh','inverter_kw','phase','ems','backup','expandable','warranty_years'];
 $statuses=['literal','derived','corrected','manual','unknown','conflict','uncertain','verified'];
 $number=static function($v,$max=1000000)use($fail){if($v!==null&&(!(is_int($v)||is_float($v))||!is_finite((float)$v)||$v<0||$v>$max))$fail();return $v;};
 $choice=static function($v,$list)use($fail){if($v!==null&&!in_array($v,$list,true))$fail();return $v;};
 $integer=static function($v,$max=10000000000)use($number,$fail){$number($v,$max);if($v!==null&&!is_int($v))$fail();return $v;};
 $offers=[];
 foreach($r['offers'] as $i=>$o){
  if(($o['id']??null)!==$i+1)$fail();
  $model=$choice($o['model']??null,$models);
  $config=$o['configuration']??null;
  if($config!==null&&($r['mode']!=='synthetic'||!is_string($config)||!preg_match('/^(?:demo-[a-z0-9-]+|cmp-Q[1-9])$/D',$config)))$fail();
  $t=[];foreach($tech as $k){
   $f=$o['technical'][$k]??null;if(!is_array($f)||!in_array($f['status']??'', $statuses,true))$fail();
   foreach(['value','original'] as $field){$v=$f[$field]??null;if(is_numeric($v)&&!is_string($v))$number($v,100000);else $choice($v,['included','supported','optional','absent']);}
   $page=$integer($f['page']??null,50);if($page===0)$fail();
   $t[$k]=['value'=>$f['value']??null,'status'=>$f['status'],'original'=>$f['original']??null,'page'=>$page];
  }
  $p=$o['price']??[];
  foreach(['validUntil','checkedAt'] as $k)if(($p[$k]??null)!==null&&(!is_string($p[$k])||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$p[$k])))$fail();
  $price=['totalInclMinor'=>$integer($p['totalInclMinor']??null),'basis'=>$choice($p['basis']??null,['confirmed','unknown']),
   'observedMinor'=>$integer($p['observedMinor']??null),'taxBasis'=>$choice($p['taxBasis']??null,['incl','excl','unknown']),
   'vatBps'=>$integer($p['vatBps']??null,10000),'oneOffMinor'=>$integer($p['oneOffMinor']??null),
   'oneOffBasis'=>$choice($p['oneOffBasis']??null,['included','extra','unknown']),'recurringMinor'=>$integer($p['recurringMinor']??null),
   'validUntil'=>$p['validUntil']??null,'checkedAt'=>$p['checkedAt']??null];
  $scope=$o['installation']??[];$w=$o['warranty']??[];
  $subset=static function($v,$allowed)use($fail){if(!is_array($v)||array_diff($v,$allowed))$fail();return array_values($v);};
  $offers[]=['id'=>$i+1,'model'=>$model,'configuration'=>$config,'technical'=>$t,'price'=>$price,
   'warranty'=>['coverage'=>$choice($w['coverage']??null,['product','product-installation']),
   'conditions'=>$subset($w['conditions']??[],['standaard']),'exclusions'=>$subset($w['exclusions']??[],['installatiefouten'])],
   'installation'=>['type'=>$choice($scope['type']??null,['material','standard-installation']),
   'inclusions'=>$subset($scope['inclusions']??[],['Materiaal','Plaatsing','Inbedrijfstelling','Meterkastwerk','Bekabeling']),
   'exclusions'=>$subset($scope['exclusions']??[],['Meterkastverzwaring','Bouwkundig werk','Extra bekabeling'])],
   'source'=>$choice($o['source']??null,['manual','document'])];
 }
 $s=$r['situation']??[];$situation=['phase'=>$choice($s['phase']??null,['1','3']),'goal'=>$choice($s['goal']??null,['self-use','backup','dynamic']),
  'solar'=>$choice($s['solar']??null,['yes','no']),'annual'=>$number($s['annual']??null),'generation'=>$number($s['generation']??null),'export'=>$number($s['export']??null),'interval'=>null];
 if(($s['interval']??null)!==null){$situation['interval']=[];foreach(['available','demand','hours'] as $k)$situation['interval'][$k]=$number($s['interval'][$k]??null);}
 $results=[];foreach(($r['results']??[]) as $i=>$v){
  if($i>=count($offers)||($v['id']??null)!==$i+1||!in_array($v['conclusion']??'',['attractive','cheaper-equivalent','cheaper-different','parity','expert','insufficient'],true))$fail();
  if($r['mode']==='market'&&!in_array($v['conclusion'],['expert','insufficient'],true))$fail();
  $alts=[];foreach(($v['alternatives']??[]) as $a){
   if($r['mode']!=='synthetic'||count($alts)>=3||!preg_match('/^price-Q[1-9]$/D',(string)($a['id']??'')))$fail();
   $alts[]=['id'=>$a['id'],'amountMinor'=>$integer($a['amountMinor']??null)];
  }
  $levels=$v['levels']??[];$validLevels=['identity'=>['Gevalideerd','Onbevestigd'],'technical'=>['Gevalideerd','Bronwaarden zonder volledige validatie'],
   'price'=>['Prijsbasis bevestigd','Onvoldoende bevestigd'],'equivalence'=>['Per alternatief gecontroleerd','Onvoldoende onderbouwd'],'availability'=>['Gevalideerd','Onbevestigd']];
  $cleanLevels=[];foreach($validLevels as $k=>$values)$cleanLevels[$k]=$choice($levels[$k]??null,$values);
  $results[]=['id'=>$i+1,'conclusion'=>$v['conclusion'],'missing'=>$subset($v['missing']??[],$tech),
   'attention'=>$subset($v['attention']??[],['phase','backup','conflict']),'alternatives'=>$alts,
   'strengths'=>$subset($v['strengths']??[],$tech),'levels'=>$cleanLevels,'questions'=>$subset($v['questions']??[],['missing','expert','price'])];
 }
 if(count($results)!==count($offers))$fail();
 $pairs=[];foreach(($r['pairs']??[]) as $p){
  $l=$p['left']??0;$h=$p['right']??0;
  if(!is_int($l)||!is_int($h)||$l<1||$h<=$l||$h>count($offers)||count($pairs)>=10||!is_bool($p['comparable']??null))$fail();
  $pairs[]=['left'=>$l,'right'=>$h,'comparable'=>$p['comparable'],'differenceMinor'=>$integer($p['differenceMinor']??null)];
 }
 if(count($pairs)!==count($offers)*(count($offers)-1)/2)$fail();
 $capacity=[];foreach(($r['capacity']??[]) as $i=>$c){
  if(($c['id']??null)!==$i+1||!in_array($c['status']??'',['limited','indicative'],true))$fail();
  $capacity[]=['id'=>$i+1,'status'=>$c['status'],'usable'=>$number($c['usable']??null),'nominal'=>$number($c['nominal']??null),'ceiling'=>$number($c['ceiling']??null)];
 }
 if(count($capacity)!==count($offers))$fail();
 $out=['schema'=>$r['schema'],'ruleVersion'=>$r['ruleVersion'],'referenceTime'=>$r['referenceTime'],'mode'=>$r['mode'],
  'situation'=>$situation,'offers'=>$offers,'results'=>$results,'pairs'=>$pairs,'capacity'=>$capacity,
  'guidance'=>['goal'=>$choice($r['guidance']['goal']??null,['self-use','backup','dynamic']),'needsInterval'=>(bool)($r['guidance']['needsInterval']??true)],
  'limitations'=>['Geen volledige marktvergelijking.','Controleer aansluiting, installatie en garantie met de installateur.'],'revision'=>$r['revision']];
 // Reject extra or noncanonical fields instead of retaining arbitrary input.
 if($out!==$r)$fail();
 return $out;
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
  unset($lead['idempotencyKey']);$lead['acceptedAt']=$now;$lead['consentText']='Lokale WG-006-demo, uitsluitend fictieve adviesaanvraag.';
  $q=$db->prepare('INSERT INTO leads(id,idempotency_hash,request_hash,created_at,updated_at,status,partner,payload,consent_version) VALUES(?,?,?,?,?,?,?,?,?)');
  $q->execute([$id,$hash,$request,$now,$now,'new','nivo',wg_encrypt($lead,$config),WG_CONSENT_VERSION]);
  $payload=['contact'=>['name'=>$name,'phone'=>$phone,'email'=>$email],'report'=>$report,
   'consent'=>['version'=>WG006_CONSENT,'purpose'=>'local-advice-review','at'=>$now]];
  $q=$db->prepare('INSERT INTO wg006_dossiers(id,report_revision,payload,owner_hash,state,consent_at,due_at) VALUES(?,?,?,?,?,?,?)');
  $q->execute([$id,$report['revision'],wg_encrypt($payload,$config),$owner,'new',$now,wg006_due(new DateTimeImmutable($now))]);
  $q=$db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)');$q->execute([$id,'new',$now,'consumer']);
  $db->prepare('INSERT INTO wg006_revisions(dossier_id,revision,payload,created_at) VALUES(?,?,?,?)')->execute([$id,$report['revision'],wg_encrypt($report,$config),$now]);
  wg_delivery_enqueue($db,$id,$now);$db->commit();
  return ['id'=>$id,'replayed'=>false];
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function wg006_revisions(PDO $db,array $config,string $id): array {
 $q=$db->prepare('SELECT revision,payload,created_at FROM wg006_revisions WHERE dossier_id=? ORDER BY created_at,revision');$q->execute([$id]);
 return array_map(static fn($r)=>['revision'=>$r['revision'],'createdAt'=>$r['created_at'],'report'=>wg_decrypt($r['payload'],$config)],$q->fetchAll());
}
function wg006_mock(PDO $db,array $config): array {
 return wg_delivery_process($db,$config,10,static function(array $envelope)use($db,$config){
  $id=$envelope['requestId'];
  $q=$db->prepare("SELECT d.payload,d.report_revision FROM wg006_dossiers d JOIN leads l ON l.id=d.id WHERE d.id=? AND d.withdrawn_at IS NULL AND l.status NOT IN ('closed','sold','unqualified')");
  $q->execute([$id]);$row=$q->fetch();
  if(!$row)return ['kind'=>'fail','error'=>'INVALID_CONSENT'];
  $payload=wg_decrypt($row['payload'],$config);
  if(($payload['consent']['version']??'')!==WG006_CONSENT||($payload['report']['revision']??'')!==$row['report_revision'])return ['kind'=>'fail','error'=>'INVALID_CONSENT'];
  // Reference and revision only. The authorized local advisor opens the protected dossier.
  return ['kind'=>'ack','reference'=>'MOCK-'.$id.'-'.$row['report_revision']];
 });
}
