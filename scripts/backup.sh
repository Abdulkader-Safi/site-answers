#!/bin/sh
# Runs in the "backup" service of docker-compose.yml. Without a word after it: a backup every night at 02:00 UTC.
#   backup.sh now              makes one now
#   backup.sh restore <file>   puts one back. Stop the app first.
# It never deletes anything, neither a backup nor a database.
set -u
# The files hold visitors' details.
umask 077
cd /backups || exit 1

make() {
  name=$(date -u +%Y-%m-%d-%H%M%S).dump
  # Under its own name only when it is whole and can be read. The next one writes over an unfinished one.
  if pg_dump -Fc -f unfinished.part && pg_restore -l unfinished.part >/dev/null && mv unfinished.part "$name"; then
    echo "Saved $name, $(du -h "$name" | cut -f1)"
  else
    echo 'THE BACKUP FAILED' >&2
    return 1
  fi
}

restore() {
  set -e
  stamp=$(date -u +%Y%m%d%H%M%S)
  fresh="${PGDATABASE}_new_$stamp"
  before="${PGDATABASE}_before_$stamp"
  pg_restore -l "$1" >/dev/null
  # Beside the database that is there, which stays untouched when something goes wrong.
  createdb "$fresh"
  pg_restore --exit-on-error --single-transaction -d "$fresh" "$1"
  psql -qd postgres -v ON_ERROR_STOP=1 --single-transaction \
    -c "ALTER DATABASE \"$PGDATABASE\" RENAME TO \"$before\"" \
    -c "ALTER DATABASE \"$fresh\" RENAME TO \"$PGDATABASE\""
  echo "Restored $1. The database from before is kept as $before."
}

case "${1:-}" in
  now) make ;;
  restore) restore "${2:?Which file?}" ;;
  *)
    trap 'exit 0' TERM INT
    pause() {
      sleep "$1" &
      wait $!
    }
    # A restart does not make another one, unless the last is too old. After a failure it tries again in 10 minutes.
    [ -n "$(find . -name '*.dump' -mmin -1560)" ] || until make; do pause 600; done
    while :; do
      pause $(((86400 + 7200 - $(date -u +%s) % 86400) % 86400 + 1))
      until make; do pause 600; done
    done
    ;;
esac
