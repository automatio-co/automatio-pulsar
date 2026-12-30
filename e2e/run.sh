#!/usr/bin/env bash
# Opens the package in the real Pulsar on a virtual screen, works through it and takes pictures.
set -euo pipefail
cd "$(dirname "$0")/.."
export DISPLAY=:98 ATOM_HOME=/tmp/pulsar-home AUTOMATIO_API_URL=http://127.0.0.1:8765
mkdir -p pictures "$ATOM_HOME/packages" /tmp/desk
ln -sfn "$PWD" "$ATOM_HOME/packages/automatio"
cat > "$ATOM_HOME/config.cson" <<'C'
"*":
  automatio:
    apiKey: "test-key"
  core:
    telemetryConsent: "no"
    disabledPackages: ["github"]
  welcome:
    showOnStartup: false
C
printf '# Desk notes\n\nThe office needs three standing desks for people of different heights.\n' > /tmp/desk/desk-notes.md
Xvfb :98 -screen 0 1300x820x24 & sleep 2
openbox & sleep 1
node spec/stand-in.js > pictures/requests.log & sleep 1
pulsar --no-sandbox --foreground /tmp/desk/desk-notes.md > pictures/pulsar.log 2>&1 &
trap 'kill $(jobs -p) || true' EXIT
shot() { import -window root "pictures/$1.png"; }
sleep 20
xdotool search --name 'Pulsar' windowactivate --sync windowsize 1300 800 windowmove 0 0 || true
sleep 2; shot 1-open
xdotool key ctrl+shift+p; sleep 2; xdotool type --delay 40 'Automatio Run Task'; sleep 2; shot 2-commands
xdotool key Return; sleep 2; xdotool type --delay 20 'Compare the prices and heights of three standing desks'; sleep 1; shot 3-question
xdotool key Return; sleep 4; shot 4-working
sleep 16; shot 5-done
grep -q 'three standing desks' pictures/requests.log
