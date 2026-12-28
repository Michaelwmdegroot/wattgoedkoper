<?php
declare(strict_types=1);
// A private, owner-approved manifest is necessary but never sufficient.
// Revalidate the release against the current editorial database on every request.
function wg_offer_market(PDO $db,array $config): ?array {
    if(($config['offer_g2_approved']??false)!==true||($config['offer_profile']??'second-opinion')!=='full-intelligence')return null;
    $path=$config['private_dir'].'/offer-market.json';
    $expected=$config['offer_market_sha256']??'';
    if(!is_file($path)||!is_string($expected)||!preg_match('/^[a-f0-9]{64}$/D',$expected))return null;
    $bytes=file_get_contents($path);
    if($bytes===false||!hash_equals($expected,hash('sha256',$bytes)))return null;
    try{
      $manifest=json_decode($bytes,true,64,JSON_THROW_ON_ERROR);
      if(($manifest['schema']??'')!=='wg-offer-market/1'||!is_string($manifest['release_id']??null))return null;
      $active=$db->query("SELECT release_id FROM wi_active WHERE id='catalog'")->fetchColumn();
      if($active!==$manifest['release_id'])return null;
      $root=dirname(__DIR__);
      require_once $root.'/intelligence/src/Platform.php';
      $json=(new WattGoedkoper\Intelligence\Platform($db))->currentExport($manifest['release_id'],gmdate('Y-m-d\TH:i:s\Z'));
      if(!hash_equals((string)($manifest['snapshot_sha256']??''),hash('sha256',$json)))return null;
      $snapshot=json_decode($json,true,64,JSON_THROW_ON_ERROR);
      if(($snapshot['data_mode']??'')!=='market'||($manifest['approval']['mode']??'')!=='market'
       ||($manifest['approval']['release_id']??'')!==$manifest['release_id']
       ||!is_array($manifest['quoteContracts']??null))return null;
      $identities=[];foreach($snapshot['configurations'] as $c)$identities[$c['identity']['id']]=$c;
      foreach($manifest['quoteContracts'] as $id=>$contract){
       $c=$identities[$id]??null;
       if(!$c||($contract['configuration_id']??null)!==$id||($contract['mode']??'')!=='market'
        ||($contract['status']??'')!=='approved'||($contract['model']??null)!==$c['identity']['model_number']
        ||empty($c['components']))return null;
       foreach(['usable_kwh','nominal_kwh','inverter_kw','phase','ems','backup','expandable','warranty_years'] as $k){
        $f=$c['facts'][$k]??null;
        if(!$f||!in_array($f['quality']??'', ['verified','derived'],true)
         ||($contract['technical'][$k]['value']??null)!==($f['value']??null))return null;
       }
      }
      return ['snapshot'=>$snapshot,'approval'=>$manifest['approval'],'quoteContracts'=>$manifest['quoteContracts']];
    }catch(Throwable){return null;}
}
// Recheck positive claims against the currently released, privately approved contract.
// Browser confirmations are user statements, never independent technical evidence.
function wg_offer_market_claim(array $offer,array $result,?array $market): bool {
    if(!$market||!is_string($offer['configuration']??null))return false;
    $contract=$market['quoteContracts'][$offer['configuration']]??null;
    if(!is_array($contract)||($contract['mode']??'')!=='market'||($contract['status']??'')!=='approved'
       ||($contract['model']??null)!==$offer['model'])return false;
    foreach($offer['technical'] as $k=>$f){
      if(!in_array($f['status'],['literal','corrected','manual','derived','verified'],true)
       ||$f['value']===null||($contract['technical'][$k]['value']??null)!==$f['value'])return false;
    }
    $scope=$contract['scope']??[];$w=$contract['warranty']??[];$p=$offer['price'];
    if(($scope['confirmed']??false)!==true||($w['confirmed']??false)!==true
      ||($scope['type']??null)!==$offer['installation']['type']
      ||($scope['inclusions']??null)!==$offer['installation']['inclusions']
      ||($scope['exclusions']??null)!==$offer['installation']['exclusions']
      ||($w['coverage']??null)!==$offer['warranty']['coverage']
      ||($w['conditions']??null)!==$offer['warranty']['conditions']
      ||($w['exclusions']??null)!==$offer['warranty']['exclusions']
      ||$p['basis']!=='confirmed'||!is_int($p['totalInclMinor'])||!is_int($p['recurringMinor'])
      ||($contract['recurring']['amount_minor']??null)!==$p['recurringMinor'])return false;
    $now=time();$checked=strtotime($contract['checked_at']??'');$until=strtotime($contract['valid_until']??'');
    if(!$checked||!$until||$checked>$now||$now-$checked>180*86400||$until<=$now)return false;
    $observed=$p['observedMinor'];$gross=$observed;
    if(!is_int($observed)||$observed<=0||!is_int($p['oneOffMinor'])||!in_array($p['oneOffBasis'],['included','extra'],true))return false;
    if($p['taxBasis']==='excl'){
      if(!is_int($p['vatBps'])||$p['vatBps']<0||$p['vatBps']>10000)return false;
      $gross=intdiv($observed*(10000+$p['vatBps'])+5000,10000);
    }elseif($p['taxBasis']!=='incl')return false;
    if($gross+($p['oneOffBasis']==='extra'?$p['oneOffMinor']:0)!==$p['totalInclMinor'])return false;
    if(!$p['checkedAt']||!$p['validUntil']||strtotime($p['checkedAt'])>$now||strtotime($p['validUntil'])<=$now)return false;
    foreach($result['alternatives'] as $a){
      $found=false;
      foreach($market['snapshot']['configurations'] as $c)foreach(($c['prices']??[]) as $price){
       $proof=$market['approval']['prices'][$price['id']]??null;
       if($price['id']!==$a['id']||!$proof||($proof['price_id']??null)!==$price['id']
          ||($price['review']??'')!=='approved'||($price['release']??'')!=='released'||($price['source_rights']??'')!=='approved'
          ||($price['withdrawn']??false)||($proof['withdrawn']??false)
          ||($proof['configuration_id']??null)!==$c['identity']['id']
          ||($price['amount_minor']??null)!==$a['amountMinor']||($price['tax_basis']??null)!=='incl'
          ||($price['currency']??null)!=='EUR'||($price['availability']??null)!=='available')continue;
       $listing=false;foreach(($c['listings']??[]) as $l)if(($l['id']??null)===($proof['listing_id']??null)&&($l['sku']??null)===($price['sku']??null))$listing=true;
       if(!$listing)continue;
       $t=strtotime($price['checked_at']??'');$end=strtotime($price['valid_until']??'');
       if(!$t||!$end||$t>$now||$end<=$now||$now-$t>7*86400)continue;
       if(($price['scope']??null)!==$scope['type']||($proof['scope']??null)!==$scope
        ||($proof['warranty']??null)!==$w||($proof['recurring']??null)!==$contract['recurring'])continue;
       $same=true;foreach($offer['technical'] as $k=>$f)if(($c['facts'][$k]['value']??null)!==$f['value'])$same=false;
       foreach(['identity','technical','compatibility','commercial','scope','price'] as $k)
        {
        $pr=$proof['proofs'][$k]??[];$pt=strtotime($pr['checked_at']??'');
        if(($pr['status']??'')!=='approved'||($pr['withdrawn']??false)||!$pt||$pt>$now||$now-$pt>180*86400
         ||(!empty($pr['valid_until'])&&strtotime($pr['valid_until'])<=$now))$same=false;
       }
       $meta=$price['metadata']['comparison']??[];
       if(($meta['scope']??null)!==$scope||($meta['recurring']??null)!==($contract['recurring']??null)
         ||($meta['one_off']['one_off_minor']??null)!==0) $same=false;
       $guard=$market['approval']['tbt_guard']??[];$gt=strtotime($guard['checked_at']??'');
       if(($price['category']??'')==='tbt'&&(!$gt||$gt>$now||$now-$gt>7*86400||($guard['status']??'')!=='approved'||($guard['withdrawn']??false)))$same=false;
       if(($price['category']??'')==='tbt'&&(($proof['guard']??'')!=='passed'
        ||($proof['guard_price_id']??null)!==$price['id']
        ||in_array($price['sku']??'', $market['approval']['tbt_guard']['excluded_skus']??[],true)))$same=false;
       if($same)$found=true;
      }
      if(!$found)return false;
    }
    if(!count($result['alternatives']))return false;
    $amounts=array_column($result['alternatives'],'amountMinor');$total=$p['totalInclMinor'];
    return match($result['conclusion']){
      'cheaper-equivalent'=>min($amounts)<$total,
      'attractive'=>min($amounts)>$total,
      'parity'=>in_array($total,$amounts,true),
      'expert','insufficient'=>false,
      default=>false
    };
}
