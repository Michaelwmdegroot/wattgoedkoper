<?php
require __DIR__.'/../src/Access.php';
use WattGoedkoper\Intelligence\Access;
foreach ([['reader','read',true],['reader','review',false],['reviewer','review',true],['reviewer','release',false],['admin','release',true],['unknown','read',false]] as [$r,$a,$expected]) {
 if(Access::allows($r,$a)!==$expected)throw new RuntimeException('Rolcontrole mislukt');
}
echo "PASS role policy\n";
