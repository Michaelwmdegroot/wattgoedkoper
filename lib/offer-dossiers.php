<?php
declare(strict_types=1);
require_once __DIR__.'/offer-report.php';
require_once __DIR__.'/offer-market.php';
require_once __DIR__.'/delivery.php';

// Enabling requires an owner-approved purpose/text mapping and a completed migration.
function wg_offer_enabled(array $config): bool {
    return ($config['offer_advice_approved_version']??null)===WG_CONSENT_VERSION;
}
function wg_offer_review_only(array $config): bool {
    return ($config['offer_review_only']??false)===true
      && ($config['origin']??'')==='http://127.0.0.1:18707'
      && str_starts_with(basename($config['private_dir']??''),'wg007-test-');
}
function wg_offer_now(): string {return gmdate('Y-m-d\TH:i:s\Z');}
function wg_offer_create(PDO $db,array $config,array $input,string $session): array {
    if(!wg_offer_enabled($config))wg_fail(503,'ADVICE_DISABLED','Persoonlijk advies is nog niet geactiveerd. Je rapport blijft beschikbaar.');
    if(wg_offer_review_only($config)){
      $validator=$config['offer_review_validator']??null;
      if(!is_callable($validator)||!$validator($input))wg_fail(422,'SYNTHETIC_ONLY','Gebruik uitsluitend de aangegeven fictieve contactgegevens.');
    }
    $report=wg_offer_report($input['report']??[],wg_offer_market($db,$config));
    $lead=wg_validate_lead(['idempotencyKey'=>$input['key']??'','name'=>$input['name']??'',
      'phone'=>$input['phone']??'','email'=>$input['email']??'','consent'=>$input['consent']??false,
      'consentVersion'=>$input['consentVersion']??'','partner'=>'nivo','interests'=>['battery'],
      'summary'=>['modelVersion'=>'wg-offer/1']]);
    if($lead['phone']==='')wg_fail(422,'PHONE_REQUIRED','Vul een telefoonnummer in voor het aangevraagde contact.');
    $key=hash_hmac('sha256',$lead['idempotencyKey'],$config['hmac_key']);unset($lead['idempotencyKey']);
    $owner=hash_hmac('sha256',$session,$config['hmac_key']);
    $hash=hash_hmac('sha256',json_encode([$lead,$report],JSON_THROW_ON_ERROR),$config['hmac_key']);
    $db->beginTransaction();
    try {
      $q=$db->prepare('SELECT l.id,l.request_hash,d.owner_hash,d.withdrawn_at FROM leads l JOIN offer_dossiers d ON d.id=l.id WHERE l.idempotency_hash=?');
      $q->execute([$key]);$old=$q->fetch();
      if($old){$db->rollBack();if(!hash_equals($old['request_hash'],$hash)||!hash_equals($old['owner_hash'],$owner)||$old['withdrawn_at'])wg_fail(409,'CONFLICT','Deze aanvraagcode is al gebruikt.');return ['id'=>$old['id'],'replayed'=>true];}
      $id='WG-'.strtoupper(bin2hex(random_bytes(6)));$now=wg_offer_now();$lead['acceptedAt']=$now;
      $lead['note']='Offertecheck · dossier '.$id;
      $db->prepare('INSERT INTO leads(id,idempotency_hash,request_hash,created_at,updated_at,status,partner,payload,consent_version) VALUES(?,?,?,?,?,?,?,?,?)')
       ->execute([$id,$key,$hash,$now,$now,'new','nivo',wg_encrypt($lead,$config),WG_CONSENT_VERSION]);
      $db->prepare('INSERT INTO offer_dossiers(id,owner_hash,revision,payload,state,consent_at) VALUES(?,?,?,?,?,?)')
       ->execute([$id,$owner,$report['revision'],wg_encrypt(['report'=>$report,'consentVersion'=>WG_CONSENT_VERSION,'purpose'=>'nivo-telephone-advice','at'=>$now],$config),'new',$now]);
      $db->prepare('INSERT INTO offer_revisions(dossier_id,revision,payload,created_at) VALUES(?,?,?,?)')->execute([$id,$report['revision'],wg_encrypt($report,$config),$now]);
      wg_offer_history($db,$id,'new','consumer');wg_delivery_enqueue($db,$id,$now);
      $db->commit();return ['id'=>$id,'replayed'=>false];
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function wg_offer_history(PDO $db,string $id,string $state,string $actor): void {
    $db->prepare('INSERT INTO offer_history(dossier_id,state,actor,at) VALUES(?,?,?,?)')->execute([$id,$state,$actor,wg_offer_now()]);
}
function wg_offer_owned(PDO $db,array $config,string $id,string $session,bool $lock=false): array {
    if(!preg_match('/^WG-[A-F0-9]{12}$/D',$id))wg_fail(422,'VALIDATION','Ongeldige referentie.');
    $q=$db->prepare('SELECT * FROM offer_dossiers WHERE id=? AND owner_hash=?'.($lock&&wg_is_mysql($db)?' FOR UPDATE':''));
    $q->execute([$id,hash_hmac('sha256',$session,$config['hmac_key'])]);$row=$q->fetch();
    if(!$row)wg_fail(404,'NOT_FOUND','Aanvraag niet gevonden.');return $row;
}
function wg_offer_withdraw(PDO $db,array $config,string $id,string $session): void {
    $db->beginTransaction();
    try{
      $row=wg_offer_owned($db,$config,$id,$session,true);
      if(!$row['withdrawn_at']){
       $now=wg_offer_now();
       $db->prepare("UPDATE offer_dossiers SET withdrawn_at=?,state='closed' WHERE id=?")->execute([$now,$id]);
       $db->prepare("UPDATE leads SET status='closed',updated_at=? WHERE id=?")->execute([$now,$id]);
       $db->prepare("UPDATE delivery_outbox SET status='failed',last_error='INVALID_CONSENT',lease_until=NULL,updated_at=? WHERE lead_id=? AND status IN ('pending','processing')")->execute([$now,$id]);
       wg_offer_history($db,$id,'withdrawn','consumer');
      }
      $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function wg_offer_update(PDO $db,array $config,string $id,string $session,array $report): void {
    if(!wg_offer_enabled($config))wg_fail(503,'ADVICE_DISABLED','Persoonlijk advies is niet geactiveerd.');
    $report=wg_offer_report($report,wg_offer_market($db,$config));$db->beginTransaction();
    try{
      $row=wg_offer_owned($db,$config,$id,$session,true);
      if($row['withdrawn_at']||in_array($row['state'],['closed','sold','unqualified'],true))wg_fail(409,'CLOSED','Aanvraag is gesloten.');
      $q=$db->prepare('SELECT payload FROM offer_revisions WHERE dossier_id=? AND revision=?');$q->execute([$id,$report['revision']]);$prior=$q->fetchColumn();
      if($prior!==false&&wg_decrypt($prior,$config)!==$report)wg_fail(409,'REVISION_CONFLICT','Rapportrevisie conflicteert.');
      if($row['revision']!==$report['revision']){
       if($prior===false)$db->prepare('INSERT INTO offer_revisions(dossier_id,revision,payload,created_at) VALUES(?,?,?,?)')->execute([$id,$report['revision'],wg_encrypt($report,$config),wg_offer_now()]);
       $payload=wg_decrypt($row['payload'],$config);$payload['report']=$report;
       $db->prepare('UPDATE offer_dossiers SET revision=?,payload=? WHERE id=?')->execute([$report['revision'],wg_encrypt($payload,$config),$id]);
       wg_offer_history($db,$id,'report_updated','consumer');
      }
      $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function wg_offer_delivery_allowed(PDO $db,string $id,array $config): bool {
    if(!wg_offer_enabled($config)||wg_offer_review_only($config))return false;
    $q=$db->prepare('SELECT withdrawn_at,state FROM offer_dossiers WHERE id=?');$q->execute([$id]);$row=$q->fetch();
    return $row&&!$row['withdrawn_at']&&!in_array($row['state'],['closed','unqualified','sold'],true);
}
