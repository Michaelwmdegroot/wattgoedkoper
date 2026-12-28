<?php
declare(strict_types=1);
// Only the loopback review launcher can use this disposable store.
$d=getenv('WG_PRIVATE_DIR');
if(PHP_SAPI!=='cli'||getenv('WG_INTEL_REVIEW')!=='1'||!$d||!str_starts_with(basename($d),'wg-intelligence-')||!is_file($d.'/intelligence.sqlite'))exit(1);
require __DIR__.'/../src/Platform.php';
$db=new PDO('sqlite:'.$d.'/intelligence.sqlite');
$id=$db->query("SELECT release_id FROM wi_active WHERE id='catalog'")->fetchColumn();
echo (new WattGoedkoper\Intelligence\Platform($db))->currentExport((string)$id,gmdate('Y-m-d\TH:i:s\Z'));
