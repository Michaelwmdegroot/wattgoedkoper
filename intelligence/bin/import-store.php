<?php
declare(strict_types=1);
// Only the disposable local review store is supported.
$d=getenv('WG_PRIVATE_DIR');
if(getenv('WG_INTEL_REVIEW')!=='1'||!$d||!str_starts_with(basename($d),'wg-intelligence-')||!is_file($d.'/intelligence.sqlite')){fwrite(STDERR,"Lokale reviewcontext vereist\n");exit(1);}
$db=new PDO('sqlite:'.$d.'/intelligence.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$mode=$argv[1]??'previous';
if($mode==='previous'){
 $r=$db->query('SELECT result_json FROM wi_import ORDER BY rowid DESC LIMIT 1')->fetchColumn();
 echo $r?json_encode(json_decode($r,true)['plan']['accepted']??[]):'[]';exit;
}
if($mode!=='stage')exit(1);
$input=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);
if(!is_string($input['version']??null)||!preg_match('/^[a-zA-Z0-9._-]{1,80}$/',$input['version']))exit(1);
$json=json_encode($input['plan'],JSON_THROW_ON_ERROR);
$hash=$input['checksum']??'';
if(!is_string($hash)||!preg_match('/^[a-f0-9]{64}$/D',$hash))exit(1);
$db->beginTransaction();
try{
 $q=$db->prepare('SELECT id FROM wi_import WHERE source_version=? AND checksum=?');$q->execute([$input['version'],$hash]);
 if(!$q->fetchColumn()){
  $q=$db->prepare('INSERT INTO wi_import VALUES (?,?,?,?)');
  $q->execute([bin2hex(random_bytes(16)),$input['version'],$hash,json_encode(['plan'=>$input['plan'],'state'=>'review'],JSON_THROW_ON_ERROR)]);
 }
 $db->commit();echo '{"state":"review"}';
}catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
