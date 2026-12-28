<?php
declare(strict_types=1);
require __DIR__.'/store.php';
wg_headers();ini_set('display_errors','0');
try{
 $config=wg_require_config(wg_config());$db=wg006_db($config);wg_session($config);
 $action=$_GET['action']??'';
 if($action==='session'){wg_method('GET');wg_json(['ok'=>true,'csrf'=>$_SESSION['csrf'],'authenticated'=>!empty($_SESSION['admin'])]);}
 $data=wg_input($config);
 if($action==='create'){
  wg_rate($db,$config,'wg006_create_global',300,3600);wg_rate($db,$config,'wg006_create_'.substr(hash('sha256',session_id()),0,16),30,3600);
  $result=wg006_create($db,$config,$data,session_id());
  // Only an injected local mock is ever invoked. Durable receipt precedes mock delivery.
  wg006_mock($db,$config);
  wg_json(['ok'=>true]+$result, $result['replayed']?200:201);
 }
 if($action==='recover'){
  $key=$data['key']??'';if(!is_string($key)||!preg_match('/^[a-f0-9-]{36}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige aanvraagcode.');
  $hash=hash_hmac('sha256',$key,$config['hmac_key']);$owner=hash_hmac('sha256',session_id(),$config['hmac_key']);
  $q=$db->prepare('SELECT d.id,d.report_revision,d.withdrawn_at FROM wg006_dossiers d JOIN leads l ON l.id=d.id WHERE l.idempotency_hash=? AND d.owner_hash=?');
  $q->execute([$hash,$owner]);$row=$q->fetch();if(!$row)wg_fail(404,'NOT_FOUND','Geen opgeslagen aanvraag gevonden.');
  wg_json(['ok'=>true,'id'=>$row['id'],'revision'=>$row['report_revision'],'withdrawn'=>(bool)$row['withdrawn_at']]);
 }
 if($action==='update'){
  if(($data['consent']??null)!==true||($data['consentVersion']??'')!==WG006_CONSENT
   ||($data['name']??'')!=='Demo Consument'||($data['phone']??'')!=='+31000000000'
   ||!in_array($data['email']??'',['','demo@example.test'],true))wg_fail(422,'CONSENT_REQUIRED','Bevestig de fictieve aanvraag.');
  $report=wg006_report($data['report']??[]);$id=$data['id']??'';
  if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id))wg_fail(422,'VALIDATION','Ongeldige referentie.');
  $owner=hash_hmac('sha256',session_id(),$config['hmac_key']);
  $db->beginTransaction();$q=$db->prepare('SELECT payload,report_revision FROM wg006_dossiers WHERE id=? AND owner_hash=? AND withdrawn_at IS NULL AND state NOT IN (\'closed\',\'sold\',\'unqualified\')'.(wg_is_mysql($db)?' FOR UPDATE':''));
  $q->execute([$id,$owner]);$row=$q->fetch();if(!$row){$db->rollBack();wg_fail(404,'NOT_FOUND','Actief dossier niet gevonden.');}
  if($row['report_revision']!==$report['revision']){
   $payload=wg_decrypt($row['payload'],$config);$payload['report']=$report;
   $old=$db->prepare('SELECT payload FROM wg006_revisions WHERE dossier_id=? AND revision=?');$old->execute([$id,$report['revision']]);$prior=$old->fetchColumn();
   if($prior!==false&&wg_decrypt($prior,$config)!==$report){$db->rollBack();wg_fail(409,'REVISION_CONFLICT','Rapportrevisie conflicteert.');}
   if($prior===false)$db->prepare('INSERT INTO wg006_revisions(dossier_id,revision,payload,created_at) VALUES(?,?,?,?)')->execute([$id,$report['revision'],wg_encrypt($report,$config),wg006_now()]);
   $db->prepare('UPDATE wg006_dossiers SET payload=?,report_revision=? WHERE id=? AND withdrawn_at IS NULL')->execute([wg_encrypt($payload,$config),$report['revision'],$id]);
   $db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)')->execute([$id,'report_updated',wg006_now(),'consumer']);
  }
  $db->commit();wg_json(['ok'=>true,'id'=>$id]);
 }
 if($action==='withdraw'){
  $id=$data['id']??'';if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id))wg_fail(422,'VALIDATION','Ongeldige referentie.');
  $owner=hash_hmac('sha256',session_id(),$config['hmac_key']);$now=wg006_now();
  $db->beginTransaction();$q=$db->prepare('SELECT withdrawn_at FROM wg006_dossiers WHERE id=? AND owner_hash=?'.(wg_is_mysql($db)?' FOR UPDATE':''));
  $q->execute([$id,$owner]);$row=$q->fetch();if(!$row){$db->rollBack();wg_fail(404,'NOT_FOUND','Aanvraag niet gevonden.');}
  if(!$row['withdrawn_at']){
   $db->prepare("UPDATE wg006_dossiers SET withdrawn_at=?,state='closed' WHERE id=?")->execute([$now,$id]);
   $db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)')->execute([$id,'withdrawn',$now,'consumer']);
   $db->prepare("UPDATE leads SET status='closed',updated_at=? WHERE id=?")->execute([$now,$id]);
   $db->prepare("UPDATE delivery_outbox SET status='failed',last_error='INVALID_CONSENT',lease_until=NULL WHERE lead_id=? AND status IN ('pending','processing')")->execute([$id]);
  }
  $db->commit();wg_json(['ok'=>true,'id'=>$id,'withdrawn'=>true]);
 }
 if($action==='analytics'){
  if(!is_bool($data['consent']??null))wg_fail(422,'VALIDATION','Ongeldige keuze.');
  $key=$data['key']??'';if(!is_string($key)||!preg_match('/^[a-f0-9-]{36}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige analysecode.');
  if(count($_SESSION['wg006_analytics']??[])>=16&&!isset($_SESSION['wg006_analytics'][$key]))wg_fail(429,'LIMIT','Meetlimiet bereikt.');
  $_SESSION['wg006_analytics'][$key]=$data['consent'];
  wg_json(['ok'=>true]);
 }
 if($action==='event'){

  $event=$data['event']??'';if(!in_array($event,['analysis_started','analysis_completed','analysis_partial','analysis_failed','report_viewed','pdf_action'],true))wg_fail(422,'VALIDATION','Onbekende gebeurtenis.');
  // Session-scoped deduplication for repeat renders, without analytics identifiers.
  $key=$data['key']??'';if(!is_string($key)||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige code.');
  if(($_SESSION['wg006_analytics'][$key]??false)!==true)wg_fail(403,'ANALYTICS_CONSENT','Afzonderlijke toestemming vereist.');
  $terminal=in_array($event,['analysis_completed','analysis_partial','analysis_failed'],true);
  if($terminal&&!isset($_SESSION['wg006_events']['analysis_started:'.$key]))wg_fail(409,'START_REQUIRED','Analyse is niet gestart.');
  if($terminal&&isset($_SESSION['wg006_outcomes'][$key])&&$_SESSION['wg006_outcomes'][$key]!==$event)wg_fail(409,'OUTCOME_RECORDED','Analyse-uitkomst is al vastgelegd.');
  $bucket=$event.':'.$key;
  if(count($_SESSION['wg006_events']??[])>=256&&!isset($_SESSION['wg006_events'][$bucket]))wg_fail(429,'LIMIT','Meetlimiet bereikt.');
  if(!isset($_SESSION['wg006_events'][$bucket])){wg006_event($db,$event);$_SESSION['wg006_events'][$bucket]=true;if($terminal)$_SESSION['wg006_outcomes'][$key]=$event;}
  wg_json(['ok'=>true]);
 }
 if($action==='report_mock'){
  wg_rate($db,$config,'wg006_report_mock_'.substr(hash('sha256',session_id()),0,16),10,3600);
  if(($data['email']??'')!=='demo@example.test'||($data['consent']??false)!==true)wg_fail(422,'SYNTHETIC_ONLY','Gebruik het fictieve testadres en bevestig de rapportmail.');
  $report=wg006_report($data['report']??[]);$hash=hash_hmac('sha256',json_encode($report,JSON_THROW_ON_ERROR),$config['hmac_key']);
  $q=$db->prepare((wg_is_mysql($db)?'INSERT IGNORE':'INSERT OR IGNORE').' INTO wg006_report_mocks(request_hash,created_at) VALUES(?,?)');$q->execute([$hash,wg006_now()]);
  $key=$data['analysisKey']??null;
  if(is_string($key)&&preg_match('/^[a-f0-9-]{36}$/D',$key)&&($_SESSION['wg006_analytics'][$key]??false)===true
   &&isset($_SESSION['wg006_events']['analysis_started:'.$key])&&!isset($_SESSION['wg006_events']['report_email_mock:'.$key])){
   wg006_event($db,'report_email_mock');$_SESSION['wg006_events']['report_email_mock:'.$key]=true;
  }
  wg_json(['ok'=>true,'mock'=>true]);
 }
 if($action==='admin'){
  wg_auth($config);
  $rows=$db->query('SELECT d.*,l.created_at FROM wg006_dossiers d JOIN leads l ON l.id=d.id ORDER BY l.created_at DESC')->fetchAll();
  $out=[];foreach($rows as $row){
   $p=wg_decrypt($row['payload'],$config);$q=$db->prepare('SELECT state,at,actor FROM wg006_history WHERE dossier_id=? ORDER BY id');$q->execute([$row['id']]);
   $delivery=$db->prepare('SELECT status,attempts,ack_reference FROM delivery_outbox WHERE lead_id=?');$delivery->execute([$row['id']]);
   $out[]=['id'=>$row['id'],'state'=>$row['state'],'createdAt'=>$row['created_at'],'dueAt'=>$row['due_at'],'withdrawnAt'=>$row['withdrawn_at'],
    'dueSoon'=>!$row['withdrawn_at']&&!in_array($row['state'],['closed','sold','unqualified','contacted','qualified'],true)&&$row['due_at']<=gmdate('Y-m-d\TH:i:s\Z',time()+4*3600),
    'overdue'=>!$row['withdrawn_at']&&!in_array($row['state'],['closed','sold','unqualified','contacted','qualified'],true)&&$row['due_at']<wg006_now(),
    'payload'=>$p,'history'=>$q->fetchAll(),'delivery'=>$delivery->fetch(),
    'revisions'=>wg006_revisions($db,$config,$row['id'])];
  }
  $events=$db->query('SELECT day,event,count FROM wg006_events ORDER BY day,event')->fetchAll();
  $ops=[];foreach($db->query("SELECT state,at FROM wg006_history WHERE state IN ('new','qualified','sold')") as $h){
   $day=(new DateTimeImmutable($h['at']))->setTimezone(new DateTimeZone('Europe/Amsterdam'))->format('Y-m-d');
   $key=$day.'|'.$h['state'];if(!isset($ops[$key]))$ops[$key]=['day'=>$day,'event'=>['new'=>'operationeel: advies','qualified'=>'operationeel: gekwalificeerd','sold'=>'operationeel: verkoop'][$h['state']],'count'=>0];
   $ops[$key]['count']++;
  }
  wg_json(['ok'=>true,'dossiers'=>$out,'events'=>array_merge($events,array_values($ops))]);
 }
 if($action==='status'){
  wg_auth($config);$id=$data['id']??'';$state=$data['state']??'';
  if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id)||!in_array($state,WG006_STATES,true))wg_fail(422,'VALIDATION','Ongeldige status.');
  $db->beginTransaction();$q=$db->prepare('SELECT state,withdrawn_at FROM wg006_dossiers WHERE id=?'.(wg_is_mysql($db)?' FOR UPDATE':''));$q->execute([$id]);$row=$q->fetch();
  $next=['new'=>['review','closed'],'review'=>['scheduled','attempted','closed'],'scheduled'=>['attempted','contacted','closed'],
   'attempted'=>['scheduled','contacted','closed'],'contacted'=>['qualified','unqualified','closed'],'qualified'=>['sold','closed'],'unqualified'=>['closed'],'sold'=>[],'closed'=>[]];
  if(!$row||$row['withdrawn_at']||!in_array($state,$next[$row['state']]??[],true)){$db->rollBack();wg_fail(409,'INVALID_TRANSITION','Statuswijziging niet toegestaan.');}
  $db->prepare('UPDATE wg006_dossiers SET state=? WHERE id=? AND withdrawn_at IS NULL AND state=?')->execute([$state,$id,$row['state']]);
  $db->prepare('UPDATE leads SET status=?,updated_at=? WHERE id=?')->execute([in_array($state,['closed','sold','unqualified'],true)?'closed':(in_array($state,['contacted'],true)?'contacted':($state==='qualified'?'qualified':'new')),wg006_now(),$id]);
  $db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)')->execute([$id,$state,wg006_now(),'admin']);
  if(in_array($state,['closed','sold','unqualified'],true))$db->prepare("UPDATE delivery_outbox SET status='failed',last_error='INVALID_CONSENT',lease_until=NULL WHERE lead_id=? AND status IN ('pending','processing')")->execute([$id]);

  $db->commit();wg_json(['ok'=>true]);
 }
 wg_fail(404,'NOT_FOUND','Onbekende actie.');
}catch(WgHttpError $e){if(isset($db)&&$db->inTransaction())$db->rollBack();wg_json(['ok'=>false,'error'=>['code'=>$e->errorCode,'message'=>$e->getMessage()]],$e->status);}
catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();wg_json(['ok'=>false,'error'=>['message'=>'Lokale aanvraag kon niet worden verwerkt.']],500);}
