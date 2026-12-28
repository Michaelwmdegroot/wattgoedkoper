<?php
declare(strict_types=1);
namespace WattGoedkoper\Intelligence;
final class Access {
    public static function allows(string $role,string $action): bool {
        return in_array($action,match($role){
            'admin'=>['read','draft','import','review','release','rollback'],
            'reviewer'=>['read','draft','review'],
            'reader'=>['read'],
            default=>[]
        },true);
    }
}
