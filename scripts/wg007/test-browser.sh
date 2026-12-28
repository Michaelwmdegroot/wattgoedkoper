#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
node scripts/wg007/build.mjs
dir=$(mktemp -d /tmp/wg007-test-XXXXXX)
export WG_PRIVATE_DIR="$dir"
chmod 700 "$dir"
php tests/wg007-setup.php
php -S 127.0.0.1:18707 scripts/wg007/router.php > "$dir/server.log" 2>&1 &
pid=$!
cleanup(){ kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -rf "$dir"; }
trap cleanup EXIT INT TERM
for n in $(seq 1 50); do if curl -fsS http://127.0.0.1:18707/offertecheck/ >/dev/null; then break; fi; sleep .1; done
node tests/wg007-browser.mjs
node tests/wg007-market-fixture.mjs "$dir/market-test.json"
node tests/wg007-market-browser.mjs "$dir/market-test.json"
