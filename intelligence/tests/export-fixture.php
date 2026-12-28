<?php
// Synthetic WordPress stand-ins for the read-only export contract.
define('WP_CLI',true);
function get_post($id){return $id===123?(object)['post_type'=>'product','post_status'=>'publish','post_title'=>'Fixture <b>battery</b>']:null;}
function wp_strip_all_tags($v){return strip_tags($v);}
function get_post_meta($id,$key,$single){return ['_sku'=>'TEST-1.5','_price'=>'7999.00','_tbt_aura_release_fingerprint'=>'secret-fingerprint','_tbt_aura_installation_scope'=>'contact@example.invalid','private_customer'=>'secret'][$key]??'';}
putenv('WG_TBT_IDS=123');
ob_start();require __DIR__.'/../bin/tbt-readonly-export.php';$data=json_decode(ob_get_clean(),true,512,JSON_THROW_ON_ERROR);
$flat=json_encode($data,JSON_THROW_ON_ERROR);
if(count($data['posts'])!==1||count($data['meta'])!==3||str_contains($flat,'secret')||str_contains($flat,'@'))throw new RuntimeException('Unsafe export');
echo "PASS synthetic read-only export contract\n";
