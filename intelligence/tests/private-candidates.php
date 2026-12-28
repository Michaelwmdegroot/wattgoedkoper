<?php
declare(strict_types=1);
// Optional local integration test on private observations. All simulated decisions
// exist only in this in-memory database and never represent owner approval.
require __DIR__.'/../src/Platform.php';
use WattGoedkoper\Intelligence\Platform;
$dir=getenv('WG_TBT_PRIVATE_DIR')?:'';
if(!$dir||!is_file($dir.'/candidate-bundle.json'))throw new RuntimeException('Private candidate bundle required');
$bundle=json_decode(file_get_contents($dir.'/candidate-bundle.json'),true,512,JSON_THROW_ON_ERROR);
$manifest=json_decode(file_get_contents($dir.'/proposed-manifest.json'),true,512,JSON_THROW_ON_ERROR);
function store(array $bundle): array {
 $db=new PDO('sqlite::memory:');
 foreach(['001_intelligence.sql','002_observations.sql'] as $f)$db->exec(file_get_contents(__DIR__.'/../migrations/'.$f));
 $p=new Platform($db);$p->importBundle($bundle,'automated-test-only',gmdate('c'));return [$p,$db];
}
function mustReject(callable $fn,?string $message=null): void {
 try{$fn();}catch(RuntimeException $e){if($message!==null&&!str_contains($e->getMessage(),$message))throw $e;return;}
 throw new LogicException('Expected gate rejection');
}
[$actual,$db]=store($bundle);
if((int)$db->query('SELECT COUNT(*) FROM wi_release')->fetchColumn()!==0)throw new RuntimeException('Unexpected release');
if((int)$db->query("SELECT COUNT(*) FROM wi_review WHERE decision='approved'")->fetchColumn()!==0)throw new RuntimeException('Unexpected approval');
$at=gmdate('c');
foreach($manifest['entries'] as $e){
 if(!in_array($e['woo_id'],['3320','3287'],true))continue;
 mustReject(fn()=>$actual->release('unapproved',[$e],'missing',$at,'market'));
}
// A separate, throwaway simulation exercises the release machinery using observed
// values. Mock rights and decisions are test-only, never imported into the review.
$simulation=$bundle;
foreach($simulation['records'] as &$r)if($r['type']==='source'){
 $r['record']['rights_status']='approved';$r['record']['document_status']='final';
}
unset($r);
[$p,$db]=store($simulation);
foreach($db->query('SELECT subject_type,subject_id FROM wi_review')->fetchAll(PDO::FETCH_ASSOC) as $r)
 $p->review(bin2hex(random_bytes(12)),$r['subject_type'],$r['subject_id'],'approved','automated-simulation-NOT-owner',$at);
foreach($manifest['entries'] as $e){
 if(!in_array($e['woo_id'],['3320','3287'],true))continue;
 $listing=$db->prepare('SELECT id FROM wi_listing WHERE configuration_id=?');$listing->execute([$e['configuration_id']]);$lid=$listing->fetchColumn();
 foreach(['technical','commercial'] as $t)$p->review(bin2hex(random_bytes(12)),$t,$lid,'approved','automated-simulation-NOT-owner',$at);
 $rid='test-'.$e['woo_id'];$p->review('review-'.$rid,'release',$rid,'approved','automated-simulation-NOT-owner',$at);
 // Unknown commercial availability must prevent a price release even in simulation.
 $p->review('review-price-'.$rid,'release',$rid.'-price','approved','automated-simulation-NOT-owner',$at);
 mustReject(fn()=>$p->release($rid.'-price',[$e],'review-price-'.$rid,$at,'market'),'Prijs niet actueel');
 $technical=$e;$technical['price_ids']=[];
 $p->release($rid,[$technical],'review-'.$rid,$at,'market');
 $snapshot=json_decode($p->currentExport($rid,$at),true,512,JSON_THROW_ON_ERROR);
 if(count($snapshot['configurations'][0]['facts'])!==count($e['fact_ids']))throw new RuntimeException('Fact round trip failed');
}
if((int)$db->query('SELECT COUNT(*) FROM wi_release')->fetchColumn()!==2)throw new RuntimeException('Missing simulated releases');
echo "PASS private draft import, fail-closed gates and isolated simulated technical releases; prices remain blocked\n";
