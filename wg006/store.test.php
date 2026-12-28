<?php
declare(strict_types=1);
require __DIR__.'/store.php';
function check6(bool $v,string $why): void {if(!$v)throw new RuntimeException($why);}
$d=sys_get_temp_dir().'/wg006-test-'.bin2hex(random_bytes(6));mkdir($d,0700);file_put_contents($d.'/WG006-LOCAL-ONLY','test');
$c=['origin'=>'http://127.0.0.1:8083','private_dir'=>$d,'encryption_key'=>base64_encode(random_bytes(32)),'hmac_key'=>bin2hex(random_bytes(32))];
try{
 if(getenv('WG006_TEST_MYSQL_SOCKET')){
 $c['database']=['driver'=>'mysql','host'=>'localhost','name'=>'wattgoedkoper_ci','user'=>'wattgoedkoper_ci','password'=>'ci-password-not-a-secret'];
 }
 $db=wg006_db($c);$tech=[];foreach(['usable_kwh','nominal_kwh','inverter_kw','phase','ems','backup','expandable','warranty_years'] as $k)$tech[$k]=['value'=>null,'status'=>'unknown','original'=>null,'page'=>null];
 $r=['schema'=>'wg-report/1','ruleVersion'=>'wg-comparison/1.1','referenceTime'=>'2026-12-28T12:00:00.000Z','revision'=>'1234abcd','mode'=>'market','situation'=>[],
 'offers'=>[['id'=>1,'source'=>'manual','model'=>null,'technical'=>$tech,'price'=>['totalInclMinor'=>null,'basis'=>'unknown']]],
 'results'=>[['id'=>1,'conclusion'=>'insufficient','missing'=>array_keys($tech),'alternatives'=>[]]],'pairs'=>[],'capacity'=>[['id'=>1,'status'=>'limited','usable'=>null,'nominal'=>null]]];
 $input=['key'=>'12345678-1234-1234-1234-123456789abc','consent'=>true,'consentVersion'=>WG006_CONSENT,'name'=>'Demo Consument','phone'=>'+31000000000','email'=>'','report'=>$r];
 $a=wg006_create($db,$c,$input,'session-a');$b=wg006_create($db,$c,$input,'session-a');
 check6($a['id']===$b['id']&&$b['replayed'],'idempotency');
 check6((int)$db->query('SELECT COUNT(*) FROM wg006_dossiers')->fetchColumn()===1,'single dossier');
 check6(!str_contains($db->query('SELECT payload FROM wg006_dossiers')->fetchColumn(),'Demo Consument'),'encrypted');
 $input['report']['revision']='abcdef12';
 try{wg006_create($db,$c,$input,'session-a');throw new RuntimeException('conflict accepted');}catch(WgHttpError $e){check6($e->status===409,'conflict');}
 $m=wg006_mock($db,$c);check6($m['acknowledged']===1,'mock outbox');
 check6(wg006_mock($db,$c)['attempted']===0,'no duplicate delivery');
 $input['consent']=false;try{wg006_create($db,$c,$input,'session-a');throw new RuntimeException('consent accepted');}catch(WgHttpError $e){check6($e->status===422,'consent');}
 require_once dirname(__DIR__).'/lib/report.php';
 $_SERVER['REMOTE_ADDR']='127.0.0.1';
 $mail=['email'=>'demo@example.test','key'=>'12345678-1234-1234-1234-123456789abc','report'=>['schema'=>'wg-report/1']];
 $reservation=wg_report_reserve($db,$c,$mail);
 check6($reservation['state']==='send','existing report reservation');
 wg_report_finish($db,$reservation['id'],true); // Simulated acceptance only, no transport.
 check6(wg_report_reserve($db,$c,$mail)['state']==='replayed','report reservation replay');
 check6(wg006_due(new DateTimeImmutable('2026-12-25T10:00:00Z'))==='2026-12-28T10:00:00Z','weekday due');
 echo "PASS encrypted dossier, idempotency, mock outbox, consent and weekday deadline\n";
}finally{unset($db);foreach(glob($d.'/*') as $f)unlink($f);rmdir($d);}
