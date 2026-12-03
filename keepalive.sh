#!/usr/bin/env bash
set -u

BASE_DIR="/Users/ovo/.local/share/puresave"
cd "$BASE_DIR" || exit 1

CLOUDFLARED_BIN="$BASE_DIR/bin/cloudflared"
TUNNEL_LOG="$BASE_DIR/.tunnel_url.txt"
SERVER_LOG="$BASE_DIR/.server.log"
KEEPALIVE_LOG="$BASE_DIR/.keepalive.log"

LAST_SYNCED_URL=""
LAST_SYNCED_LAN=""
FAIL_COUNT=0
READY_FAIL_COUNT=0
LOOP_COUNT=0

log() {
  printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

trim_log_if_needed() {
  if [ -f "$KEEPALIVE_LOG" ]; then
    local size
    size=$(wc -c < "$KEEPALIVE_LOG" 2>/dev/null || echo 0)
    if [ "$size" -gt 1048576 ]; then
      tail -n 500 "$KEEPALIVE_LOG" > "${KEEPALIVE_LOG}.tmp" && mv "${KEEPALIVE_LOG}.tmp" "$KEEPALIVE_LOG"
    fi
  fi
}

get_gh_token() {
  if [ -f "$BASE_DIR/.gh_token" ]; then
    tr -d '[:space:]' < "$BASE_DIR/.gh_token"
    return 0
  fi
  printf "protocol=https\nhost=github.com\nusername=jenmenxu-ctrl\n" | git credential-osxkeychain get 2>/dev/null | awk -F= '$1=="password"{print $2; exit}'
}

check_tunnel_url() {
  local url="$1"
  local timeout="${2:-6}"
  if curl -sf --max-time "$timeout" "${url}/api/status" >/dev/null 2>&1; then
    return 0
  fi
  local host="${url#https://}"
  host="${host%%/*}"
  local real_ip=""
  real_ip=$(python3 - "$host" <<'PY' 2>/dev/null
import sys, json, urllib.request
host = sys.argv[1]
for doh in (
    f"https://cloudflare-dns.com/dns-query?name={host}&type=A",
    f"https://dns.alidns.com/resolve?name={host}&type=A",
):
    try:
        req = urllib.request.Request(doh, headers={"accept": "application/dns-json", "User-Agent": "puresave"})
        with urllib.request.urlopen(req, timeout=4) as r:
            data = json.loads(r.read().decode("utf-8"))
        for ans in data.get("Answer") or []:
            ip = ans.get("data", "")
            if ip and not ip.startswith("198.18.") and "." in ip:
                print(ip)
                sys.exit(0)
    except Exception:
        pass
PY
)
  if [ -n "$real_ip" ]; then
    if curl -sf --max-time "$timeout" --interface en0 --resolve "${host}:443:${real_ip}" "${url}/api/status" >/dev/null 2>&1; then
      return 0
    fi
    if curl -sf --max-time "$timeout" --resolve "${host}:443:${real_ip}" "${url}/api/status" >/dev/null 2>&1; then
      return 0
    fi
  fi
  return 1
}

ensure_server() {
  if ! lsof -ti tcp:3456 -sTCP:LISTEN >/dev/null 2>&1; then
    log "Local server :3456 not listening, starting node server.js..."
    nohup node "$BASE_DIR/server.js" >> "$SERVER_LOG" 2>&1 &
    for _ in $(seq 1 25); do
      if curl -sf --max-time 2 http://127.0.0.1:3456/api/status >/dev/null 2>&1; then
        log "Local server :3456 is ready."
        return 0
      fi
      sleep 0.2
    done
    log "Warning: local server did not respond within 5s after startup."
  fi
}

restart_cloudflared() {
  pkill -x cloudflared >/dev/null 2>&1 || true
  pkill -f "cloudflared tunnel" >/dev/null 2>&1 || true
  rm -f "$TUNNEL_LOG"
  FAIL_COUNT=0
  READY_FAIL_COUNT=0
  LAST_SYNCED_URL=""
  sleep 2
}

ensure_cloudflared() {
  if [ ! -x "$CLOUDFLARED_BIN" ]; then
    log "Error: $CLOUDFLARED_BIN is missing or not executable."
    return 1
  fi
  if ! pgrep -x cloudflared >/dev/null 2>&1; then
    rm -f "$TUNNEL_LOG"
    log "Starting cloudflared quick tunnel..."
    nohup "$CLOUDFLARED_BIN" tunnel --protocol http2 --no-autoupdate --metrics 127.0.0.1:0 --url http://127.0.0.1:3456 --logfile "$TUNNEL_LOG" >/dev/null 2>&1 &
    sleep 3
  fi
}

while true; do
  LOOP_COUNT=$((LOOP_COUNT + 1))
  if [ $((LOOP_COUNT % 120)) -eq 1 ]; then
    trim_log_if_needed
  fi

  ensure_server

  if [ -f "$TUNNEL_LOG" ] && tail -n 15 "$TUNNEL_LOG" | grep -qE "Tunnel not found|TLS handshake with edge error|Unauthorized|Unable to establish"; then
    log "Fatal tunnel error detected in .tunnel_url.txt, restarting cloudflared..."
    restart_cloudflared
  fi

  if [ $((LOOP_COUNT % 6)) -eq 0 ] && [ -n "$LAST_SYNCED_URL" ]; then
    if curl -sf --max-time 3 http://127.0.0.1:3456/api/status >/dev/null 2>&1; then
      if ! check_tunnel_url "$LAST_SYNCED_URL" 8; then
        FAIL_COUNT=$((FAIL_COUNT + 1))
        log "Health check failed for ${LAST_SYNCED_URL} (${FAIL_COUNT}/3)"
        if [ "$FAIL_COUNT" -ge 3 ]; then
          log "Tunnel failed 3 consecutive checks, restarting cloudflared..."
          restart_cloudflared
        fi
      else
        FAIL_COUNT=0
      fi
    fi
  fi

  ensure_cloudflared

  if [ -f "$TUNNEL_LOG" ]; then
    CUR_URL=$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | tail -n 1 || true)
    LAN_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "127.0.0.1")
    if [ -n "$CUR_URL" ] && { [ "$CUR_URL" != "$LAST_SYNCED_URL" ] || [ "$LAN_IP" != "$LAST_SYNCED_LAN" ]; }; then
      READY=0
      for _ in $(seq 1 5); do
        if check_tunnel_url "$CUR_URL" 6; then
          READY=1
          break
        fi
        sleep 3
      done

      if [ "$READY" -eq 1 ]; then
        READY_FAIL_COUNT=0
        GH_TOK=$(get_gh_token)
        if [ -n "$GH_TOK" ]; then
          git checkout -- tunnel.json public/tunnel.json docs/tunnel.json >/dev/null 2>&1 || true
          git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOK" | base64)" fetch origin main >/dev/null 2>&1 || true
          git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOK" | base64)" pull --rebase origin main >/dev/null 2>&1 || true
        fi

        printf '{"publicUrl":"https://puresave-backend-production.up.railway.app","macTunnelUrl":"%s","lanUrl":"http://%s:3456","updatedAt":%s}\n' "$CUR_URL" "$LAN_IP" "$(date +%s)" > tunnel.json
        cp tunnel.json public/tunnel.json 2>/dev/null || true
        cp tunnel.json docs/tunnel.json 2>/dev/null || true

        if [ -n "$GH_TOK" ]; then
          git add tunnel.json public/tunnel.json docs/tunnel.json >/dev/null 2>&1 || true
          if git diff --cached --quiet; then
            LAST_SYNCED_URL="$CUR_URL"
            LAST_SYNCED_LAN="$LAN_IP"
          else
            git commit -m "chore: sync active tunnel endpoint" >/dev/null 2>&1 || true
            if git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOK" | base64)" push origin main >/dev/null 2>&1; then
              log "Synced active tunnel endpoint: ${CUR_URL} (LAN: ${LAN_IP})"
              LAST_SYNCED_URL="$CUR_URL"
              LAST_SYNCED_LAN="$LAN_IP"
            else
              log "Failed to push tunnel.json to GitHub main."
            fi
          fi
        else
          log "Updated local tunnel.json (no GitHub token available): ${CUR_URL}"
          LAST_SYNCED_URL="$CUR_URL"
          LAST_SYNCED_LAN="$LAN_IP"
        fi
      else
        READY_FAIL_COUNT=$((READY_FAIL_COUNT + 1))
        log "Candidate tunnel ${CUR_URL} not reachable yet (${READY_FAIL_COUNT}/3), will retry."
        if [ "$READY_FAIL_COUNT" -ge 3 ]; then
          log "Candidate tunnel ${CUR_URL} failed DNS/edge readiness 3 times, recreating tunnel..."
          restart_cloudflared
        fi
      fi
    fi
  fi

  sleep 5
done
