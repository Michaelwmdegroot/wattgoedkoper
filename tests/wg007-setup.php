<?php
// Disposable synthetic environment. No SMTP settings or production credentials.
if(PHP_SAPI!=='cli')exit(1);
$d=getenv('WG_PRIVATE_DIR');
if(!$d||!str_starts_with(basename($d),'wg007-test-')||!is_dir($d))exit(1);
$c=['origin'=>'http://127.0.0.1:18707','admin_username'=>'test-admin','admin_password_hash'=>password_hash('synthetic-test-password',PASSWORD_DEFAULT),
 'encryption_key'=>base64_encode(random_bytes(32)),'hmac_key'=>bin2hex(random_bytes(32)),
 'offer_advice_approved_version'=>'2026-11-v2'];
if(getenv('WG007_REVIEW')==='1'){$c['offer_review_only']=true;$c['offer_review_validator']='wg007_review_contact';$c['offer_review_hint']='Gebruik Test Consument en +31000000000, eventueel demo@example.test.';}
file_put_contents($d.'/config.php','<?php return '.var_export($c,true).';');chmod($d.'/config.php',0600);
require __DIR__.'/../lib/bootstrap.php';
$db=wg_db(wg_require_config(wg_config()));
$db->exec("CREATE TABLE offer_dossiers(id TEXT PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,owner_hash TEXT NOT NULL,revision TEXT NOT NULL,payload TEXT NOT NULL,state TEXT NOT NULL,consent_at TEXT NOT NULL,withdrawn_at TEXT);
CREATE TABLE offer_revisions(dossier_id TEXT REFERENCES offer_dossiers(id) ON DELETE CASCADE,revision TEXT,payload TEXT,created_at TEXT,PRIMARY KEY(dossier_id,revision));
CREATE TABLE offer_history(id INTEGER PRIMARY KEY AUTOINCREMENT,dossier_id TEXT REFERENCES offer_dossiers(id) ON DELETE CASCADE,state TEXT,actor TEXT,at TEXT);");
