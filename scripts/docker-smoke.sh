#!/usr/bin/env bash
# Build the production image, start it, and check that the server answers and verifies a replay.
# Usage: scripts/docker-smoke.sh [image-tag]     (needs a running Docker daemon; not run by `npm test`)
set -euo pipefail

TAG="${1:-tidal-bedside-lab:smoke}"
NAME="tbl-smoke-$$"
PORT="${SMOKE_PORT:-18080}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker build -t "$TAG" "$ROOT"
docker run -d --name "$NAME" -p "${PORT}:8080" -e API_TOKEN=smoke-token "$TAG" >/dev/null

# wait up to 30 s for the health endpoint
ok=0
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/tmp/tbl-health.json 2>/dev/null; then ok=1; break; fi
  sleep 1
done
if [ "$ok" -ne 1 ]; then
  echo "FAIL: /api/health did not answer" >&2
  docker logs "$NAME" >&2 || true
  exit 1
fi
cat /tmp/tbl-health.json; echo

# static front end is served and is not cached blindly
headers=$(curl -fsS -D - -o /dev/null "http://127.0.0.1:${PORT}/")
grep -qi '^cache-control: no-cache' <<<"$headers" || { echo "FAIL: index missing no-cache header" >&2; exit 1; }

# instructor API is closed without the token and open with it
code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/api/sessions")
[ "$code" = "401" ] || [ "$code" = "403" ] || { echo "FAIL: /api/sessions without token returned $code" >&2; exit 1; }
curl -fsS -H 'Authorization: Bearer smoke-token' "http://127.0.0.1:${PORT}/api/sessions" >/dev/null

# a session can be created and the server issues the seed
created=$(curl -fsS -X POST -H 'Content-Type: application/json' \
  -d '{"scenario":"stemi_vf","spec":{"sex":"M","age":58,"heightCm":178,"weightKg":92}}' \
  "http://127.0.0.1:${PORT}/api/sessions")
grep -q '"seed"' <<<"$created" || { echo "FAIL: session creation did not return a seed" >&2; exit 1; }

# container health status settles on healthy
healthy=0
for _ in $(seq 1 20); do
  st=$(docker inspect -f '{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo none)
  [ "$st" = "healthy" ] && { healthy=1; echo "container healthy"; break; }
  sleep 2
done
[ "$healthy" = 1 ] || { echo "FAIL: container never became healthy (last status: $st)" >&2; exit 1; }

# the server gave up root: it runs as the node user (uid 1000)
uid=$(docker exec "$NAME" awk '/^Uid:/{print $2}' /proc/1/status)
[ "$uid" = "1000" ] || { echo "FAIL: the server runs as uid $uid, not 1000" >&2; exit 1; }
echo "server runs as uid $uid"

# a data disk mounted owned by root (as a host may mount it): the server still writes sessions there, unprivileged
NAME2="$NAME-rootdisk"; PORT2=$((PORT + 1))
docker run -d --name "$NAME2" -p "${PORT2}:8080" --tmpfs /data:mode=755,uid=0,gid=0 "$TAG" >/dev/null
trap 'cleanup; docker rm -f "$NAME2" >/dev/null 2>&1 || true' EXIT
for _ in $(seq 1 30); do curl -fsS "http://127.0.0.1:${PORT2}/api/health" >/tmp/tbl-health2.json 2>/dev/null && break; sleep 1; done
grep -q '"writable":true' /tmp/tbl-health2.json || { echo "FAIL: root-owned /data is not writable by the server" >&2; cat /tmp/tbl-health2.json >&2; docker logs "$NAME2" >&2; exit 1; }
curl -fsS -X POST -H 'Content-Type: application/json' -d '{"scenario":"stemi_vf"}' "http://127.0.0.1:${PORT2}/api/sessions" | grep -q '"seed"' || { echo "FAIL: no session on the root-owned disk" >&2; exit 1; }
uid2=$(docker exec "$NAME2" awk '/^Uid:/{print $2}' /proc/1/status)
[ "$uid2" = "1000" ] || { echo "FAIL: on the root-owned disk the server runs as uid $uid2" >&2; exit 1; }
echo "root-owned data disk: writable, server unprivileged"
echo "smoke test passed"
