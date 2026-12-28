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
 if($action==='update'){
  if(($data['consent']??null)!==true||($data['consentVersion']??'')!==WG006_CONSENT
   ||($data['name']??'')!=='Demo Consument'||($data['phone']??'')!=='+31000000000'
   ||!in_array($data['email']??'',['','demo@example.test'],true))wg_fail(422,'CONSENT_REQUIRED','Bevestig de fictieve aanvraag.');
  $report=wg006_report($data['report']??[]);$id=$data['id']??'';
  if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id))wg_fail(422,'VALIDATION','Ongeldige referentie.');
  $owner=hash_hmac('sha256',session_id(),$config['hmac_key']);
  $db->beginTransaction();$q=$db->prepare('SELECT payload,report_revision FROM wg006_dossiers WHERE id=? AND owner_hash=? AND withdrawn_at IS NULL');
  $q->execute([$id,$owner]);$row=$q->fetch();if(!$row){$db->rollBack();wg_fail(404,'NOT_FOUND','Dossier niet gevonden.');}
  if($row['report_revision']!==$report['revision']){
   $payload=wg_decrypt($row['payload'],$config);$payload['report']=$report;
   $db->prepare('UPDATE wg006_dossiers SET payload=?,report_revision=? WHERE id=?')->execute([wg_encrypt($payload,$config),$report['revision'],$id]);
   $db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)')->execute([$id,'report_updated',wg006_now(),'consumer']);
  }
  $db->commit();wg_json(['ok'=>true,'id'=>$id]);
 }
 if($action==='withdraw'){
  $id=$data['id']??'';if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id))wg_fail(422,'VALIDATION','Ongeldige referentie.');
  $owner=hash_hmac('sha256',session_id(),$config['hmac_key']);$now=wg006_now();
  $db->beginTransaction();$q=$db->prepare('UPDATE wg006_dossiers SET withdrawn_at=?,state=? WHERE id=? AND owner_hash=? AND withdrawn_at IS NULL');
  $q->execute([$now,'closed',$id,$owner]);if(!$q->rowCount()){$db->rollBack();wg_fail(404,'NOT_FOUND','Aanvraag niet gevonden of al ingetrokken.');}
  $q=$db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)');$q->execute([$id,'withdrawn',$now,'consumer']);
  $db->prepare("UPDATE leads SET status='closed',updated_at=? WHERE id=?")->execute([$now,$id]);
  $db->prepare("UPDATE delivery_outbox SET status='failed',last_error='INVALID_CONSENT' WHERE lead_id=? AND status='pending'")->execute([$id]);
  $db->commit();wg_json(['ok'=>true]);
 }
 if($action==='event'){
  $event=$data['event']??'';if(!in_array($event,['analysis_started','analysis_completed','analysis_partial','analysis_failed','report_viewed','pdf_action'],true))wg_fail(422,'VALIDATION','Onbekende gebeurtenis.');
  // Session-scoped deduplication for repeat renders, without analytics identifiers.
  $key=$data['key']??'';if(!is_string($key)||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$key))wg_fail(422,'VALIDATION','Ongeldige code.');
  $bucket=$event.':'.$key;
  if(!isset($_SESSION['wg006_events'][$bucket])){wg006_event($db,$event);$_SESSION['wg006_events'][$bucket]=true;}
  wg_json(['ok'=>true]);
 }
 if($action==='report_mock'){
  wg_rate($db,$config,'wg006_report_mock_'.substr(hash('sha256',session_id()),0,16),10,3600);
  if(($data['email']??'')!=='demo@example.test'||($data['consent']??false)!==true)wg_fail(422,'SYNTHETIC_ONLY','Gebruik het fictieve testadres en bevestig de rapportmail.');
  $report=wg006_report($data['report']??[]);$hash=hash_hmac('sha256',json_encode($report,JSON_THROW_ON_ERROR),$config['hmac_key']);
  $q=$db->prepare((wg_is_mysql($db)?'INSERT IGNORE':'INSERT OR IGNORE').' INTO wg006_report_mocks(request_hash,created_at) VALUES(?,?)');$q->execute([$hash,wg006_now()]);
  if($q->rowCount())wg006_event($db,'report_email_mock');wg_json(['ok'=>true,'mock'=>true]);
 }
 if($action==='admin'){
  wg_auth($config);
  $rows=$db->query('SELECT d.*,l.created_at FROM wg006_dossiers d JOIN leads l ON l.id=d.id ORDER BY l.created_at DESC')->fetchAll();
  $out=[];foreach($rows as $row){
   $p=wg_decrypt($row['payload'],$config);$q=$db->prepare('SELECT state,at,actor FROM wg006_history WHERE dossier_id=? ORDER BY id');$q->execute([$row['id']]);
   $delivery=$db->prepare('SELECT status,attempts FROM delivery_outbox WHERE lead_id=?');$delivery->execute([$row['id']]);
   $out[]=['id'=>$row['id'],'state'=>$row['state'],'createdAt'=>$row['created_at'],'dueAt'=>$row['due_at'],'withdrawnAt'=>$row['withdrawn_at'],
    'dueSoon'=>!$row['withdrawn_at']&&!in_array($row['state'],['closed','sold','unqualified','contacted','qualified'],true)&&$row['due_at']<=gmdate('Y-m-d\TH:i:s\Z',time()+4*3600),
    'overdue'=>!$row['withdrawn_at']&&!in_array($row['state'],['closed','sold','unqualified','contacted','qualified'],true)&&$row['due_at']<wg006_now(),
    'payload'=>$p,'history'=>$q->fetchAll(),'delivery'=>$delivery->fetch()];
  }
  wg_json(['ok'=>true,'dossiers'=>$out,'events'=>$db->query('SELECT day,event,count FROM wg006_events ORDER BY day,event')->fetchAll()]);
 }
 if($action==='status'){
  wg_auth($config);$id=$data['id']??'';$state=$data['state']??'';
  if(!is_string($id)||!preg_match('/^WG-[A-F0-9]{12}$/D',$id)||!in_array($state,WG006_STATES,true))wg_fail(422,'VALIDATION','Ongeldige status.');
  $db->beginTransaction();$q=$db->prepare('SELECT state,withdrawn_at FROM wg006_dossiers WHERE id=?');$q->execute([$id]);$row=$q->fetch();
  $next=['new'=>['review','closed'],'review'=>['scheduled','attempted','closed'],'scheduled'=>['attempted','contacted','closed'],
   'attempted'=>['scheduled','contacted','closed'],'contacted'=>['qualified','unqualified','closed'],'qualified'=>['sold','closed'],'unqualified'=>['closed'],'sold'=>[],'closed'=>[]];
  if(!$row||$row['withdrawn_at']||!in_array($state,$next[$row['state']]??[],true)){$db->rollBack();wg_fail(409,'INVALID_TRANSITION','Statuswijziging niet toegestaan.');}
  $db->prepare('UPDATE wg006_dossiers SET state=? WHERE id=?')->execute([$state,$id]);
  $db->prepare('INSERT INTO wg006_history(dossier_id,state,at,actor) VALUES(?,?,?,?)')->execute([$id,$state,wg006_now(),'admin']);
  if(in_array($state,['qualified','sold'],true))wg006_event($db,$state==='qualified'?'qualified':'sale');
  $db->commit();wg_json(['ok'=>true]);
 }
 wg_fail(404,'NOT_FOUND','Onbekende actie.');
}catch(WgHttpError $e){if(isset($db)&&$db->inTransaction())$db->rollBack();wg_json(['ok'=>false,'error'=>['code'=>$e->errorCode,'message'=>$e->getMessage()]],$e->status);}
catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();wg_json(['ok'=>false,'error'=>['message'=>'Lokale aanvraag kon niet worden verwerkt.']],500);}
