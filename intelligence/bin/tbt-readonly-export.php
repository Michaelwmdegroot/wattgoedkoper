<?php
// Run only with native WP-CLI eval-file on an authorized installation.
// Reads public product records. Writes JSON to stdout only.
if(!defined('WP_CLI')||!WP_CLI||!function_exists('get_post')||!function_exists('get_post_meta'))throw new RuntimeException('WP-CLI required');
$ids=explode(',',getenv('WG_TBT_IDS')?:'');
if(count($ids)>1000||!$ids||count(array_unique($ids))!==count($ids))throw new RuntimeException('Invalid IDs');
foreach($ids as $id)if(!preg_match('/^[1-9][0-9]{0,19}$/D',$id))throw new RuntimeException('Invalid ID');
$keys=['_sku','_price','_regular_price','_sale_price','_sale_price_dates_from','_sale_price_dates_to','_stock_status','_backorders','_tax_status','_tax_class','_tbt_catalog_series','_tbt_catalog_capacity_kwh_source','_tbt_catalog_modules','_tbt_catalog_module_capacity_kwh','_tbt_catalog_inverter_kw_source','_tbt_catalog_phase_source','_tbt_neo_import_owner','_tbt_neo_owner_release_record','_tbt_aura_master_id','_tbt_aura_lifecycle','_tbt_aura_installation_scope','_tbt_aura_backup_configuration','_tbt_aura_technical_release','_tbt_aura_commercial_release','_tbt_aura_asset_release','_tbt_aura_publication_release','_tbt_aura_release_fingerprint','_tbt_aura_technical_evidence','_tbt_aura_commercial_evidence','_tbt_aura_asset_evidence','_tbt_aura_publication_evidence'];
$presence=['_tbt_aura_release_fingerprint','_tbt_aura_technical_evidence','_tbt_aura_commercial_evidence','_tbt_aura_asset_evidence','_tbt_aura_publication_evidence'];
$posts=[];$meta=[];
foreach($ids as $id){
 $p=get_post((int)$id);
 if(!$p||$p->post_type!=='product'||$p->post_status!=='publish')continue;
 $title=wp_strip_all_tags($p->post_title);
 if(preg_match('/[@<>]|https?:|\+\d[\d ()-]{7,}/i',$title))$title='Product '.$id;
 $posts[]=['ID'=>$id,'post_title'=>substr($title,0,240),'post_status'=>'publish','post_type'=>'product'];
 foreach($keys as $key){
  $v=get_post_meta((int)$id,$key,true);
  if(!is_scalar($v)||$v==='')continue;
  $v=in_array($key,$presence,true)?'present':(string)$v;
  if(preg_match('/[@<>]|https?:|\+\d[\d ()-]{7,}/i',$v))continue;
  $meta[]=['post_id'=>$id,'meta_key'=>$key,'meta_value'=>substr($v,0,4096)];
 }
}
echo json_encode(['checked_at'=>gmdate('Y-m-d\TH:i:s\Z'),'posts'=>$posts,'meta'=>$meta],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)."\n";
