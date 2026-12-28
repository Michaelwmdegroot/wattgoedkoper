#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
node scripts/wg007/build.mjs
dir=$(mktemp -d /tmp/wg007-test-XXXXXX)
export WG_PRIVATE_DIR="$dir"
trap 'rm -rf "$dir"' EXIT
php tests/wg007-setup.php
node tests/wg007-report.mjs "$dir/report.json"
node tests/wg007-market-fixture.mjs "$dir/market-test.json"
php tests/wg007-db-test.php
