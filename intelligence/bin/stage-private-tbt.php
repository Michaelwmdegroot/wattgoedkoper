<?php
declare(strict_types=1);
// Explicitly local, disposable review only. Never grants approvals.
$d=getenv('WG_PRIVATE_DIR');$input=getenv('WG_TBT_PRIVATE_DIR');
if(PHP_SAPI!=='cli'||getenv('WG_INTEL_REVIEW')!=='1'||!$d||!str_starts_with(basename($d),'wg-intelligence-')||!$input||!is_file($d.'/intelligence.sqlite'))exit(1);
$input=realpath($input);
if(!$input||($input===dirname(__DIR__,2))||str_starts_with($input,dirname(__DIR__,2).DIRECTORY_SEPARATOR))exit(1);
require __DIR__.'/../src/Platform.php';
$p=new WattGoedkoper\Intelligence\Platform(new PDO('sqlite:'.$d.'/intelligence.sqlite'));
$bundle=json_decode(file_get_contents($input.'/import-bundle.json'),true,512,JSON_THROW_ON_ERROR);
echo json_encode($p->importBundle($bundle,'local-tbt-review',gmdate('Y-m-d\TH:i:s\Z')),JSON_THROW_ON_ERROR)."\n";
if(is_file($input.'/candidate-bundle.json')){
 $c=json_decode(file_get_contents($input.'/candidate-bundle.json'),true,512,JSON_THROW_ON_ERROR);
 echo json_encode($p->importBundle($c,'local-tbt-draft',gmdate('Y-m-d\TH:i:s\Z')),JSON_THROW_ON_ERROR)."\n";
}
