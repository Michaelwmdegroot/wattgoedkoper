<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
require __DIR__.'/../lib/bootstrap.php';
require __DIR__.'/../lib/offer-dossiers.php';
$config=wg_require_config(wg_config());
if(!str_starts_with(basename($config['private_dir']),'wg007-test-')||$config['origin']!=='http://127.0.0.1:18707')throw new RuntimeException('Sandbox required');
$report=json_decode(file_get_contents($config['private_dir'].'/report.json'),true,64,JSON_THROW_ON_ERROR);
if(isset($argv[1])&&$argv[1]==='mysql')$config['database']=['driver'=>'mysql','host'=>'localhost','name'=>'wattgoedkoper_ci','user'=>'wattgoedkoper_ci','password'=>'ci-password-not-a-secret'];
$db=wg_db($config);
if(isset($argv[1])&&$argv[1]==='mysql'){
 $sock=getenv('WG006_TEST_MYSQL_SOCKET')?:'';
 if(!preg_match('~^/tmp/wg4-mariadb-[A-Za-z0-9]+/mysql\.sock$~D',$sock)||ini_get('pdo_mysql.default_socket')!==$sock)throw new RuntimeException('Test socket required');
 foreach(explode(';',file_get_contents(__DIR__.'/../release/migrations/007-offer-dossiers.sql')) as $sql)if(trim($sql)!=='')$db->exec($sql);
}
function check(bool $ok,string $label): void {if(!$ok)throw new RuntimeException($label);}
function rejects(callable $fn,int $status): void {try{$fn();}catch(WgHttpError $e){check($e->status===$status,'Unexpected error status');return;}throw new RuntimeException('Expected rejection');}
$input=['key'=>bin2hex(random_bytes(16)),'name'=>'Test Consument','phone'=>'+31000000000','email'=>'',
 'consent'=>true,'consentVersion'=>WG_CONSENT_VERSION,'report'=>$report];
rejects(fn()=>wg_offer_create($db,[], $input,'session'),503);
rejects(fn()=>wg_offer_create($db,$config,array_replace($input,['consent'=>false]),'session'),422);
$bad=$report;$bad['offers'][0]['model']='private arbitrary text';
rejects(fn()=>wg_offer_create($db,$config,array_replace($input,['report'=>$bad]),'session'),422);
$r=wg_offer_create($db,$config,$input,'session');$id=$r['id'];
check(wg_offer_create($db,$config,$input,'session')['replayed'],'Replay');
rejects(fn()=>wg_offer_create($db,$config,$input,'other'),409);
rejects(fn()=>wg_offer_owned($db,$config,$id,'other'),404);
check(wg_offer_delivery_allowed($db,$id,$config),'Delivery gate');
check(!str_contains($db->query("SELECT payload FROM offer_dossiers WHERE id=".$db->quote($id))->fetchColumn(),'8.6'),'Encrypted report');
wg_offer_withdraw($db,$config,$id,'session');wg_offer_withdraw($db,$config,$id,'session');
check(!wg_offer_delivery_allowed($db,$id,$config),'Withdrawal gate');
check((int)$db->query("SELECT COUNT(*) FROM offer_history WHERE state='withdrawn'")->fetchColumn()===1,'Withdrawal deduplication');
rejects(fn()=>wg_offer_update($db,$config,$id,'session',$report),409);
echo "PASS WG007 encrypted five-offer dossier, consent, idempotency, ownership, withdrawal, delivery gate\n";
$fixture=json_decode(file_get_contents($config['private_dir'].'/market-test.json'),true,64,JSON_THROW_ON_ERROR);
$market=$fixture['market'];$marketReport=$fixture['report'];
check($marketReport['results'][0]['conclusion']==='cheaper-equivalent','Synthetic positive fixture');
check(wg_offer_report($marketReport,$market)['revision']===$marketReport['revision'],'Approved fixture contract');
rejects(fn()=>wg_offer_report($marketReport),422);
$market['quoteContracts']=[];rejects(fn()=>wg_offer_report($marketReport,$market),422);
echo "PASS isolated synthetic market contract and fail-closed gate\n";
