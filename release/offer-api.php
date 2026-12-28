<?php
declare(strict_types=1);
require_once dirname(__DIR__).'/lib/bootstrap.php';
require_once dirname(__DIR__).'/lib/offer-dossiers.php';
wg_headers();header('Cache-Control: no-store');ini_set('display_errors','0');
try{
 $config=wg_require_config(wg_config());$db=wg_db($config);wg_session($config);
 $action=$_GET['action']??'';
 if($action==='session'){
  wg_method('GET');wg_rate($db,$config,'offer_session',120,600);
  wg_json(['ok'=>true,'csrf'=>$_SESSION['csrf'],'adviceEnabled'=>wg_offer_enabled($config),
    'reviewOnly'=>wg_offer_review_only($config),'reviewHint'=>wg_offer_review_only($config)?($config['offer_review_hint']??''):null,'analyticsAvailable'=>($config['offer_analytics_approved']??false)===true,'consentVersion'=>WG_CONSENT_VERSION,'consentText'=>WG_CONSENT_TEXT,'profile'=>wg_offer_market($db,$config)?'full-intelligence':'second-opinion']);
 }
 if($action==='catalog'){
  wg_method('GET');$market=wg_offer_market($db,$config);
  if(!$market)wg_fail(404,'MARKET_NOT_RELEASED','Marktgegevens zijn nog niet vrijgegeven.');
  wg_json(['ok'=>true,'market'=>$market]);
 }
 if($action==='admin'){
  wg_auth($config);wg_method('GET');
  $rows=$db->query('SELECT d.*,l.created_at,l.payload AS lead_payload FROM offer_dossiers d JOIN leads l ON l.id=d.id ORDER BY l.created_at DESC LIMIT 200')->fetchAll();
  $out=[];foreach($rows as $r){
   $p=wg_decrypt($r['payload'],$config);$lead=wg_decrypt($r['lead_payload'],$config);$q=$db->prepare('SELECT state,actor,at FROM offer_history WHERE dossier_id=? ORDER BY id');$q->execute([$r['id']]);
   $out[]=['id'=>$r['id'],'state'=>$r['state'],'createdAt'=>$r['created_at'],'withdrawnAt'=>$r['withdrawn_at'],
    'report'=>$p['report'],'contact'=>['name'=>$lead['name'],'phone'=>$lead['phone'],'email'=>$lead['email']],'history'=>$q->fetchAll()];
  }
  wg_json(['ok'=>true,'dossiers'=>$out]);
 }
 $data=wg_input($config);
 if($action==='analytics-consent'){
  if(($config['offer_analytics_approved']??false)!==true||!is_bool($data['consent']??null))wg_fail(403,'ANALYTICS_DENIED','Meting is niet beschikbaar.');
  $_SESSION['offer_analytics']=$data['consent'];if(!$data['consent'])unset($_SESSION['offer_events']);
  wg_json(['ok'=>true]);
 }
 if($action==='event'){
  if(($config['offer_analytics_approved']??false)!==true||($_SESSION['offer_analytics']??false)!==true)wg_fail(403,'ANALYTICS_DENIED','Afzonderlijke toestemming vereist.');
  $event=$data['event']??'';$key=$data['key']??'';
  if(!in_array($event,['started','completed','partial','failed','report_viewed','pdf'],true)||!is_string($key)||!preg_match('/^[a-f0-9-]{36}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige meting.');
  if(count($_SESSION['offer_events']??[])>=128&&!isset($_SESSION['offer_events'][$key]))wg_fail(429,'LIMIT','Meetlimiet bereikt.');
  $events=$_SESSION['offer_events'][$key]??[];
  if($event!=='started'&&!isset($events['started']))wg_fail(409,'START_REQUIRED','Analyse is niet gestart.');
  if(in_array($event,['completed','partial','failed'],true)&&array_intersect(['completed','partial','failed'],array_keys($events))&&!isset($events[$event]))wg_fail(409,'OUTCOME_RECORDED','Uitkomst al geregistreerd.');
  if(!isset($events[$event])){wg_event($db,'offer_'.$event);$_SESSION['offer_events'][$key][$event]=true;}
  wg_json(['ok'=>true]);
 }
 if($action==='create'){
  wg_rate($db,$config,'offer_create',8,3600);
  $result=wg_offer_create($db,$config,$data,session_id());
  if(!$result['replayed']&&($config['offer_analytics_approved']??false)===true&&($_SESSION['offer_analytics']??false)===true){try{wg_event($db,'offer_advice_accepted');}catch(Throwable $ignored){/* A committed dossier remains accepted if optional measurement fails. */}}
  wg_json(['ok'=>true]+$result,$result['replayed']?200:201);
 }
 if($action==='recover'){
  $key=$data['key']??'';if(!is_string($key)||!preg_match('/^[A-Za-z0-9_-]{16,80}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige aanvraagcode.');
  $q=$db->prepare('SELECT id FROM leads WHERE idempotency_hash=?');$q->execute([hash_hmac('sha256',$key,$config['hmac_key'])]);$id=$q->fetchColumn();
  if(!$id)wg_fail(404,'NOT_FOUND','Geen aanvraag gevonden.');
  $row=wg_offer_owned($db,$config,$id,session_id());wg_json(['ok'=>true,'id'=>$id,'withdrawn'=>(bool)$row['withdrawn_at']]);
 }
 if($action==='withdraw'){
  if(!is_string($data['id']??null))wg_fail(422,'VALIDATION','Ongeldige referentie.');
  wg_offer_withdraw($db,$config,$data['id'],session_id());wg_json(['ok'=>true]);
 }
 if($action==='update'){
  if(!is_string($data['id']??null)||($data['consent']??false)!==true)wg_fail(422,'CONSENT_REQUIRED','Bevestig de wijziging.');
  wg_offer_update($db,$config,$data['id'],session_id(),$data['report']??[]);wg_json(['ok'=>true]);
 }
 if($action==='status'){
  wg_auth($config);$id=$data['id']??'';$state=$data['state']??'';
  if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id))wg_fail(422,'VALIDATION','Ongeldige referentie.');
  $db->beginTransaction();
  $q=$db->prepare('SELECT state,withdrawn_at FROM offer_dossiers WHERE id=?'.(wg_is_mysql($db)?' FOR UPDATE':''));$q->execute([$id]);$row=$q->fetch();
  $next=['new'=>['review','closed'],'review'=>['scheduled','attempted','closed'],'scheduled'=>['attempted','contacted','closed'],
    'attempted'=>['scheduled','contacted','closed'],'contacted'=>['qualified','unqualified','closed'],'qualified'=>['sold','closed'],'unqualified'=>['closed'],'sold'=>[],'closed'=>[]];
  if(!$row||$row['withdrawn_at']||!in_array($state,$next[$row['state']]??[],true)){ $db->rollBack();wg_fail(409,'STATUS_CONFLICT','Deze statuswijziging is niet toegestaan.');}
  $db->prepare('UPDATE offer_dossiers SET state=? WHERE id=?')->execute([$state,$id]);
  $leadState=in_array($state,['closed','unqualified','sold'],true)?'closed':'processing';
  $db->prepare('UPDATE leads SET status=?,updated_at=? WHERE id=?')->execute([$leadState,wg_offer_now(),$id]);
  if(in_array($state,['closed','unqualified','sold'],true)){
   $db->prepare("UPDATE delivery_outbox SET status='failed',last_error='INVALID_CONSENT',lease_until=NULL,updated_at=? WHERE lead_id=? AND status IN ('pending','processing')")->execute([wg_offer_now(),$id]);
   $db->prepare("UPDATE leads SET status='closed',updated_at=? WHERE id=?")->execute([wg_offer_now(),$id]);
  }
  wg_offer_history($db,$id,$state,'admin');$db->commit();wg_json(['ok'=>true]);
 }
 wg_fail(404,'NOT_FOUND','Onbekende actie.');
}catch(WgHttpError $e){if(isset($db)&&$db->inTransaction())$db->rollBack();wg_json(['ok'=>false,'error'=>['code'=>$e->errorCode,'message'=>$e->getMessage()]],$e->status);}
catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();wg_json(['ok'=>false,'error'=>['code'=>'UNAVAILABLE','message'=>'De aanvraag kan momenteel niet worden verwerkt.']],503);}
