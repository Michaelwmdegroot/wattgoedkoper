<?php
declare(strict_types=1);
function wg_offer_revision(array $r): string {
 unset($r['revision']);
 $json=json_encode($r,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_LINE_TERMINATORS|JSON_THROW_ON_ERROR);
 $h=2166136261;foreach(unpack('C*',$json) as $b){$h=(($h^$b)*16777619)&0xffffffff;}
 return sprintf('%08x',$h);
}
function wg_offer_report(array $r, ?array $market=null): array {
 $fail=static fn()=>wg_fail(422,'REPORT_INVALID','Controleer de rapportgegevens.');
 if(($r['schema']??'')!=='wg-report/2'||($r['ruleVersion']??'')!=='wg-comparison/1.1'
  ||!is_string($r['revision']??null)||!hash_equals(wg_offer_revision($r),$r['revision'])
  ||!in_array($r['mode']??'', ['market'],true)
  ||!is_string($r['referenceTime']??null)||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$r['referenceTime'])
  ||!is_array($r['offers']??null)||!array_is_list($r['offers'])||count($r['offers'])<1||count($r['offers'])>5)$fail();
 $models=json_decode(file_get_contents(__DIR__.'/offer-models.json'),true,512,JSON_THROW_ON_ERROR);
 if($market)foreach($market['quoteContracts'] as $c)if(($c['status']??'')==='approved'&&is_string($c['model']??null))$models[]=$c['model'];
 $tech=['usable_kwh','nominal_kwh','inverter_kw','phase','ems','backup','expandable','warranty_years'];
 $statuses=['literal','derived','corrected','manual','unknown','conflict','uncertain','verified'];
 $number=static function($v,$max=1000000)use($fail){if($v!==null&&(!(is_int($v)||is_float($v))||!is_finite((float)$v)||$v<0||$v>$max))$fail();return $v;};
 $choice=static function($v,$list)use($fail){if($v!==null&&!in_array($v,$list,true))$fail();return $v;};
 $integer=static function($v,$max=10000000000)use($number,$fail){$number($v,$max);if($v!==null&&!is_int($v))$fail();return $v;};
 $offers=[];
 foreach($r['offers'] as $i=>$o){
  if(($o['id']??null)!==$i+1)$fail();
  $model=$choice($o['model']??null,$models);
  $config=$o['configuration']??null;
  if($config!==null&&(!$market||!is_string($config)||!isset($market['quoteContracts'][$config])))$fail();
  $t=[];foreach($tech as $k){
   $f=$o['technical'][$k]??null;if(!is_array($f)||!in_array($f['status']??'', $statuses,true))$fail();
   foreach(['value','original'] as $field){$v=$f[$field]??null;if(is_numeric($v)&&!is_string($v))$number($v,100000);else $choice($v,['included','supported','optional','absent']);}
   $page=$integer($f['page']??null,50);if($page===0)$fail();
   $t[$k]=['value'=>$f['value']??null,'status'=>$f['status'],'original'=>$f['original']??null,'page'=>$page];
  }
  $p=$o['price']??[];
  foreach(['validUntil','checkedAt'] as $k)if(($p[$k]??null)!==null&&(!is_string($p[$k])||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$p[$k])))$fail();
  $price=['totalInclMinor'=>$integer($p['totalInclMinor']??null),'basis'=>$choice($p['basis']??null,['confirmed','unknown']),
   'observedMinor'=>$integer($p['observedMinor']??null),'taxBasis'=>$choice($p['taxBasis']??null,['incl','excl','unknown']),
   'vatBps'=>$integer($p['vatBps']??null,10000),'oneOffMinor'=>$integer($p['oneOffMinor']??null),
   'oneOffBasis'=>$choice($p['oneOffBasis']??null,['included','extra','unknown']),'recurringMinor'=>$integer($p['recurringMinor']??null),
   'validUntil'=>$p['validUntil']??null,'originalMinor'=>$integer($p['originalMinor']??null),
   'sourceStatus'=>$choice($p['sourceStatus']??null,$statuses),'checkedAt'=>$p['checkedAt']??null];
  $scope=$o['installation']??[];$w=$o['warranty']??[];
  $subset=static function($v,$allowed)use($fail){if(!is_array($v)||array_diff($v,$allowed))$fail();return array_values($v);};
  $offers[]=['id'=>$i+1,'model'=>$model,'configuration'=>$config,'technical'=>$t,'price'=>$price,
   'warranty'=>['coverage'=>$choice($w['coverage']??null,['product','product-installation']),
   'conditions'=>$subset($w['conditions']??[],['standaard']),'exclusions'=>$subset($w['exclusions']??[],['installatiefouten'])],
   'installation'=>['type'=>$choice($scope['type']??null,['material','standard-installation']),
   'inclusions'=>$subset($scope['inclusions']??[],['Materiaal','Plaatsing','Inbedrijfstelling','Meterkastwerk','Bekabeling']),
   'exclusions'=>$subset($scope['exclusions']??[],['Meterkastverzwaring','Bouwkundig werk','Extra bekabeling'])],
   'source'=>$choice($o['source']??null,['manual','document'])];
 }
 $s=$r['situation']??[];$situation=['phase'=>$choice($s['phase']??null,['1','3']),'goal'=>$choice($s['goal']??null,['self-use','backup','dynamic']),
  'solar'=>$choice($s['solar']??null,['yes','no']),'annual'=>$number($s['annual']??null),'generation'=>$number($s['generation']??null),'export'=>$number($s['export']??null),'interval'=>null];
 if(($s['interval']??null)!==null){$situation['interval']=[];foreach(['available','demand','hours'] as $k)$situation['interval'][$k]=$number($s['interval'][$k]??null);}
 $results=[];foreach(($r['results']??[]) as $i=>$v){
  if($i>=count($offers)||($v['id']??null)!==$i+1||!in_array($v['conclusion']??'',['attractive','cheaper-equivalent','cheaper-different','parity','expert','insufficient'],true))$fail();
  if(!$market&&!in_array($v['conclusion'],['expert','insufficient'],true))$fail();
  $alts=[];foreach(($v['alternatives']??[]) as $a){
   if(!$market||count($alts)>=3||!is_string($a['id']??null)||!preg_match('/^[A-Za-z0-9._:-]{1,80}$/D',$a['id']))$fail();
   $alts[]=['id'=>$a['id'],'amountMinor'=>$integer($a['amountMinor']??null)];
  }
  $levels=$v['levels']??[];$validLevels=['identity'=>['Gevalideerd','Onbevestigd'],'technical'=>['Gevalideerd','Bronwaarden zonder volledige validatie'],
   'price'=>['Prijsbasis bevestigd','Onvoldoende bevestigd'],'equivalence'=>['Per alternatief gecontroleerd','Onvoldoende onderbouwd'],'availability'=>['Gevalideerd','Onbevestigd']];
  $cleanLevels=[];foreach($validLevels as $k=>$values)$cleanLevels[$k]=$choice($levels[$k]??null,$values);
  $results[]=['id'=>$i+1,'conclusion'=>$v['conclusion'],'missing'=>$subset($v['missing']??[],$tech),
   'attention'=>$subset($v['attention']??[],['phase','backup','conflict']),'alternatives'=>$alts,
   'strengths'=>$subset($v['strengths']??[],$tech),'levels'=>$cleanLevels,'questions'=>$subset($v['questions']??[],['missing','expert','price'])];
 }
 if(count($results)!==count($offers))$fail();
 foreach($results as $i=>$result){
  if($result['alternatives']||!in_array($result['conclusion'],['expert','insufficient'],true)){
   $reference=strtotime($r['referenceTime']);
   if(!$reference||$reference>time()+60||time()-$reference>86400||!wg_offer_market_claim($offers[$i],$result,$market))$fail();
  }
 }
 $pairs=[];foreach(($r['pairs']??[]) as $p){
  $l=$p['left']??0;$h=$p['right']??0;
  if(!is_int($l)||!is_int($h)||$l<1||$h<=$l||$h>count($offers)||count($pairs)>=10||!is_bool($p['comparable']??null))$fail();
  $pairs[]=['left'=>$l,'right'=>$h,'comparable'=>$p['comparable'],'differenceMinor'=>$integer($p['differenceMinor']??null)];
 }
 if(count($pairs)!==count($offers)*(count($offers)-1)/2)$fail();
 $capacity=[];foreach(($r['capacity']??[]) as $i=>$c){
  if(($c['id']??null)!==$i+1||!in_array($c['status']??'',['limited','indicative'],true))$fail();
  $capacity[]=['id'=>$i+1,'status'=>$c['status'],'usable'=>$number($c['usable']??null),'nominal'=>$number($c['nominal']??null),'ceiling'=>$number($c['ceiling']??null)];
 }
 if(count($capacity)!==count($offers))$fail();
 $out=['schema'=>$r['schema'],'ruleVersion'=>$r['ruleVersion'],'referenceTime'=>$r['referenceTime'],'mode'=>$r['mode'],
  'situation'=>$situation,'offers'=>$offers,'results'=>$results,'pairs'=>$pairs,'capacity'=>$capacity,
  'guidance'=>['goal'=>$choice($r['guidance']['goal']??null,['self-use','backup','dynamic']),'needsInterval'=>(bool)($r['guidance']['needsInterval']??true)],
  'limitations'=>['Geen volledige marktvergelijking.','Controleer aansluiting, installatie en garantie met de installateur.'],'revision'=>$r['revision']];
 // Reject extra or noncanonical fields instead of retaining arbitrary input.
 if($out!==$r)$fail();
 return $out;
}
