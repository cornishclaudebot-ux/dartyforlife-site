#!/bin/bash
# ============================================================
# DartyForLife — Posh auto-pull (runs on Aiden's Mac via launchd)
# GitHub Actions can't do this: Posh's Cloudflare 403s datacenter
# IPs. This Mac has a residential IP that Posh allows, so the pull
# runs here every 30 min, commits fresh events.json, and pushes —
# GitHub Pages redeploys the site automatically.
#
# Failure-proofing:
#  - Posh pull retries once after 60s before counting as a failure
#  - push retries once after re-rebasing (bot vs. human race)
#  - consecutive-failure streak tracked in logs/.pull-state;
#    after 3 strikes, ONE alert email, and only if the LIVE heartbeat
#    is also over 6h old (another Mac may be keeping the site fresh).
#    One recovery email if an alert went out. No spam in between.
#  - a bot rebase left half finished is aborted at the next start.
#    A person's rebase or merge is never touched.
#  - two Macs run this. The Mac Studio is primary. The MacBook sets
#    DFL_ROLE=standby and only publishes once the primary goes quiet
#    for 3h, then steps back when the primary publishes again.
# ============================================================
set -uo pipefail

export PATH="/Users/aidencornish/.nvm/versions/node/v22.22.3/bin:/Users/aidencornish/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
REPO="${DFL_REPO:-/Users/aidencornish/dartyforlife-site}"
STATE="$REPO/logs/.pull-state"
ALERT_TO="dartyforlife@gmail.com"
ALERT_FROM="DartyForLife Site Watchdog <rentals@apexaz.ai>"
RESEND_KEY_FILE="${DFL_KEY_FILE:-/Users/aidencornish/apex-audit-engine/.env}"
LIVE_HB="${DFL_LIVE_HB:-https://dartyforlife.com/heartbeat.txt}"
ROLE="${DFL_ROLE:-primary}"
BOT="dartyforlife-events-bot"
ALERTED="$REPO/logs/.alerted"      # exists while a DOWN email is outstanding
OWN_PUSH="$REPO/logs/.own-push"    # last commit this Mac published
# a dead connection must fail, not hang the job forever
export GIT_HTTP_LOW_SPEED_LIMIT=500 GIT_HTTP_LOW_SPEED_TIME=60 GIT_TERMINAL_PROMPT=0 GIT_EDITOR=true
cd "$REPO" || exit 1
mkdir -p logs

ts() { date -u +"%Y-%m-%dT%H:%M:%SZ"; }

send_alert() { # $1 subject, $2 body
  local key
  key=$(grep '^RESEND_API_KEY=' "$RESEND_KEY_FILE" 2>/dev/null | cut -d= -f2)
  [ -z "$key" ] && { echo "[$(ts)] no resend key, cannot alert"; return 1; }
  curl -s -m 20 -X POST "https://api.resend.com/emails" \
    -H "Authorization: Bearer $key" -H "Content-Type: application/json" \
    -d "$(python3 -c 'import json,sys; print(json.dumps({"from":sys.argv[1],"to":[sys.argv[2]],"subject":sys.argv[3],"text":sys.argv[4]}))' \
        "$ALERT_FROM" "$ALERT_TO" "$1" "$2")" >/dev/null 2>&1
}

fail_streak() { cat "$STATE" 2>/dev/null || echo 0; }

# age in whole minutes of the ISO time on stdin; prints nothing if unreadable
age_min() {
  python3 -c "
import datetime,sys
try:
    t=datetime.datetime.fromisoformat(sys.stdin.read().strip().replace('Z','+00:00'))
    print(int((datetime.datetime.now(datetime.timezone.utc)-t).total_seconds()//60))
except Exception: pass"
}

mark_failure() { # $1 = reason
  local n age; n=$(( $(fail_streak) + 1 )); echo "$n" > "$STATE"
  echo "[$(ts)] FAILURE #$n: $1"
  if [ "$n" -ge 3 ] && [ ! -f "$ALERTED" ]; then
    age=$(curl -s -m 20 "$LIVE_HB" | age_min)
    if [ -z "$age" ]; then
      echo "[$(ts)] no alert: live heartbeat unreadable from here (this Mac is probably offline)"
    elif [ "$age" -lt 360 ]; then
      echo "[$(ts)] no alert: live site is fresh (${age}m), another Mac is publishing"
    elif send_alert "DFL site auto-update is DOWN" \
"The live data on dartyforlife.com is $((age / 60)) hours old and this updater ($(hostname -s)) has failed $n times in a row.

Latest reason: $1
Log: ~/dartyforlife-site/logs/events-pull.log

The site is still up and serving the last good data."; then
      touch "$ALERTED"
      echo "[$(ts)] alert email sent"
    fi
  fi
  exit 1
}

mark_success() {
  if [ -f "$ALERTED" ]; then
    send_alert "DFL site auto-update RECOVERED" "The dartyforlife.com auto-updater is pulling and pushing again as of $(ts). No action needed." \
      && rm -f "$ALERTED" && echo "[$(ts)] recovery email sent"
  fi
  echo 0 > "$STATE"
}

# commits in range $1 that were NOT made by the bot
human_commits() { git log --format=%an "$1" 2>/dev/null | grep -vxc "$BOT"; }

# Clear what a crashed or beaten earlier run left behind. On 2026-12-27 both
# Macs committed 4 seconds apart, the retry rebase conflicted on a timestamp,
# and every later run died on "unresolved conflict".
heal() {
  local g orig d
  g=$(git rev-parse --git-dir) || mark_failure "not a git repo: $REPO"
  if [ -f "$g/index.lock" ] && [ -n "$(find "$g/index.lock" -mmin +60)" ] && ! pgrep -x git >/dev/null; then
    rm -f "$g/index.lock"; echo "[$(ts)] healed: removed a dead git lock"
  fi
  for d in rebase-merge rebase-apply; do
    [ -d "$g/$d" ] || continue
    orig=$(cat "$g/$d/orig-head" 2>/dev/null)
    if [ -n "$orig" ] && [ "$(human_commits "origin/main..$orig")" = "0" ]; then
      git rebase --abort >/dev/null 2>&1 || mark_failure "could not abort a stuck bot rebase"
      echo "[$(ts)] healed: aborted a stuck bot rebase"
    else
      mark_failure "a person's rebase is in progress in $REPO, left alone"
    fi
  done
  [ -f "$g/MERGE_HEAD" ] && mark_failure "a person's merge is in progress in $REPO, left alone"
  [ "$(git symbolic-ref --short -q HEAD)" = "main" ] || mark_failure "$REPO is not on branch main, left alone"
}

# Line up with origin/main. Unpushed bot commits are dropped, because the next
# lines rebuild that data from Posh. A person's commits and edits are kept.
align() {
  local gerr
  if [ "$(human_commits origin/main..HEAD)" = "0" ]; then
    git checkout -q HEAD -- events.json counts.json heartbeat.txt scripts/geocache.json 2>/dev/null
    git reset -q --keep origin/main 2>/dev/null && return 0
  fi
  gerr=$(git rebase --autostash origin/main 2>&1 >/dev/null) && return 0
  git rebase --abort >/dev/null 2>&1
  mark_failure "could not line up with origin/main: $(printf '%s' "$gerr" | tail -n 1 | cut -c1-200)"
}

echo "[$(ts)] pull-and-push start"

heal

# keep git's last line of stderr: 12 silent "git pull --rebase failed" strikes
# on 2026-11-05 left no way to tell a dead network from a real conflict
if ! gerr=$(git fetch -q origin main 2>&1); then
  mark_failure "git fetch failed: $(printf '%s' "$gerr" | tail -n 1 | cut -c1-200)"
fi
align

if [ "$ROLE" = "standby" ]; then
  hb=$(git show origin/main:heartbeat.txt 2>/dev/null | age_min)
  last_bot=$(git log -1 --author="$BOT" --format=%H origin/main)
  if [ -n "$hb" ] && [ "$hb" -lt 180 ] && [ "$last_bot" != "$(cat "$OWN_PUSH" 2>/dev/null)" ]; then
    echo "[$(ts)] standby: primary published ${hb}m ago, nothing to do"
    mark_success
    exit 0
  fi
  echo "[$(ts)] standby: primary is quiet (heartbeat ${hb:-unreadable}m), this Mac is publishing"
fi

# Posh pull with one retry (transient Cloudflare hiccups happen)
if ! node scripts/update-events.mjs; then
  echo "[$(ts)] first pull attempt failed, retrying in 60s"
  sleep 60
  node scripts/update-events.mjs || mark_failure "Posh pull failed twice (see log above)"
fi

# Re-bake the event cards, JSON-LD and sitemap from the fresh feed. Without
# this the baked schema freezes at its last manual run and starts advertising
# finished events to crawlers (a past-dated Event node sat on tempe.html for
# a week in Aug 2026). Idempotent; non-fatal so a bake bug can't stop data.
BAKED="sitemap.xml index.html majors.html bars.html tempe.html scottsdale.html best-places-to-go-out-tempe.html 18-and-over-events-phoenix.html rentals.html texts.html"
node scripts/render-seo.mjs || echo "[$(ts)] render-seo failed, pages keep their last bake"

# Heartbeat: proof the whole pull->push->deploy chain works, committed at
# most every 2h on quiet days. Lets the standby Mac, the watchdog + cloud sentinel tell "quiet week, no
# event changes" apart from "pipeline dead" without commit spam.
hb_age_ok() {
  [ -f heartbeat.txt ] || return 1
  python3 -c "
import datetime,sys
try:
    t=datetime.datetime.fromisoformat(open('heartbeat.txt').read().strip().replace('Z','+00:00'))
    sys.exit(0 if (datetime.datetime.now(datetime.timezone.utc)-t).total_seconds() < 2*3600 else 1)
except Exception: sys.exit(1)"
}

if git diff --quiet events.json scripts/geocache.json counts.json $BAKED 2>/dev/null; then
  if hb_age_ok; then
    echo "[$(ts)] no change, nothing to deploy"
    mark_success
    exit 0
  fi
  echo "[$(ts)] no data change, refreshing heartbeat"
fi

ts > heartbeat.txt
# -A so new AND removed cal/*.ics both get staged as events roll on and off
git add -A events.json scripts/geocache.json counts.json heartbeat.txt cal $BAKED
git -c user.name="dartyforlife-events-bot" -c user.email="actions@users.noreply.github.com" \
    commit -q -m "Auto-update events + going counts from Posh ($(date -u +"%Y-%m-%d %H:%MZ"))"

# Someone may have pushed while we were pulling Posh. If it was the other Mac,
# its data is seconds old, so ours is dropped. If it was a person, ours goes on
# top. Never leave a half finished rebase behind.
if ! git push -q origin main 2>/dev/null; then
  base=$(git rev-parse HEAD~1)
  git fetch -q origin main 2>/dev/null || mark_failure "git push failed and origin is unreachable"
  if git log --format=%an "$base..origin/main" | grep -qx "$BOT"; then
    align
    echo "[$(ts)] the other Mac published first, using its data"
    mark_success
    exit 0
  fi
  if ! git rebase --autostash origin/main >/dev/null 2>&1; then
    git rebase --abort >/dev/null 2>&1
    mark_failure "a person's push overlaps this update, rebuilding next run"
  fi
  git push -q origin main 2>/dev/null || mark_failure "git push failed twice"
fi
git rev-parse HEAD > "$OWN_PUSH"

echo "[$(ts)] pushed fresh data, site redeploying"
mark_success
