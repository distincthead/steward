#!/usr/bin/env bash
flag="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/.steward-active"
[ -f "$flag" ] || exit 0

mode=$(head -n1 "$flag" | tr -d '[:space:]')
[ -n "$mode" ] || exit 0
[ "$mode" = "off" ] && exit 0

color=108
[ "$mode" = "build" ] && color=173

if [ "$mode" = "normal" ]; then
    printf '\033[38;5;%sm[STEWARD]\033[0m' "$color"
else
    printf '\033[38;5;%sm[STEWARD:%s]\033[0m' "$color" "$(printf '%s' "$mode" | tr '[:lower:]' '[:upper:]')"
fi
