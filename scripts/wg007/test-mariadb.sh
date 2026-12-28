#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
dir=$(mktemp -d /tmp/wg4-mariadb-XXXXXX)
pid=''
extra=''
cleanup(){ if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; rm -f tests/.wg6-mysql-backend.php tests/.wg6-newsletter-mysql.php; rm -rf "$dir"; if [ -n "$extra" ]; then rm -rf "$extra"; fi; }
trap cleanup EXIT
mariadb-install-db --no-defaults --datadir="$dir/data" --auth-root-authentication-method=normal > /tmp/wg6-mariadb-install.log 2>&1
mariadbd --no-defaults --datadir="$dir/data" --socket="$dir/mysql.sock" --pid-file="$dir/mysql.pid" --skip-networking --log-error="$dir/server.log" &
pid=$!
for n in $(seq 1 100); do [ -S "$dir/mysql.sock" ] && break; sleep .1; done
mariadb --no-defaults --socket="$dir/mysql.sock" -uroot -e "CREATE DATABASE wg_intel_test; CREATE DATABASE wattgoedkoper_ci; CREATE USER 'wattgoedkoper_ci'@'localhost' IDENTIFIED BY 'ci-password-not-a-secret'; GRANT ALL ON wattgoedkoper_ci.* TO 'wattgoedkoper_ci'@'localhost';"
export WG_TEST_MYSQL_SOCKET="$dir/mysql.sock" WG_TEST_MYSQL_NAME=wattgoedkoper_ci WG_TEST_MYSQL_USER=wattgoedkoper_ci WG_TEST_MYSQL_PASSWORD=ci-password-not-a-secret
for test in platform lifecycle market-import; do
 mariadb --no-defaults --socket="$dir/mysql.sock" -uroot -e "DROP DATABASE wg_intel_test; CREATE DATABASE wg_intel_test;"
 php "intelligence/tests/$test.php"
done
# Use the same backend tests over the isolated Unix socket, with only the test host changed.
sed "s/'host'=>'127.0.0.1'/'host'=>'localhost'/" tests/mysql_backend_test.php > tests/.wg6-mysql-backend.php
sed 's/mysql:host=127.0.0.1/mysql:host=localhost/' tests/newsletter_mysql_test.php > tests/.wg6-newsletter-mysql.php
mkdir "$dir/ini"
printf 'pdo_mysql.default_socket=%s/mysql.sock\nerror_reporting=E_ALL & ~E_DEPRECATED\n' "$dir" > "$dir/ini/99-test.ini"
export PHP_INI_SCAN_DIR=":$dir/ini"
php tests/.wg6-mysql-backend.php
php tests/.wg6-newsletter-mysql.php
export WG006_TEST_MYSQL_SOCKET="$dir/mysql.sock"
php wg006/store.test.php

extra=$(mktemp -d /tmp/wg007-test-XXXXXX)
export WG_PRIVATE_DIR="$extra"
php tests/wg007-setup.php
node scripts/wg007/build.mjs
node tests/wg007-report.mjs "$extra/report.json"
node tests/wg007-market-fixture.mjs "$extra/market-test.json"
php tests/wg007-db-test.php mysql
