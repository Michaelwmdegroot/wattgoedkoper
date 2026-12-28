<?php
declare(strict_types=1);
require __DIR__.'/../src/Platform.php';
use WattGoedkoper\Intelligence\Platform;
$socket=getenv('WG_TEST_MYSQL_SOCKET');
if($socket&&(!str_starts_with($socket,'/tmp/wg4-mariadb-')||!str_ends_with($socket,'/mysql.sock')))throw new RuntimeException('Invalid test socket');
$db=$socket?new PDO('mysql:unix_socket='.$socket.';dbname=wg_intel_test;charset=utf8mb4','root',''):new PDO('sqlite::memory:');
foreach(['001_intelligence.sql','002_observations.sql'] as $f)$db->exec(file_get_contents(__DIR__.'/../migrations/'.$f));
$p=new Platform($db);
$b=json_decode(file_get_contents(__DIR__.'/../market-import-bundle.json'),true,512,JSON_THROW_ON_ERROR);
$r=$p->importBundle($b,'source-review','2026-12-28T12:00:00Z');
if($r['count']!==count($b['records'])||$p->importBundle($b,'source-review','2026-12-28T12:00:00Z')['state']!=='unchanged')throw new RuntimeException('Import mismatch');
if((int)$db->query('SELECT COUNT(*) FROM wi_observation')->fetchColumn()!==113||(int)$db->query('SELECT COUNT(*) FROM wi_release')->fetchColumn()!==0)throw new RuntimeException('Unexpected market publication');
$p->review('test-release','release','market-release','approved','test','2026-12-28T12:00:00Z');
try{$p->release('market-release',[['configuration_id'=>'config-missing','fact_ids'=>[]]],'test-release','2026-12-28T12:00:00Z','market');throw new LogicException('Unreviewed release');}catch(RuntimeException $e){}
echo "PASS market source import, idempotency, 113 observations, no automatic release\n";
