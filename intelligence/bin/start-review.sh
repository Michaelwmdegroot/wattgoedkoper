#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
private_dir=$(mktemp -d "${TMPDIR:-/tmp}/wg-intelligence-XXXXXX")
export WG_PRIVATE_DIR="$private_dir"
export WG_INTEL_REVIEW=1
php -r '
$d=getenv("WG_PRIVATE_DIR");$password=bin2hex(random_bytes(12));
$config=["private_dir"=>$d,"origin"=>"http://127.0.0.1:8082","admin_username"=>"demo","intelligence_role"=>"admin","admin_password_hash"=>password_hash($password,PASSWORD_DEFAULT),"encryption_key"=>base64_encode(random_bytes(32)),"hmac_key"=>bin2hex(random_bytes(32))];
file_put_contents($d."/config.php","<?php return ".var_export($config,true).";");
file_put_contents($d."/login.txt",$password);
'
php intelligence/bin/demo.php "$private_dir/intelligence.sqlite" "$private_dir/manifest.json" > "$private_dir/snapshot.json"
export WG_INTEL_SNAPSHOT="$private_dir/snapshot.json"
php intelligence/bin/stage-market.php
export WG_TBT_PRIVATE_DIR="${WG_TBT_PRIVATE_DIR:-$HOME/.codex/private-wg0042}"
if [ -f "$WG_TBT_PRIVATE_DIR/import-bundle.json" ]; then
 php intelligence/bin/stage-private-tbt.php
fi
node engine/serve.mjs &
node_pid=$!
cleanup() {
 kill "$node_pid" 2>/dev/null || true
 case "$private_dir" in */wg-intelligence-*) rm -rf "$private_dir";; esac
}
trap cleanup EXIT
trap 'exit 130' INT TERM
printf 'TBT-bronreview indien beschikbaar: http://127.0.0.1:8081/intelligence/tbt-review/\n'
printf 'Lokale review: http://127.0.0.1:8082/admin/intelligence\nGebruiker: demo\nWachtwoord: lees %s/login.txt\nConsumentenreview: node engine/serve.mjs op poort 8081\n' "$private_dir"
php -S 127.0.0.1:8082 intelligence/dev-router.php
