<?php
declare(strict_types=1);
namespace WattGoedkoper\Intelligence;
final class Fields {
    public static function valid(string $field,mixed $value,string $quality): bool {
        $dict=json_decode(file_get_contents(__DIR__.'/../data-dictionary.json'),true,512,JSON_THROW_ON_ERROR)['fields'];
        if(!isset($dict[$field])||!in_array($quality,['verified','derived','unknown','conflict','not_applicable'],true))return false;
        if(in_array($quality,['unknown','not_applicable','conflict'],true))return $value===null;
        return match($dict[$field]){
            'positive-number'=>(is_int($value)||is_float($value))&&is_finite((float)$value)&&$value>0&&$value<10000000,
            'positive-integer'=>is_int($value)&&$value>0&&$value<10000000,
            'phase'=>in_array($value,[1,3],true),
            'boolean'=>is_bool($value),
            'percent'=>(is_int($value)||is_float($value))&&$value>=0&&$value<=100,
            'dimensions'=>is_array($value)&&count($value)===3&&count(array_filter($value,fn($v)=>is_numeric($v)&&$v>0))===3,
            'text'=>is_string($value)&&strlen($value)>0&&strlen($value)<=500,
            default=>false
        };
    }
}
