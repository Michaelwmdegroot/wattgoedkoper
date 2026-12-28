#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
node scripts/wg007/build.mjs
dir=$(mktemp -d /tmp/wg007-test-XXXXXX)
export WG_PRIVATE_DIR="$dir" WG007_REVIEW=1
chmod 700 "$dir"
trap 'rm -rf "$dir"' EXIT
php tests/wg007-setup.php
printf '\nLokale review http://127.0.0.1:18707/\nBeheer http://127.0.0.1:18707/admin/\nTestlogin test-admin / synthetic-test-password\nAdvies gebruikt uitsluitend Test Consument / +31000000000. Geen aflevering. Ctrl-C sluit de review.\n'
php -S 127.0.0.1:18707 scripts/wg007/router.php
