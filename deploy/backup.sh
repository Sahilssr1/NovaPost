#!/bin/sh
# Nightly Kalavix backup: database + uploads, keeps 14 days.
set -eu
umask 077
dest=/opt/kalavix/backups
day=$(date -u +%Y%m%d)
mkdir -p "$dest"
sqlite3 /opt/kalavix/data/db/kalavix.db ".backup '$dest/kalavix-$day.db'"
sqlite3 "$dest/kalavix-$day.db" "PRAGMA integrity_check;" | grep -qx ok
tar -czf "$dest/uploads-$day.tgz" -C /opt/kalavix/data uploads
find "$dest" -type f -mtime +14 -delete
echo "Backup OK: $dest/kalavix-$day.db"
