#!/usr/bin/env bash
# Deploy one commit to one Coolify application, verify it from outside, roll back if it is unhealthy.
# Run by .github/workflows/deploy.yml after tools/check passed. Needs curl and jq.
#   env: COOLIFY_URL COOLIFY_TOKEN APP_UUID SITE_URL SHA (full commit)
#        [SIMULATE_FAILURE=true: rollback drill; DRILL_ROLLBACK_TO: its target if the site already serves SHA]
# Steps: remember the release that works now -> pin SHA on the app -> deploy -> wait -> smoke test the public site.
# On failure: pin the previous commit again and, if the site no longer serves it, redeploy it. Always exit 1 then.
# The app stays pinned to the last verified commit, so a manual "Deploy" in Coolify never ships untested code.
# The token needs the abilities read, write (pin) and deploy.
set -euo pipefail
: "${COOLIFY_URL:?}" "${COOLIFY_TOKEN:?}" "${APP_UUID:?}" "${SITE_URL:?}" "${SHA:?}"
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "deploy: SHA must be a full commit hash" >&2; exit 64; }

DEPLOY_TIMEOUT_S="${DEPLOY_TIMEOUT_S:-900}"
SMOKE_ATTEMPTS="${SMOKE_ATTEMPTS:-30}"
POLL_S="${POLL_S:-5}"
site="${SITE_URL%/}"

log() { echo "deploy: $*"; }

api() {  # api <method> <path> [json-body]
  local method="$1" path="$2" body="${3:-}"
  local args=(-fsS --max-time 30 -X "$method" -H "Authorization: Bearer $COOLIFY_TOKEN" -H "Accept: application/json")
  [ -z "$body" ] || args+=(-H "Content-Type: application/json" --data "$body")
  [ "$method" != GET ] || args+=(--retry 3 --retry-all-errors)   # never repeat a deploy request
  curl "${args[@]}" "${COOLIFY_URL%/}/api/v1$path"
}

get() { curl -fsS --max-time 15 "$site$1"; }

# version reported by a healthy site, empty otherwise
site_version() { get /api/health 2>/dev/null | jq -r 'select(.ok == true) | .version // empty' 2>/dev/null || true; }

serves() {  # serves <sha>: the site runs exactly this commit and backend, database, frontend and demo cache answer
  local v; v="$(site_version)"
  [[ "$v" == "${1:0:7}"* ]] || return 1
  get /api/health/db 2>/dev/null | jq -e '.ok == true' >/dev/null 2>&1 || { log "database health failed"; return 1; }
  get / >/dev/null 2>&1 || { log "frontend not served"; return 1; }
  get /api/demo >/dev/null 2>&1 || { log "/api/demo failed"; return 1; }
}

smoke() {  # smoke <sha> [attempts]
  local i
  for ((i = 1; i <= ${2:-$SMOKE_ATTEMPTS}; i++)); do
    serves "$1" && return 0
    sleep "$POLL_S"
  done
  log "site does not serve a healthy ${1:0:7} (reported version: '$(site_version)')"
  return 1
}

pin() { api PATCH "/applications/$APP_UUID" "$(jq -cn --arg s "$1" '{git_commit_sha: $s}')" >/dev/null; }

wait_deployment() {  # wait_deployment <deployment-uuid>
  local end=$((SECONDS + DEPLOY_TIMEOUT_S)) status="" last=""
  while ((SECONDS < end)); do
    status="$(api GET "/deployments/$1" 2>/dev/null | jq -r '.status // empty' 2>/dev/null || true)"
    [ "$status" = "$last" ] || { log "deployment $1: ${status:-unknown}"; last="$status"; }
    case "$status" in
      finished) return 0 ;;
      failed | cancelled*) return 1 ;;
    esac
    sleep "$POLL_S"
  done
  log "deployment $1 still '$status' after ${DEPLOY_TIMEOUT_S}s, cancelling"
  api POST "/deployments/$1/cancel" >/dev/null 2>&1 || true
  return 1
}

release() {  # release <sha>
  local response id
  pin "$1" || { log "could not pin $1 (token abilities? application uuid?)"; return 1; }
  response="$(api POST "/deploy?uuid=$APP_UUID")" || { log "deploy request failed"; return 1; }
  id="$(jq -r '.deployments[0].deployment_uuid // empty' <<<"$response")"
  [ -n "$id" ] || { log "Coolify queued no deployment: $(jq -rc '.deployments[0].message // .message // .' <<<"$response")"; return 1; }
  wait_deployment "$id" && smoke "$1"
}

pinned="$(api GET "/applications/$APP_UUID" | jq -r '.git_commit_sha // empty')" \
  || { log "cannot read the application from Coolify"; exit 1; }
running="$(site_version)"
if [[ "$running" =~ ^[0-9a-f]{40}$ ]]; then previous="$running"          # what works right now
elif [[ "$pinned" =~ ^[0-9a-f]{40}$ ]]; then previous="$pinned"          # site down: the last verified commit
else previous=""; fi
# A drill on the commit that already runs would have nothing to return to: use the commit the workflow names.
if [ "${SIMULATE_FAILURE:-false}" = true ] && { [ -z "$previous" ] || [ "$previous" = "$SHA" ]; }; then
  previous="${DRILL_ROLLBACK_TO:-}"
fi

log "releasing $SHA to $site (previous: ${previous:-none})"
if release "$SHA"; then
  if [ "${SIMULATE_FAILURE:-false}" != true ]; then log "OK $SHA"; exit 0; fi
  log "rollback drill: treating this healthy release as failed"
fi

log "FAILED $SHA"
if [ -z "$previous" ] || [ "$previous" = "$SHA" ]; then log "no previous release to roll back to"; exit 1; fi
log "rolling back to $previous"
if pin "$previous" && smoke "$previous" 3; then
  log "rolled back: the site still serves the previous release"      # e.g. the build failed, nothing was replaced
elif release "$previous"; then
  log "rolled back: previous release redeployed"
else
  log "ROLLBACK ALSO UNHEALTHY, needs a human"
fi
exit 1
