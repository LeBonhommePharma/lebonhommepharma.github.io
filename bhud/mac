#!/bin/bash
# BonhommeHUD for World of Warcraft: Forever. Installs it, or updates it when it is there already.
#
#   curl -fsSL https://thebonhomme.com/bhud/mac | bash
#
# It writes in one place, the game's own folder: the add-on goes into Interface/AddOns, and the copy it replaces
# is moved to BonhommeHUD-backups, never deleted. Saved settings (the WTF folder) and other add-ons are not touched.
#
# Options go after "bash -s --":
#   --undo         put back what was there before the last run
#   --game FOLDER  where World of Warcraft is, when it is not found by itself
set -u
export LC_ALL=C

FROM="${BHUD_FROM:-https://thebonhomme.com/bhud}"
NAME="BonhommeHUD"
# The same rule as every installer in installers/: a program inside an .app whose name starts with these is the game.
GAME_RE='\.app/Contents/MacOS/(World of Warcraft|Wow)'

PICK='Run the same line with this at the end:  -s -- --game "THE FOLDER"'

GAME=""; WORK=""; ADDON=""; KEEP=""; STAGE=""; MOVED=""

say()  { printf '%s\n' "$*"; }
stop() { say ""; say "STOP: $*"; exit 1; }

tidy() { # every way out passes here: an update cut off halfway gets the old copy back
  if [ -n "$MOVED" ] && [ ! -e "$ADDON" ] && [ -d "$MOVED" ]; then
    if mv "$MOVED" "$ADDON"; then say "The copy you had is back in place."
    else say "The copy you had is safe in $MOVED. Move that folder to $ADDON by hand."; fi
  fi
  [ -z "$STAGE" ] || rm -rf "$STAGE"
  [ -z "$WORK" ] || rm -rf "$WORK"
  [ -z "$KEEP" ] || rmdir "$KEEP" 2>/dev/null                    # these two go only when they hold nothing
  [ -z "$GAME" ] || rmdir "$GAME/$NAME-backups" 2>/dev/null
}

is_game() { [ -d "$1" ] && { [ -d "$1/Interface" ] || [ -d "$1/WTF" ] || ls -d "$1"/*.app >/dev/null 2>&1; }; }

find_game() { # $1 the folder given by hand, or nothing
  local d f
  if [ -n "$1" ]; then
    d="${1%/}"
    case "$d/" in */_forever_/*) d="${d%%/_forever_*}" ;; esac      # _forever_ itself, or a folder inside it, will do
    GAME="$d/_forever_"
    is_game "$GAME" || stop "there is no World of Warcraft: Forever in $1. It is the folder that holds _forever_."
    return
  fi
  for d in /Applications "$HOME/Applications" "$HOME/Games"; do
    GAME="$d/World of Warcraft/_forever_"
    if is_game "$GAME"; then return; fi
  done
  # other disks only when it is in none of the usual places: a Mac may ask before a program looks at one
  GAME=""
  for d in /Volumes/* /Volumes/*/Applications /Volumes/*/Games; do
    f="$d/World of Warcraft/_forever_"
    is_game "$f" || continue
    [ -z "$GAME" ] || stop "Forever is on two disks: $GAME and $f. $PICK"
    GAME="$f"
  done
  [ -n "$GAME" ] || stop "World of Warcraft: Forever was not found. In Battle.net, the gear beside Play shows its folder. $PICK"
}

game_closed() {
  local list
  list="$(ps -axww -o pid= -o command= 2>/dev/null)" || list=""
  # a list that does not hold this very script says nothing about the game either
  printf '%s\n' "$list" | awk -v me="$$" '$1 == me { ok = 1 } END { exit !ok }' ||
    stop "this window can't see which programs are running, so it can't tell whether the game is closed. Use the Terminal app."
  ! printf '%s\n' "$list" | grep -qiE "$GAME_RE" || stop "World of Warcraft is open. Quit it, then run the same line again."
}

version_in() { sed -n 's/^## Version: *\([0-9.]*\).*/\1/p' "$1/$NAME.toc" 2>/dev/null | head -n 1; }

newer() { # is version $1 newer than $2
  awk -v a="$1" -v b="$2" 'BEGIN { n = split(a, x, "."); m = split(b, y, "."); if (m > n) n = m
    for (i = 1; i <= n; i++) if (x[i] + 0 != y[i] + 0) exit !(x[i] + 0 > y[i] + 0); exit 1 }'
}

fetch() { curl -fsSL --connect-timeout 20 --retry 2 -o "$2" "$1" </dev/null; }

keep_folder() { # a new folder for what this run replaces, named so that the newest sorts last
  local t n=0
  t="$(date '+%Y%m%d-%H%M%S')"
  while :; do
    KEEP="$GAME/$NAME-backups/$t-$n"
    [ -e "$KEEP" ] || break
    n=$((n + 1))
  done
  mkdir -p "$KEEP" || stop "can't write in $GAME. Nothing was changed."
}

undo() { # a folder that holds neither a copy nor the note was left by a run cut short before it changed anything
  local last newest="" now was
  for last in "$GAME/$NAME-backups"/[0-9]*; do
    if [ -d "$last/$NAME" ] || [ -e "$last/was-not-installed" ]; then newest="$last"; fi
  done
  last="$newest"
  [ -d "$last" ] || stop "there is nothing to undo: no earlier run left a copy in $GAME/$NAME-backups."
  now="$(version_in "$ADDON")"; was="$(version_in "$last/$NAME")"
  keep_folder
  if [ -d "$ADDON" ]; then
    MOVED="$KEEP/$NAME"
    mv "$ADDON" "$MOVED" || stop "could not move the add-on. Nothing was changed."
  fi
  if [ -d "$last/$NAME" ]; then
    mv "$last/$NAME" "$ADDON" || stop "could not put the earlier copy back."
    [ -n "$MOVED" ] || : > "$KEEP/was-not-installed"
    MOVED=""; rmdir "$last" 2>/dev/null
    say ""; say "DONE: $NAME ${was:-?} is back, in place of ${now:-none}. Open the game."
  else
    MOVED=""; rm -f "$last/was-not-installed"; rmdir "$last" 2>/dev/null
    say ""; say "DONE: $NAME ${now:-} is out, as before the first install. Open the game."
  fi
}

main() {
  local given="${BHUD_GAME:-}" back=0 new file sum have
  while [ $# -gt 0 ]; do
    case "$1" in
      --undo) back=1 ;;
      --game) [ $# -gt 1 ] || stop "--game needs a folder after it."; given="$2"; shift ;;
      *) stop "unknown option $1. There are two: --undo, and --game \"THE FOLDER\"." ;;
    esac
    shift
  done
  trap tidy EXIT
  trap 'exit 130' INT TERM HUP

  find_game "$given"
  ADDON="$GAME/Interface/AddOns/$NAME"
  say "World of Warcraft: Forever is in $GAME"
  game_closed
  [ ! -L "$ADDON" ] || stop "$ADDON is a link to another folder, so it is left alone."
  if [ "$back" = 1 ]; then undo; return; fi

  WORK="$(mktemp -d "${TMPDIR:-/tmp}/bhud.XXXXXX")" || stop "no room for the download."
  fetch "$FROM/latest.txt" "$WORK/latest.txt" || stop "could not reach $FROM. Nothing was changed."
  new="$(sed -n 's/^version=\([0-9][0-9.]*\)$/\1/p' "$WORK/latest.txt")"
  sum="$(sed -n 's/^sha256=\([0-9a-f]*\)$/\1/p' "$WORK/latest.txt")"
  [ -n "$new" ] && [ "${#sum}" = 64 ] || stop "what $FROM answered is not a $NAME release. Nothing was changed."
  file="$NAME-$new.zip"

  have="$(version_in "$ADDON")"
  if [ -n "$have" ] && newer "$have" "$new"; then
    say ""; say "DONE: you have $NAME $have, newer than the $new on offer. Nothing was changed."; return
  fi

  fetch "$FROM/$file" "$WORK/$file" || stop "$file did not come through. Nothing was changed."
  [ "$(shasum -a 256 < "$WORK/$file" | cut -d' ' -f1)" = "$sum" ] || stop "$file arrived damaged. Nothing was changed. Run the line again."
  mkdir "$WORK/new" && unzip -q "$WORK/$file" -d "$WORK/new" </dev/null || stop "$file could not be opened. Nothing was changed."
  [ "$(ls -A "$WORK/new")" = "$NAME" ] && [ "$(version_in "$WORK/new/$NAME")" = "$new" ] || stop "$file does not hold $NAME $new. Nothing was changed."

  if [ -d "$ADDON" ] && diff -r -x .DS_Store "$WORK/new/$NAME" "$ADDON" >/dev/null 2>&1; then
    say ""; say "DONE: $NAME $new is already in place, the newest there is."; return
  fi

  # the new copy is made beside the old one and compared, so that the change itself is only a change of names
  mkdir -p "$GAME/Interface/AddOns" "$GAME/$NAME-backups" 2>/dev/null || stop "can't write in $GAME. Nothing was changed."
  STAGE="$GAME/$NAME-backups/.new-$$"
  cp -R "$WORK/new/$NAME" "$STAGE" 2>/dev/null && diff -r "$WORK/new/$NAME" "$STAGE" >/dev/null 2>&1 ||
    stop "could not write the new copy (is the disk full?). Nothing was changed."
  game_closed
  keep_folder
  if [ -d "$ADDON" ]; then
    MOVED="$KEEP/$NAME"
    mv "$ADDON" "$MOVED" || stop "could not move the old copy. Nothing was changed."
  fi
  mv "$STAGE" "$ADDON" || stop "could not put the new copy in place."
  [ -n "$MOVED" ] || : > "$KEEP/was-not-installed"
  MOVED=""

  say ""
  if [ -z "$have" ]; then
    say "DONE: $NAME $new is installed. Open the game."
    say "At its first login it changes some game settings (nameplates, targeting, combat text)."
    say "In the game, /bhud help lists what it does, and /bhud revert typed twice puts those settings back."
  elif [ "$have" = "$new" ]; then
    say "DONE: $NAME $new was not whole and is again. Open the game."
  else
    say "DONE: $NAME went from $have to $new. Open the game."
  fi
  say "To go back: the same line, with this at the end:  -s -- --undo"
}

# the last line, and in braces: a download cut off on the way, wherever, runs nothing
{ main "$@"; exit $?; }
