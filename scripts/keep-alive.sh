#!/usr/bin/env bash
# Ask the public AfterCall health check to respond. An inbound request is what
# resets Render's 15-minute free-tier idle timer. /health does not call Gemini.
# A cache-busting query keeps a proxy from answering without waking the instance.
set -euo pipefail

url="${KEEPALIVE_URL:-https://aftercall-sh39.onrender.com/health}"
url="${url}?ping=$(date +%s)"

for attempt in 1 2 3 4 5 6; do
  tmp="$(mktemp)"
  code="$(curl -sS -m 25 -o "$tmp" -w "%{http_code}" "$url" || echo "000")"
  body="$(tr '\n' ' ' < "$tmp" | cut -c 1-180)"
  rm -f "$tmp"
  echo "attempt ${attempt}: HTTP ${code} body=${body}"
  if [ "$code" = "200" ] && [ "$body" = "ok" ]; then
    echo "AfterCall health check returned ok."
    exit 0
  fi
  sleep 10
done

echo "AfterCall did not return a plain ok from /health. If the log shows Render's wake page, the instance was still starting."
exit 1
