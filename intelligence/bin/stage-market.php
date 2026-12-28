<?php
declare(strict_types=1);
$d=getenv('WG_PRIVATE_DIR');
if(PHP_SAPI!=='cli'||getenv('WG_INTEL_REVIEW')!=='1'||!$d||!str_starts_with(basename($d),'wg-intelligence-'))exit(1);
require __DIR__.'/../src/Platform.php';
$db=new PDO('sqlite:'.$d.'/intelligence.sqlite');
$p=new WattGoedkoper\Intelligence\Platform($db);
$bundle=json_decode(file_get_contents(__DIR__.'/../market-import-bundle.json'),true,512,JSON_THROW_ON_ERROR);
echo json_encode($p->importBundle($bundle,'source-review-import',gmdate('Y-m-d\TH:i:s\Z')),JSON_THROW_ON_ERROR)."\n";
