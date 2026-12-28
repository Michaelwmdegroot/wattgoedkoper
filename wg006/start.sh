#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
dir=$(mktemp -d "${TMPDIR:-/tmp}/wg006-local-XXXXXX")
chmod 700 "$dir"
export WG_PRIVATE_DIR="$dir" WG006_LOCAL=1
php -r '
$d=getenv("WG_PRIVATE_DIR");$password=bin2hex(random_bytes(12));
$c=["origin"=>"http://127.0.0.1:8083","admin_username"=>"demo","admin_password_hash"=>password_hash($password,PASSWORD_DEFAULT),
"encryption_key"=>base64_encode(random_bytes(32)),"hmac_key"=>bin2hex(random_bytes(32))];
file_put_contents("$d/config.php","<?php return ".var_export($c,true).";");
file_put_contents("$d/WG006-LOCAL-ONLY","local");file_put_contents("$d/login.txt",$password);
'
printf 'Consument: http://127.0.0.1:8083/prototype/?expert=1&comparison-test=1#offer\nBeheer: http://127.0.0.1:8083/wg006/admin\nGebruiker: demo; wachtwoord in %s/login.txt\n' "$dir"
# Keep the isolated database available until the process exits.
trap 'rm -rf "$dir"' EXIT
php -S 127.0.0.1:8083 wg006/dev-router.php
