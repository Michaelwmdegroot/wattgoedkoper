<?php
declare(strict_types=1);
namespace WattGoedkoper\Intelligence;
final class Price {
    public static function valid(array $meta): bool {
        foreach (['checked_at','kind','availability','region','original_display','installations','one_off','recurring','conditions','components'] as $key) if (!array_key_exists($key,$meta)) return false;
        $allowed=['checked_at','kind','availability','region','original_display','installations','one_off','recurring','conditions','components','valid_until','tax_rate_bps'];
        if(array_diff(array_keys($meta),$allowed))return false;
        foreach(['one_off','recurring'] as $key){
            if(!is_array($meta[$key]))return false;
            foreach($meta[$key] as $entry)if(!is_array($entry)||array_diff(array_keys($entry),['kind','amount_minor'])||!is_int($entry['amount_minor']??null)||$entry['amount_minor']<0||!preg_match('/^[a-z0-9_-]{1,60}$/D',(string)($entry['kind']??'')))return false;
        }
        foreach(['conditions','components'] as $key){
            if(!is_array($meta[$key]))return false;
            foreach($meta[$key] as $entry)if(!is_string($entry)||!preg_match('/^[a-z0-9_-]{1,96}$/D',$entry))return false;
        }
        $date=fn($v)=>is_string($v)&&preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v)&&($d=\DateTimeImmutable::createFromFormat('!Y-m-d',$v))&&$d->format('Y-m-d')===$v;
        return $date($meta['checked_at'])&&(!isset($meta['valid_until'])||$date($meta['valid_until']))&&
            in_array($meta['kind'],['regular','sale'],true)&&in_array($meta['availability'],['available','backorder','unknown','unavailable'],true)&&
            in_array($meta['installations'],['standard','specific','excluded','custom','unknown'],true)&&
            is_string($meta['region'])&&preg_match('/^[A-Z]{2}$/D',$meta['region'])&&
            is_string($meta['original_display'])&&preg_match('/^(?:Demo prijs|[€0-9 .,]+(?: EUR)?)$/uD',$meta['original_display'])&&
            is_array($meta['one_off'])&&is_array($meta['recurring'])&&is_array($meta['components'])&&is_array($meta['conditions'])&&
            (!isset($meta['tax_rate_bps'])||is_int($meta['tax_rate_bps'])&&$meta['tax_rate_bps']>=0&&$meta['tax_rate_bps']<=10000);
    }
}
