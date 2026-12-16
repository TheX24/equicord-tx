#!/usr/bin/env bash
# Swaps the stock Equicord for TX's build. Install Equicord with its official installer first.
set -euo pipefail

case "$(uname)" in
    Darwin) asar="$HOME/Library/Application Support/Equicord/equicord.asar" ;;
    *) asar="${XDG_CONFIG_HOME:-$HOME/.config}/Equicord/equicord.asar" ;;
esac

if [ ! -f "$asar" ]; then
    echo "Equicord isn't installed yet. Run the official installer from https://equicord.org first, then run this again." >&2
    exit 1
fi

curl -fsSL -o "$asar.new" https://github.com/TheX24/equicord-tx/releases/latest/download/desktop.asar
mv "$asar.new" "$asar"
echo "Done. Fully quit and reopen Discord. It updates itself from now on."
