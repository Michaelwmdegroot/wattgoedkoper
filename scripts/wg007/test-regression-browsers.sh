#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
root=$PWD
dir=$(mktemp -d /tmp/wg007-regression-XXXXXX)
p1='';p2=''
cleanup(){ [ -z "$p1" ] || kill "$p1" 2>/dev/null || true; [ -z "$p2" ] || kill "$p2" 2>/dev/null || true; rm -rf "$dir"; }
trap cleanup EXIT INT TERM
mkdir "$dir/private";chmod 700 "$dir/private"
export WG_PRIVATE_DIR="$dir/private" WG006_LOCAL=1
php -r '$d=getenv("WG_PRIVATE_DIR");$p=bin2hex(random_bytes(12));$c=["origin"=>"http://127.0.0.1:8083","admin_username"=>"demo","admin_password_hash"=>password_hash($p,PASSWORD_DEFAULT),"encryption_key"=>base64_encode(random_bytes(32)),"hmac_key"=>bin2hex(random_bytes(32))];file_put_contents("$d/config.php","<?php return ".var_export($c,true).";");file_put_contents("$d/WG006-LOCAL-ONLY","local");file_put_contents("$d/login.txt",$p);'
export WG006_TEST_LOGIN_FILE="$dir/private/login.txt"
cd "$root"
node engine/serve.mjs > "$dir/engine.log" 2>&1 & p1=$!
php -S 127.0.0.1:8083 wg006/dev-router.php > "$dir/php.log" 2>&1 & p2=$!
for n in $(seq 1 50);do if curl -fsS http://127.0.0.1:8081/engine/ >/dev/null 2>&1 && curl -fsS http://127.0.0.1:8083/wg006/admin >/dev/null 2>&1;then break;fi;sleep .1;done
# Existing visual scripts write relative screenshots. Keep them outside the repository.
mkdir -p "$dir/docs/visual-review"
ln -s "$root/engine" "$dir/engine"
ln -s "$root/comparison" "$dir/comparison"
cd "$dir"
node "$root/engine/browser-test.mjs"
node "$root/tests/wg-browser.mjs"
node "$root/comparison/browser-test.mjs"
for browser in chromium webkit;do
 WG_BROWSER="$browser" node "$root/wg006/browser-test.mjs"
 env -u WG_PRIVATE_DIR WG_BROWSER="$browser" node "$root/intelligence/tests/browser.mjs"
done
