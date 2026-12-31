#!/usr/bin/env bash
# Records the public congress data that development and tests run against.
# Rerun it during the event: schedule and streams are also kept per run under
# snapshots/, so that schedule changes can be replayed.
set -euo pipefail

event=40c3
year=2026
out="$(cd "$(dirname "$0")/.." && pwd)/fixtures/$event"
api="https://api.events.ccc.de/congress/$year"
hub="https://events.ccc.de/congress/$year/hub"
infos="https://events.ccc.de/congress/$year/infos"
c3nav="https://$event.c3nav.de/api/v2"
snapshot="$out/snapshots/$(date -u +%Y-%m-%dT%H%MZ)"

# Writes through a temporary file, so a failed request keeps the previous copy.
fetch() {
  local target="$out/$1" url="$2"
  shift 2
  mkdir -p "$(dirname "$target")"
  curl -fsSL --retry 3 -o "$target.tmp" "$@" "$url"
  mv "$target.tmp" "$target"
}
nav() { fetch "c3nav/$1" "$c3nav/$2" -H 'X-API-Key: anonymous' "${@:3}"; }

# Snapshot first, so that a later failure cannot lose it.
fetch schedule/schedule.v2.json "https://fahrplan.events.ccc.de/congress/$year/schedules/schedule.v2.json"
fetch "${snapshot#"$out/"}/streams.json" "https://streaming.media.ccc.de/streams/v2.json"
cp "$out/schedule/schedule.v2.json" "$snapshot/"
mkdir -p "$out/media"
# Empty outside of the event, while recorded mode needs streams to show.
if jq -e 'length > 0' "$snapshot/streams.json" >/dev/null; then
  cp "$snapshot/streams.json" "$out/media/"
fi
fetch media/relive.json "https://cdn.c3voc.de/relive/$event/index.json"

fetch schedule/schedule.json "$api/schedule.json"
# People come and go in the schedule, so earlier pictures are kept.
mkdir -p "$out/schedule/avatars"
pictures="$(mktemp -d)"
trap 'command rm -rf "$pictures" "${staging:-}"' EXIT
jq -r '.. | .avatar? // empty | select(startswith("https://"))' "$out/schedule/schedule.json" |
  sort -u | while read -r url; do
  [[ -e "$out/schedule/avatars/${url##*/}" ]] ||
    printf 'url = "%s"\noutput = "%s"\n' "$url" "$pictures/${url##*/}"
done >"$pictures/.list"
if [[ -s "$pictures/.list" ]]; then
  # Some pictures are gone, and curl names them. With --retry, it would keep
  # those that were cut off. The next run asks for them again.
  curl -fsSL --remove-on-error --parallel --parallel-max 6 --config "$pictures/.list" || true
  find "$pictures" -type f ! -name .list -exec mv {} "$out/schedule/avatars/" \;
fi

fetch schedule/official.ics "$api/ical/events/?kind=official"

fetch hub/openapi.json "$api/openapi.json"
fetch hub/openid-configuration.json "$hub/.well-known/openid-configuration"
fetch infos/startpage.en.html "$infos/startpage.html"
fetch infos/startpage.de.html "$infos/startpage.de.html"

fetch engelsystem/info.json "https://engel.events.ccc.de/api/v0-beta/info"

fetch media/conference.json "https://api.media.ccc.de/public/conferences/$event"
# The conference lists recordings without their files, those are only in the event.
staging="$(mktemp -d)"
jq -r --arg dir "$staging" '.events[].guid
  | "url = \"https://api.media.ccc.de/public/events/\(.)\"\noutput = \"\($dir)/\(.).json\""' \
  "$out/media/conference.json" |
  curl -fsSL --retry 3 --fail-early --parallel --parallel-max 6 --config -
mkdir -p "$out/media/events"
mv "$staging"/*.json "$out/media/events/"

nav openapi.json openapi.json
nav updates.json updates/fetch/
nav settings.json map/settings/
nav bounds.json map/bounds/
nav projection.json map/projection/
nav legend.json map/legend/0/
nav levels.json mapdata/levels/
nav locations.json map/locations/
nav locations-full.json map/locations/full/
location_id() { jq --arg slug "$1" 'first(.[] | select(.effective_slug == $slug)).id' "$out/c3nav/locations.json"; }
nav route-access-to-fork.json routing/route/ -H 'Content-Type: application/json' \
  -d "{\"origin\": $(location_id access), \"destination\": $(location_id fork)}"
