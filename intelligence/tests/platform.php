<?php
declare(strict_types=1);
require __DIR__.'/../src/Platform.php';
use WattGoedkoper\Intelligence\Platform;
function check(bool $ok, string $message): void { if (!$ok) throw new RuntimeException($message); }
$socket=getenv('WG_TEST_MYSQL_SOCKET');
if ($socket && (!str_starts_with($socket,'/tmp/wg4-mariadb-') || !str_ends_with($socket,'/mysql.sock'))) throw new RuntimeException('Alleen geïsoleerde testsocket toegestaan');
$db=$socket?new PDO('mysql:unix_socket='.$socket.';dbname=wg_intel_test;charset=utf8mb4','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]):new PDO('sqlite::memory:');
$db->exec('CREATE TABLE legacy_probe (id INTEGER PRIMARY KEY, label VARCHAR(50))');
$db->exec("INSERT INTO legacy_probe VALUES (1,'preserved')");
$db->exec(file_get_contents(__DIR__.'/../migrations/001_intelligence.sql'));
$db->exec(file_get_contents(__DIR__.'/../migrations/002_observations.sql'));
$db->exec(file_get_contents(__DIR__.'/../migrations/001_intelligence.sql'));
$db->exec(file_get_contents(__DIR__.'/../migrations/002_observations.sql'));
check($db->query('SELECT label FROM legacy_probe WHERE id=1')->fetchColumn()==='preserved','Bestaande tabel gewijzigd');
$p=new Platform($db);
$db->exec("INSERT INTO wi_category VALUES ('battery','Battery');
INSERT INTO wi_brand VALUES ('demo','Demo');
INSERT INTO wi_family VALUES ('family','demo','battery','Demo family');
INSERT INTO wi_model VALUES ('model','family','Demo 9','g1','NL');
INSERT INTO wi_configuration VALUES ('config','model','NL');
INSERT INTO wi_identity_domain VALUES ('config','synthetic');
INSERT INTO wi_source VALUES ('source','synthetic','fixture:demo','v1','approved','final');
INSERT INTO wi_evidence VALUES ('evidence','source','p1','2026-12-28');
INSERT INTO wi_fact VALUES ('fact','configuration','config','usable_kwh','8.6','verified','evidence',NULL,NULL);");
$p->review('review-source','source','source','approved','fixture-reviewer','2026-12-28T10:00:00Z');
foreach (['brand'=>'demo','family'=>'family','model'=>'model','configuration'=>'config'] as $type=>$subject) $p->review('review-'.$type,$type,$subject,'approved','fixture-reviewer','2026-12-28T10:00:00Z');
$p->review('review-fact','fact','fact','approved','fixture-reviewer','2026-12-28T10:00:00Z');
$p->review('review-release','release','release','approved','fixture-reviewer','2026-12-28T10:01:00Z');
$r=$p->release('release',[['configuration_id'=>'config','fact_ids'=>['fact']]],'review-release','2026-12-28T10:02:00Z','synthetic');
check(hash('sha256',$p->export('release'))===$r['checksum'],'Checksum');
try{$p->release('unapproved',[['configuration_id'=>'config','fact_ids'=>['fact']]],'review-release','2026-12-28');throw new LogicException('Release accepted');}catch(RuntimeException $e){}
$db->exec("INSERT INTO wi_fact VALUES ('conflict','configuration','config','other',NULL,'conflict','evidence',NULL,NULL)");
$p->review('review-conflict','fact','conflict','approved','fixture-reviewer','2026-12-28');
$p->review('review-bad','release','bad','approved','fixture-reviewer','2026-12-28');
try{$p->release('bad',[['configuration_id'=>'config','fact_ids'=>['conflict']]],'review-bad','2026-12-28','synthetic');throw new LogicException('Conflict accepted');}catch(RuntimeException $e){}
try{$p->draft('fact',['id'=>'invalid-fact','subject_type'=>'configuration','subject_id'=>'config','field_name'=>'usable_kwh','value_json'=>'"not a number"','quality'=>'verified','evidence_id'=>'evidence','derivation_json'=>null,'supersedes_id'=>null],'reviewer','2026-12-28');throw new LogicException('Invalid value accepted');}catch(RuntimeException $e){}
$p->draft('fact',['id'=>'unknown-fact','subject_type'=>'configuration','subject_id'=>'config','field_name'=>'weight_kg','value_json'=>null,'quality'=>'unknown','evidence_id'=>'evidence','derivation_json'=>null,'supersedes_id'=>null],'reviewer','2026-12-28');
check($db->query("SELECT value_json FROM wi_fact WHERE id='unknown-fact'")->fetchColumn()===null,'Unknown not null');
try{$p->draft('brand',['id'=>'demo','name'=>'duplicate'],'reviewer','2026-12-28');throw new LogicException('Duplicate accepted');}catch(PDOException $e){}
try{$p->draft('configuration',['id'=>'bad-config','model_id'=>'missing','region'=>'NL'],'reviewer','2026-12-28');throw new LogicException('Foreign key bypass');}catch(PDOException $e){}
$db->exec("UPDATE wi_release SET snapshot_json='{}' WHERE id='release'");
try{$p->export('release');throw new LogicException('Tampering accepted');}catch(RuntimeException $e){}
echo "PASS additive schema, review gates, release checksum, tamper rejection\n";
