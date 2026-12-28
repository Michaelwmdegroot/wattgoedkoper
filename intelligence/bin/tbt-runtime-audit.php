<?php
// Native WP-CLI only. Read-only WooCommerce getters and existing release predicates.
// Run via stdin to wp eval; never copy this file into the production webroot.
if(!defined('WP_CLI')||!WP_CLI||!function_exists('wc_get_product'))throw new RuntimeException('WP-CLI/WooCommerce required');
$ids=explode(',',getenv('WG_TBT_IDS')?:'');
if(count($ids)>1000||count(array_unique($ids))!==count($ids))throw new RuntimeException('Invalid IDs');
foreach($ids as $id)if(!preg_match('/^[1-9][0-9]{0,19}$/D',$id))throw new RuntimeException('Invalid ID');
$rows=[];
foreach($ids as $id){
 $p=wc_get_product((int)$id);
 if(!$p||$p->get_status('edit')!=='publish')continue;
 $meta=fn($k)=>get_post_meta((int)$id,$k,true);
 $safe=function($v){if(!is_scalar($v))return null;$v=wp_strip_all_tags((string)$v);return preg_match('/[@<>]|https?:|\+\d[\d ()-]{7,}/i',$v)?null:substr($v,0,500);};
 $terms=wp_get_post_terms((int)$id,'product_brand',['fields'=>'names']);
 $brand=is_array($terms)&&count($terms)===1?$safe($terms[0]):null;
 $aura=class_exists('TBT_Aura_Catalog')&&TBT_Aura_Catalog::is_aura($p);
 $candidate=$aura?$meta('_tbt_aura_candidate'):[];
 $candidate=is_array($candidate)?$candidate:[];
 $spec=[];
 foreach(['commercial_capacity_kwh','nominal_kwh','usable_kwh','module_count','module_model','inverter_model_reference','inverter_kw','phase'] as $k)$spec[$k]=$safe($candidate[$k]??null);
 $attributes=[];
 foreach($p->get_attributes() as $key=>$attribute){
  if(preg_match('/(?:model|serie|merk|brand|capaciteit|capacity|vermogen|fase|module|inverter|garantie)/i',(string)$key)){
   $value=$safe($p->get_attribute($key));if($value!==null&&$value!=='')$attributes[(string)$key]=$value;
  }
 }
 $raw=$p->get_price('edit');
 $gross=$raw!==''?wc_get_price_including_tax($p,['price'=>(float)$raw]):null;
 $rows[]=[
  'id'=>(string)$id,'sku'=>$safe($p->get_sku('edit')),'title'=>$safe($p->get_name('edit')),'brand'=>$brand,
  'series'=>$safe($meta('_tbt_catalog_series')),'modules'=>$safe($meta('_tbt_catalog_modules')),
  'capacity_display_kwh'=>$safe($meta('_tbt_catalog_capacity_kwh_source')),
  'inverter_kw'=>$safe($meta('_tbt_catalog_inverter_kw_source')),'phase'=>$safe($meta('_tbt_catalog_phase_source')),
  'price'=>$safe($raw),'gross'=>$gross===null?null:wc_format_decimal($gross,2),
  'regular'=>$safe($p->get_regular_price('edit')),'sale'=>$safe($p->get_sale_price('edit')),
  'sale_from'=>$p->get_date_on_sale_from('edit')?->date('c'),'sale_to'=>$p->get_date_on_sale_to('edit')?->date('c'),
  'on_sale'=>$p->is_on_sale(),'tax_status'=>$p->get_tax_status('edit'),'tax_class'=>$p->get_tax_class('edit'),
  'stock'=>$p->get_stock_status('edit'),'backorders'=>$p->get_backorders('edit'),'purchasable'=>$p->is_purchasable(),
  'visibility'=>$p->get_catalog_visibility('edit'),
  'aura_release'=>$aura?TBT_Aura_Catalog::released($p):null,
  'aura_master'=>$aura?$safe($meta('_tbt_aura_master_id')):null,
  'aura_lifecycle'=>$aura?$safe($meta('_tbt_aura_lifecycle')):null,
  'aura_dimensions'=>$aura?array_map(fn($k)=>$safe($meta('_tbt_aura_'.$k.'_release')),TBT_Aura_Catalog::DIMENSIONS):[],
  'aura_spec'=>$spec,'attributes'=>$attributes,'scope'=>$aura?$safe($meta('_tbt_aura_installation_scope')):null,
  'showroom_scope'=>function_exists('tbt_v2_showroom_price_inclusion_full')?$safe(tbt_v2_showroom_price_inclusion_full($p)):null,
  'backup_scope'=>$aura?$safe($meta('_tbt_aura_backup_configuration')):null,
  'neo_owner_marker'=>function_exists('tbt_v2_showroom_is_neo_aura_batch')?tbt_v2_showroom_is_neo_aura_batch($p):null,
  'price_contract_status'=>$safe($meta('_tbt_price_contract_status'))
 ];
}
echo json_encode(['schema'=>'wg-tbt-runtime/1','checked_at'=>gmdate('Y-m-d\TH:i:s\Z'),
 'currency'=>get_woocommerce_currency(),'prices_include_tax'=>wc_prices_include_tax(),
 'rows'=>$rows],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)."\n";
