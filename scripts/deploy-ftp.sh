#!/usr/bin/env bash
# Lädt den Release-Ordner per FTPS (explizites TLS, Zertifikat wird geprüft) in den Webroot
# und prüft danach, dass nichts fehlt oder in der Größe abweicht. Braucht lftp.
#
# lftp wertet "426" als endgültigen Fehler und wiederholt nicht selbst. Deshalb wird der Abgleich
# wiederholt, bis ein Durchgang fehlerfrei endet. Vorher bekommen alle lokalen Dateien die aktuelle
# Zeit: So ist jede alte Fassung auf dem Server älter und wird auch bei gleicher Größe ersetzt.
#
# Pflicht:  FTP_HOST, FTP_USER, FTP_PASSWORD
# Optional: DEPLOY_DIR        Quellordner (Default: release)
#           FTP_PARALLEL      gleichzeitige Uploads im ersten Durchgang (Default: 2)
#           FTP_PASSES        höchstens so viele Durchgänge (Default: 8)
#           FTP_PASS_PAUSE    Pause zwischen zwei Durchgängen in Sekunden (Default: 5)
#           FTP_ALLOW_DELETE  nur der Wert "true" löscht auf dem Server, was lokal fehlt
#
# Standard ist ohne Löschen: Der FTP-Benutzer hat kein Löschrecht. Deshalb werden vorhandene
# Dateien überschrieben (--overwrite) statt entfernt und neu angelegt.
# Kein "set -x": Zugangsdaten dürfen nie im Log landen.
set -euo pipefail

DEPLOY_DIR="${DEPLOY_DIR:-release}"
FTP_PARALLEL="${FTP_PARALLEL:-2}"
FTP_PASSES="${FTP_PASSES:-8}"
FTP_PASS_PAUSE="${FTP_PASS_PAUSE:-5}"

fail() {
  echo "FEHLER: $*" >&2
  exit 1
}

for name in FTP_HOST FTP_USER FTP_PASSWORD; do
  [ -n "${!name:-}" ] || fail "Umgebungsvariable $name ist leer oder fehlt."
done
# Host und Benutzer stehen im lftp-Befehlstext, deshalb nur unkritische Zeichen (Werte nie ausgeben).
[[ "$FTP_HOST" =~ ^[A-Za-z0-9.-]+(:[0-9]+)?$ ]] || fail "FTP_HOST enthält unerlaubte Zeichen (nur Hostname, optional mit Port)."
[[ "$FTP_USER" =~ ^[A-Za-z0-9._@-]+$ ]] || fail "FTP_USER enthält unerlaubte Zeichen."
[[ "$FTP_PARALLEL" =~ ^[1-9]$ ]] || fail "FTP_PARALLEL muss eine Zahl von 1 bis 9 sein."
[[ "$FTP_PASSES" =~ ^[1-9][0-9]?$ ]] || fail "FTP_PASSES muss eine Zahl von 1 bis 99 sein."
[[ "$FTP_PASS_PAUSE" =~ ^[0-9]+$ ]] || fail "FTP_PASS_PAUSE muss eine Zahl sein."
[[ "$DEPLOY_DIR" =~ ^[A-Za-z0-9._/-]+$ ]] || fail "DEPLOY_DIR enthält unerlaubte Zeichen."
[ -f "$DEPLOY_DIR/.htaccess" ] || fail "$DEPLOY_DIR/.htaccess fehlt. Vorher 'npm run release' ausführen."
command -v lftp >/dev/null 2>&1 || fail "lftp ist nicht installiert."

delete_flag=""
if [ "${FTP_ALLOW_DELETE:-}" = "true" ]; then
  delete_flag="--delete"
fi

# Das Passwort liest lftp aus der Umgebung (--env-password), es steht nie in Argumenten.
# shellcheck disable=SC2153 # FTP_PASSWORD kommt aus der Umgebung und ist oben geprüft
export LFTP_PASSWORD="$FTP_PASSWORD"

# ftp:list-options -a: sonst verschweigen manche Server die .htaccess.
SETTINGS="set ftp:ssl-allow true;
set ftp:ssl-force true;
set ftp:ssl-protect-data true;
set ftp:ssl-protect-list true;
set ssl:verify-certificate true;
set ftp:passive-mode true;
set ftp:list-options -a;
set net:max-retries 5;
set net:reconnect-interval-base 5;
set net:reconnect-interval-max 30;
set net:timeout 30;
set cmd:fail-exit true;"

# Führt einen mirror-Lauf mit den übergebenen Optionen aus; Ziel ist die Wurzel des FTP-Benutzers.
run_mirror() {
  lftp -c "$SETTINGS
open --env-password -u \"$FTP_USER\" \"ftp://$FTP_HOST\";
mirror -R --no-perms --overwrite $* \"$DEPLOY_DIR\" ."
}

count=$(find "$DEPLOY_DIR" -type f | wc -l)
echo "Lokale Dateien in $DEPLOY_DIR (inkl. .htaccess): $((count))"
find "$DEPLOY_DIR" -type f -exec touch {} +

# Jeder Durchgang überträgt nur, was fehlt, in der Größe abweicht oder lokal neuer ist.
# Nach dem ersten Durchgang einzeln, das vermeidet weitere 426-Abbrüche.
complete=false
parallel="$FTP_PARALLEL"
for pass in $(seq 1 "$FTP_PASSES"); do
  echo "Durchgang $pass von höchstens $FTP_PASSES"
  # shellcheck disable=SC2086 # delete_flag ist leer oder genau eine Option
  if run_mirror --parallel="$parallel" --verbose=1 $delete_flag; then
    complete=true
    break
  fi
  parallel=1
  sleep "$FTP_PASS_PAUSE"
done
[ "$complete" = true ] || echo "Kein Durchgang endete fehlerfrei." >&2

echo "Verifikation (Dry-Run)"
if ! plan=$(run_mirror --ignore-time --upload-older --dry-run); then
  fail "Verifikation nicht möglich: Der Server-Stand konnte nicht gelesen werden."
fi
# lftp schreibt Uploads im Dry-Run als "get -O <Ziel> file:<Quelle>".
pending=$(printf '%s\n' "$plan" | grep -E '^(get|put|mkdir) ' || true)
if [ -n "$pending" ]; then
  echo "Noch offen (fehlend oder abweichend):" >&2
  # Nur relative Pfade ausgeben, nie die Server-URL mit Benutzernamen.
  printf '%s\n' "$pending" | sed -E "s#^(get|put) .*file:.*/${DEPLOY_DIR##*/}/##; s#^mkdir .*ftp://[^/]*/#Ordner #" >&2
  fail "Upload unvollständig."
fi
[ "$complete" = true ] || fail "Upload nicht fehlerfrei: Veraltete Dateien gleicher Größe sind nicht auszuschließen."
echo "Upload vollständig und verifiziert."
