<?php
declare(strict_types=1);
require __DIR__.'/../src/Platform.php';
use WattGoedkoper\Intelligence\Platform;
function expect(bool $v,string $why): void {if(!$v)throw new RuntimeException($why);}
function denied(callable $fn): void {try{$fn();}catch(RuntimeException|PDOException $e){return;}throw new LogicException('Expected rejection');}
$socket=getenv('WG_TEST_MYSQL_SOCKET');
if($socket&&(!str_starts_with($socket,'/tmp/wg4-mariadb-')||!str_ends_with($socket,'/mysql.sock')))throw new RuntimeException('Invalid test socket');
$db=$socket?new PDO('mysql:unix_socket='.$socket.';dbname=wg_intel_test;charset=utf8mb4','root',''):new PDO('sqlite::memory:');
foreach(['001_intelligence.sql','002_observations.sql'] as $f)$db->exec(file_get_contents(__DIR__.'/../migrations/'.$f));
$p=new Platform($db);$at='2026-12-28T12:00:00Z';
$rows=[
 ['category',['id'=>'cat','label'=>'Test']],
 ['brand',['id'=>'brand','name'=>'Fixture']],
 ['family',['id'=>'family','brand_id'=>'brand','category_id'=>'cat','name'=>'Fixture']],
 ['model',['id'=>'model','family_id'=>'family','model_number'=>'Fixture Q','generation'=>'1','region'=>'NL']],
 ['configuration',['id'=>'config','model_id'=>'model','region'=>'NL','data_mode'=>'synthetic']],
 ['component',['id'=>'component','kind'=>'battery','model_number'=>'Fixture module']],
 ['configuration_component',['configuration_id'=>'config','component_id'=>'component','quantity'=>2]],
 ['source',['id'=>'source','source_type'=>'synthetic','locator'=>'fixture:demo','document_version'=>'v1','rights_status'=>'approved','document_status'=>'final']],
 ['evidence',['id'=>'evidence','source_id'=>'source','location_ref'=>'p1','checked_at'=>'2026-12-28']],
 ['compatibility',['id'=>'compat','configuration_id'=>'config','component_id'=>'component','evidence_id'=>'evidence']],
 ['provider',['id'=>'provider','name'=>'Fixture','relationship'=>'tbt']],
 ['scope',['id'=>'scope','scope_type'=>'standard-installation','inclusions_json'=>'["installatie"]','exclusions_json'=>'["meerwerk"]']],
 ['listing',['id'=>'listing','configuration_id'=>'config','provider_id'=>'provider','external_id'=>'101','sku'=>'FIXTURE-Q']],
 ['listing',['id'=>'listing2','configuration_id'=>'config','provider_id'=>'provider','external_id'=>'102','sku'=>'FIXTURE-Q-ALT']],
 ['fact',['id'=>'fact','subject_type'=>'configuration','subject_id'=>'config','field_name'=>'usable_kwh','value_json'=>'8.6','quality'=>'verified','evidence_id'=>'evidence','derivation_json'=>null,'supersedes_id'=>null]],
 ['warranty',['id'=>'warranty','configuration_id'=>'config','terms_json'=>'{"years":5}','evidence_id'=>'evidence']],
 ['price',['id'=>'price','listing_id'=>'listing','scope_id'=>'scope','evidence_id'=>'evidence','amount_minor'=>799900,'currency'=>'EUR','tax_basis'=>'incl','observed_at'=>'2026-12-28','payload_json'=>json_encode(['checked_at'=>'2026-12-28','kind'=>'regular','availability'=>'available','region'=>'NL','original_display'=>'Demo prijs','installations'=>'standard','one_off'=>[],'recurring'=>[],'conditions'=>[],'components'=>[]]),'supersedes_id'=>null]]
];
$bundle=['schema'=>'wi-editorial-import/1','version'=>'test-v1','records'=>array_map(fn($r)=>['type'=>$r[0],'record'=>$r[1]],$rows)];
expect($p->importBundle($bundle,'test',$at)['state']==='review','Import');
expect($p->importBundle($bundle,'test',$at)['state']==='unchanged','Idempotency');
$bad=$bundle;$bad['version']='bad';$bad['records']=[['type'=>'brand','record'=>['id'=>'orphan','name'=>'Test']],['type'=>'invalid','record'=>['id'=>'bad']]];
denied(fn()=>$p->importBundle($bad,'test',$at));
expect((int)$db->query("SELECT COUNT(*) FROM wi_brand WHERE id='orphan'")->fetchColumn()===0,'Atomic rollback');
foreach(['brand'=>'brand','family'=>'family','model'=>'model','configuration'=>'config','component'=>'component','source'=>'source','compatibility'=>'compat','provider'=>'provider','scope'=>'scope','listing'=>'listing','fact'=>'fact','warranty'=>'warranty','price'=>'price'] as $type=>$id)$p->review('approved-'.$type,$type,$id,'approved','test',$at);
foreach(['technical','commercial'] as $type)$p->review('approved-'.$type,$type,'listing','approved','test',$at);
$p->review('approved-listing2','listing','listing2','approved','test',$at);
$p->review('release-review','release','release','approved','test',$at);
$manifest=[['configuration_id'=>'config','fact_ids'=>['fact'],'price_ids'=>['price'],'warranty_ids'=>['warranty']]];
denied(fn()=>$p->release('release',$manifest,'release-review',$at,'market'));
$p->release('release',$manifest,'release-review',$at,'synthetic');
$s=json_decode($p->currentExport('release',$at),true);
expect(count($s['configurations'][0]['skus'])===2,'Multiple SKU');
expect($s['configurations'][0]['prices'][0]['installations_excluded']===['meerwerk'],'Scope');
expect(count($s['configurations'][0]['warranties'])===1,'Warranty');
$p->review('withdraw-compat','compatibility','compat','withdrawn','test','2026-12-28T12:01:00Z');
$s=json_decode($p->currentExport('release','2026-12-28T12:02:00Z'),true);
expect(!$s['configurations'][0]['components'],'Withdrawn compatibility suppressed');
$p->review('restore-compat','compatibility','compat','approved','test','2026-12-28T12:03:00Z');
$p->review('withdraw-component','component','component','withdrawn','test','2026-12-28T12:04:00Z');
$s=json_decode($p->currentExport('release','2026-12-28T12:05:00Z'),true);
expect(!$s['configurations'][0]['components'],'Withdrawn component suppressed');
$p->review('withdraw-warranty','warranty','warranty','withdrawn','test','2026-12-28T12:06:00Z');
$s=json_decode($p->currentExport('release','2026-12-28T12:07:00Z'),true);
expect(!$s['configurations'][0]['warranties'],'Withdrawn warranty suppressed');
expect(count(json_decode($p->export('release'),true)['configurations'][0]['components'])===1,'Historic component unchanged');
$s=json_decode($p->currentExport('release','2027-01-10T12:00:00Z'),true);
expect(!$s['configurations'][0]['prices'],'Stale price removed');
$revision=$db->query("SELECT * FROM wi_price WHERE id='price'")->fetch(PDO::FETCH_ASSOC);
$revision['id']='price-v2';$revision['amount_minor']=800000;$revision['supersedes_id']='price';
$p->draft('price',$revision,'test','2026-12-29T11:00:00Z');
$p->review('approve-v2','price','price-v2','approved','test','2026-12-29T11:01:00Z');
$s=json_decode($p->currentExport('release','2026-12-29T12:00:00Z'),true);
expect(!$s['configurations'][0]['prices'],'Superseded price suppressed');
$p->review('withdraw-v2','price','price-v2','withdrawn','test','2026-12-29T11:02:00Z');
$s=json_decode($p->currentExport('release','2026-12-29T12:00:00Z'),true);
expect(!$s['configurations'][0]['prices'],'Withdrawn revision cannot revive predecessor');
denied(fn()=>$p->draft('listing',['id'=>'bad-sku','configuration_id'=>'other','provider_id'=>'provider','external_id'=>'103','sku'=>'FIXTURE-Q'],'test',$at));
$p->review('withdraw-price','price','price','withdrawn','test','2026-12-29T12:00:00Z');
$s=json_decode($p->currentExport('release','2026-12-29T12:01:00Z'),true);
expect(!$s['configurations'][0]['prices'],'Rollback cannot revive withdrawn price');
expect(str_contains($p->export('release'),'799900'),'Historic snapshot unchanged');
$p->review('withdraw-source','source','source','withdrawn','test','2026-12-29T12:00:00Z');
$s=json_decode($p->currentExport('release','2026-12-29T12:01:00Z'),true);
expect(!$s['configurations'][0]['facts'],'Withdrawn source suppressed');
// An isolated test-only market domain exercises evidence age, never real approvals.
$market=$bundle;$market['version']='market-age-test';
foreach($market['records'] as &$r){
 if($r['type']==='configuration')$r['record']['data_mode']='market';
 if($r['type']==='source'){$r['record']['source_type']='manufacturer';$r['record']['locator']='https://example.invalid/test';}
}
unset($r);
$db2=new PDO('sqlite::memory:');
foreach(['001_intelligence.sql','002_observations.sql'] as $f)$db2->exec(file_get_contents(__DIR__.'/../migrations/'.$f));
$p2=new Platform($db2);$p2->importBundle($market,'test-only',$at);
foreach(['brand'=>'brand','family'=>'family','model'=>'model','configuration'=>'config','component'=>'component','source'=>'source','compatibility'=>'compat','provider'=>'provider','scope'=>'scope','listing'=>'listing','fact'=>'fact','warranty'=>'warranty','price'=>'price'] as $type=>$id)$p2->review('market-'.$type,$type,$id,'approved','test-only',$at);
foreach(['technical','commercial'] as $type)$p2->review('market-'.$type,$type,'listing','approved','test-only',$at);
$p2->review('market-release','release','market-release','approved','test-only',$at);
$p2->release('market-release',$manifest,'market-release',$at,'market');
$aged=json_decode($p2->currentExport('market-release','2027-07-01T12:00:00Z'),true)['configurations'][0];
expect(!$aged['components']&&!$aged['warranties']&&!$aged['facts'],'Expired technical evidence suppressed');
echo "PASS import-to-release, revision, freshness, withdrawals, separation and rollback\n";
