<?php
declare(strict_types=1);
// Ephemeral synthetic store. Never reads the production configuration.
require __DIR__.'/../src/Platform.php';
use WattGoedkoper\Intelligence\Platform;
$db=new PDO('sqlite:'.($argv[1]??':memory:'));
$db->exec(file_get_contents(__DIR__.'/../migrations/001_intelligence.sql'));
$db->exec(file_get_contents(__DIR__.'/../migrations/002_observations.sql'));
$p=new Platform($db);
$db->exec("INSERT INTO wi_category VALUES ('battery','Thuisbatterij');
INSERT INTO wi_source VALUES ('demo-source','synthetic','fixture:demo','1','approved','final');
INSERT INTO wi_evidence VALUES ('demo-evidence','demo-source','fixture','2026-12-28');
INSERT INTO wi_provider VALUES ('demo-provider','Demonstratieaanbieder','external');
INSERT INTO wi_scope VALUES ('standard','standard-installation','[]','[]');");
$db->exec("INSERT INTO wi_component VALUES ('demo-module','battery','Demo module');");
$p->review('review-component','component','demo-module','approved','synthetic-fixture','2026-12-28T00:00:00Z');
$manifest=[];$at='2026-12-28T00:00:00Z';
foreach ([['source','demo-source'],['provider','demo-provider'],['scope','standard']] as [$type,$subject]) $p->review('review-'.$type,$type,$subject,'approved','synthetic-fixture',$at);
foreach ([1,2,3,4] as $i) {
 $model=$i===4?1:$i;
 $id=$i===4?'demo-1-plus':'demo-'.$i;
 if($i!==4){
  $db->exec("INSERT INTO wi_brand VALUES ('brand-$i','Demo $i');
  INSERT INTO wi_family VALUES ('family-$i','brand-$i','battery','Demo serie $i');
  INSERT INTO wi_model VALUES ('model-$i','family-$i','Demo Q$i','g1','NL');");
  foreach (['brand'=>"brand-$i",'family'=>"family-$i",'model'=>"model-$i"] as $type=>$subject) $p->review("review-$type-$i",$type,$subject,'approved','synthetic-fixture',$at);
 }
 $db->exec("INSERT INTO wi_configuration VALUES ('$id','model-$model','NL');
 INSERT INTO wi_alias VALUES ('alias-$i','model-$model','Demo Q$model','model');
 INSERT INTO wi_listing VALUES ('listing-$i','$id','demo-provider','external-$i','DEMO-Q$i');");
 $p->review("review-listing-$i",'listing',"listing-$i",'approved','synthetic-fixture',$at);
 foreach(['technical','commercial'] as $t)$p->review("review-$t-$i",$t,"listing-$i",'approved','synthetic-fixture',$at);
 $db->exec("INSERT INTO wi_identity_domain VALUES ('$id','synthetic');");
 $p->review("review-config-$i",'configuration',$id,'approved','synthetic-fixture',$at);
 $db->exec("INSERT INTO wi_configuration_component VALUES ('$id','demo-module',$i);
 INSERT INTO wi_compatibility VALUES ('compat-$i','$id','demo-module','demo-evidence');");
 $p->review("review-compat-$i",'compatibility',"compat-$i",'approved','synthetic-fixture',$at);
 $facts=[];
 foreach (['nominal_kwh'=>5*$i,'usable_kwh'=>4.5*$i,'inverter_kw'=>3*$i,'phase'=>$i===1?1:3,'backup'=>$i===2,'expandable'=>true] as $key=>$value) {
  $fid="fact-$i-$key";
  $db->prepare('INSERT INTO wi_fact VALUES (?,?,?,?,?,?,?,?,?)')->execute([$fid,'configuration',$id,$key,json_encode($value),'verified','demo-evidence',null,null]);
  $p->review('review-'.$fid,'fact',$fid,'approved','synthetic-fixture',$at);$facts[]=$fid;
 }
 $p->review("review-alias-$i",'alias',"alias-$i",'approved','synthetic-fixture',$at);
 $db->prepare('INSERT INTO wi_price VALUES (?,?,?,?,?,?,?,?,?,?)')->execute(["price-$i","listing-$i",'standard','demo-evidence',500000+$i*100000,'EUR','incl','2026-12-28',json_encode(['checked_at'=>'2026-12-28','kind'=>'regular','availability'=>'available','region'=>'NL','original_display'=>'Demo prijs','installations'=>'standard','one_off'=>[],'recurring'=>[],'conditions'=>[],'components'=>[],'valid_until'=>null]),null]);
 $p->review("review-price-$i",'price',"price-$i",'approved','synthetic-fixture',$at);
 $manifest[]=['configuration_id'=>$id,'fact_ids'=>$facts,'alias_ids'=>["alias-$i"],'price_ids'=>["price-$i"]];
}
$p->review('review-demo','release','synthetic-v1','approved','synthetic-fixture',$at);
$p->release('synthetic-v1',$manifest,'review-demo',$at,'synthetic');
$db->exec("INSERT INTO wi_active VALUES ('catalog','synthetic-v1')");
if(isset($argv[2]))file_put_contents($argv[2],json_encode($manifest,JSON_THROW_ON_ERROR));
echo $p->export('synthetic-v1');
