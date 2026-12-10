#!/usr/bin/env bash
# End-to-end smoke test of the Worker API against local wrangler + local D1.
# Self-contained: starts the dev server, runs checks, stops it. Exits non-zero on any mismatch.
set -u
cd "$(dirname "$0")/.."

PORT=8788
BASE="http://localhost:$PORT"
TMP="${TMPDIR:-/tmp}/darts-smoke.$$"
mkdir -p "$TMP"
export XDG_CONFIG_HOME="${XDG_CONFIG_HOME:-$TMP/xdg}" WRANGLER_SEND_METRICS=false

[ -f .dev.vars ] || printf 'APP_PASSWORD=test\nSESSION_SECRET=test\n' > .dev.vars
[ -d dist ] || npm run build || exit 1

# Fresh local DB so reruns are deterministic.
PERSIST="$TMP/state"
npx wrangler d1 migrations apply darts --local --persist-to "$PERSIST" || exit 1
npx wrangler dev --port "$PORT" --persist-to "$PERSIST" > "$TMP/server.log" 2>&1 &
SERVER=$!
cleanup() { pkill -P "$SERVER" 2>/dev/null; kill "$SERVER" 2>/dev/null; rm -rf "$TMP"; }
trap cleanup EXIT

for _ in $(seq 1 60); do
  curl -s -o /dev/null "$BASE/api/players" && break
  sleep 1
done
curl -s -o /dev/null "$BASE/api/players" || { echo "server did not start"; cat "$TMP/server.log"; exit 1; }

FAIL=0
check() { # name expected actual
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected '$2' got '$3'"; FAIL=1; fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

check "login wrong password" 401 "$(code -X POST -H 'content-type: application/json' -d '{"password":"nope"}' "$BASE/api/login")"
check "no cookie" 401 "$(code "$BASE/api/players")"

# The cookie is Secure and we talk plain http, so extract the token and send it explicitly.
curl -s -D "$TMP/h" -o /dev/null -X POST -H 'content-type: application/json' -d '{"password":"test"}' "$BASE/api/login"
check "login ok" "204" "$(head -1 "$TMP/h" | awk '{print $2}')"
TOKEN=$(grep -i '^set-cookie:' "$TMP/h" | sed -E 's/^[^:]*: *session=([^;]*).*/\1/' | tr -d '\r')
grep -i '^set-cookie:' "$TMP/h" | grep -q 'HttpOnly; Secure; SameSite=Strict; Max-Age=31536000; Path=/' \
  && echo "ok   cookie flags" || { echo "FAIL cookie flags"; FAIL=1; }
C=(-H "Cookie: session=$TOKEN" -H 'content-type: application/json')

# No isMe sent: the first player becomes "me" server-side; the name is stored trimmed.
check "first player becomes me" '{"id":"p1","name":"Konsti","isMe":true}' \
  "$(curl -s "${C[@]}" -X POST -d '{"id":"p1","name":"  Konsti "}' "$BASE/api/players")"
check "create player 2" 201 "$(code "${C[@]}" -X POST -d '{"id":"p2","name":"Anna","isMe":false}' "$BASE/api/players")"
check "duplicate player id" 409 "$(code "${C[@]}" -X POST -d '{"id":"p2","name":"Dup"}' "$BASE/api/players")"
check "duplicate name (case-insensitive)" '{"error":"name taken"}' \
  "$(curl -s "${C[@]}" -X POST -d '{"id":"p3","name":" kONSTI "}' "$BASE/api/players")"
check "duplicate name status" 409 "$(code "${C[@]}" -X POST -d '{"id":"p3","name":"anna"}' "$BASE/api/players")"
check "rename to taken name" 409 "$(code "${C[@]}" -X PATCH -d '{"name":"KONSTI"}' "$BASE/api/players/p2")"
check "rename to taken name (spaces)" 409 "$(code "${C[@]}" -X PATCH -d '{"name":" anna "}' "$BASE/api/players/p1")"
# The unique index itself (migration 0002) rejects a raw insert that bypasses the API pre-check.
npx wrangler d1 execute darts --local --persist-to "$PERSIST" --command "INSERT INTO players (id, name) VALUES ('p9', ' ANNA ')" > "$TMP/idx.log" 2>&1
check "unique name index" yes "$(grep -q 'UNIQUE constraint failed' "$TMP/idx.log" && echo yes || echo no)"
check "non-boolean isMe" 400 "$(code "${C[@]}" -X POST -d '{"id":"p3","name":"X","isMe":"yes"}' "$BASE/api/players")"
check "login empty password" 401 "$(code -X POST -H 'content-type: application/json' -d '{"password":""}' "$BASE/api/login")"
check "patch isMe" 200 "$(code "${C[@]}" -X PATCH -d '{"isMe":true}' "$BASE/api/players/p2")"
check "isMe moved" '[{"id":"p1","name":"Konsti","isMe":false},{"id":"p2","name":"Anna","isMe":true}]' \
  "$(curl -s "${C[@]}" "$BASE/api/players")"

GAME='{"id":"g1","type":"x01","status":"finished","settings":{"start":501,"doubleOut":true,"doubleIn":false,"legsToWin":1},"playerIds":["p1","p2"],"startedAt":"2026-01-01T10:00:00Z","finishedAt":"2026-01-01T10:20:00Z","winnerPlayerId":"p1","darts":[{"leg":1,"playerId":"p1","turn":1,"dartNo":1,"segment":20,"multiplier":3,"score":60,"isBust":false,"remainingBefore":501},{"leg":1,"playerId":"p2","turn":1,"dartNo":1,"segment":25,"multiplier":2,"score":50,"isBust":false,"remainingBefore":501}]}'
check "put game 1st" 200 "$(code "${C[@]}" -X PUT -d "$GAME" "$BASE/api/games/g1")"
check "put game 2nd" 200 "$(code "${C[@]}" -X PUT -d "$GAME" "$BASE/api/games/g1")"
check "put id mismatch" 400 "$(code "${C[@]}" -X PUT -d "$GAME" "$BASE/api/games/other")"
check "put unknown player" 400 "$(code "${C[@]}" -X PUT -d "${GAME//\"p2\"/\"zz\"}" "$BASE/api/games/g1")"
check "put invalid payload" 400 "$(code "${C[@]}" -X PUT -d '{"id":"g1"}' "$BASE/api/games/g1")"

LIST=$(curl -s "${C[@]}" "$BASE/api/games?limit=50")
check "game listed once" '[{"id":"g1","type":"x01","status":"finished","startedAt":"2026-01-01T10:00:00Z","winnerPlayerId":"p1","playerIds":["p1","p2"]}]' "$LIST"

# Dart count is verified straight in the local D1 (no API exposes raw darts).
DARTS=$(npx wrangler d1 execute darts --local --persist-to "$PERSIST" --json --command 'SELECT COUNT(*) AS n FROM darts' 2>/dev/null | grep -o '"n": *[0-9]*' | grep -o '[0-9]*$')
check "darts count unchanged after 2 PUTs" 2 "$DARTS"

STATS=$(curl -s "${C[@]}" "$BASE/api/stats/p1")
check "stats x01 avg > 0" true "$(echo "$STATS" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>console.log(JSON.parse(s).x01.totals.threeDartAvg>0))')"
check "stats unknown player" 404 "$(code "${C[@]}" "$BASE/api/stats/nobody")"

# New game types (migration 0003): one game each, the Shanghai one a stored tie.
D='"darts":[{"leg":1,"playerId":"p1","turn":1,"dartNo":1,"segment":20,"multiplier":1,"score":20,"isBust":false,"remainingBefore":121}]'
G121='{"id":"n1","type":"121","status":"finished","settings":{"start":121,"dartLimit":9,"roundsToWin":3,"soloRounds":10},"playerIds":["p1","p2"],"startedAt":"2026-01-02T10:00:00Z","finishedAt":"2026-01-02T10:20:00Z","winnerPlayerId":"p1",'"$D"'}'
GSH='{"id":"n2","type":"shanghai","status":"finished","settings":{"rounds":7},"playerIds":["p1","p2"],"startedAt":"2026-01-03T10:00:00Z","finishedAt":"2026-01-03T10:20:00Z","winnerPlayerId":null,"tiedPlayerIds":["p1","p2"],'"$D"'}'
GHI='{"id":"n3","type":"halveit","status":"finished","settings":{"targets":[{"kind":"number","n":20}]},"playerIds":["p1"],"startedAt":"2026-01-04T10:00:00Z","finishedAt":"2026-01-04T10:20:00Z","winnerPlayerId":"p1",'"$D"'}'
check "put 121 game" 200 "$(code "${C[@]}" -X PUT -d "$G121" "$BASE/api/games/n1")"
check "put shanghai tie" 200 "$(code "${C[@]}" -X PUT -d "$GSH" "$BASE/api/games/n2")"
check "put halve-it game" 200 "$(code "${C[@]}" -X PUT -d "$GHI" "$BASE/api/games/n3")"
LIST=$(curl -s "${C[@]}" "$BASE/api/games?limit=50")
check "new types listed" "halveit,shanghai,121,x01" "$(echo "$LIST" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>console.log(JSON.parse(s).map(g=>g.type).join(",")))')"
check "shanghai tie returned" '["p1","p2"]' "$(echo "$LIST" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>console.log(JSON.stringify(JSON.parse(s).find(g=>g.id==="n2").tiedPlayerIds)))')"
check "stats has new sections" true "$(curl -s "${C[@]}" "$BASE/api/stats/p1" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{const j=JSON.parse(s);console.log(Boolean(j.g121&&j.shanghai&&j.halveit)||Object.keys(j).join("|"))})')"
for g in n1 n2 n3; do code "${C[@]}" -X DELETE "$BASE/api/games/$g" > /dev/null; done
check "delete game" 204 "$(code "${C[@]}" -X DELETE "$BASE/api/games/g1")"
check "game gone" '[]' "$(curl -s "${C[@]}" "$BASE/api/games")"
DARTS=$(npx wrangler d1 execute darts --local --persist-to "$PERSIST" --json --command 'SELECT COUNT(*) AS n FROM darts' 2>/dev/null | grep -o '"n": *[0-9]*' | grep -o '[0-9]*$')
check "darts cascaded" 0 "$DARTS"

[ "$FAIL" = 0 ] && echo "SMOKE OK" || { echo "SMOKE FAILED"; exit 1; }
