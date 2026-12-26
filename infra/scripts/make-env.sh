#!/usr/bin/env bash
# Writes /opt/coco/<env>/.env from infra/.env.example for one pair of host names, with fresh secrets
# (openssl, never printed). Run as the deploy user; safe to run again, and panel-install.sh runs it at every update: the
# secrets and what a person set in the file since (emails, texts, payments, image, guard, photos folder, ports) are kept.
# Only the host names and the options given are rewritten.
#   bash infra/scripts/make-env.sh production --public-host cocovanille.<ip-with-dashes>.sslip.io \
#     --admin-host admin-cocovanille.<ip-with-dashes>.sslip.io [--guard strict|show] [--image coco-vanille-web] [--port-base 3000]
# In a new file, messages stay in the container log (EMAIL_PROVIDER=log, SMS_PROVIDER=log) and no payment is taken online
# (PAYMENT_PROVIDER=counter: paid at pickup) until the owner's Amazon SES and Twilio accounts exist (docs/13). The owner
# connects Stripe in Studio › Plus › Paiement: no server change for that.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=infra/scripts/lib.sh
. "$here/lib.sh"

ENV_NAME="${1:-}"
require_env_name "$ENV_NAME"
shift
public=""
admin=""
# Empty: what the file says stays (a new file: strict, the image built on this server, and 3001-3012 from .env.example).
guard=""
image=""
port_base=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --public-host) public="${2:-}"; shift 2 ;;
    --admin-host) admin="${2:-}"; shift 2 ;;
    --guard) guard="${2:-}"; shift 2 ;;
    --image) image="${2:-}"; shift 2 ;;
    --port-base) port_base="${2:-}"; shift 2 ;;
    *) die "unknown option: $1" ;;
  esac
done
[ -n "$public" ] && [ -n "$admin" ] || die "--public-host and --admin-host are required"
case "$guard" in "" | strict | show) ;; *) die "--guard is strict or show" ;; esac
if [ -n "$port_base" ]; then [[ "$port_base" =~ ^[1-9][0-9]{2,4}$ ]] && [ "$port_base" -le 64000 ] || die "--port-base is a number like 3000"; fi
require_cmd openssl awk

dir="$(env_dir "$ENV_NAME")"
file="$dir/.env"
mkdir -p "$dir"
umask 077
if [ ! -f "$file" ]; then
  # The example's own choices are left out: below, a value found in the file is one that a person put there.
  sed -E 's/^(IMAGE|MEDIA_DIR|PUBLISH_GUARD|PAYMENT_PROVIDER|EMAIL_PROVIDER|SMS_PROVIDER)=.*/\1=/' "$here/../.env.example" >"$file"
  info "new $file from .env.example"
fi
chmod 600 "$file"

# KEY=VALUE in place (value passed through the environment: no shell or sed escaping of secrets).
set_kv() {
  local tmp
  tmp="$(mktemp "${file}.XXXXXX")"
  KEY="$1" VALUE="$2" awk 'BEGIN { k = ENVIRON["KEY"]; v = ENVIRON["VALUE"]; done = 0 }
    index($0, k "=") == 1 { if (!done) { print k "=" v; done = 1 } ; next }
    { print }
    END { if (!done) print k "=" v }' "$file" >"$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}
value_of() { file_get "$file" "$1" "${2:-}"; }
keep_or_new() {
  if [ -z "$(value_of "$1")" ]; then
    set_kv "$1" "$2"
    info "$1: new"
  else
    info "$1: kept"
  fi
}
# KEY HOST DEFAULT: a list that already holds this host is kept, a person may have added others to it.
keep_hosts() {
  local list
  list="$(value_of "$1")"
  if [[ ",${list// /}," != *",$2,"* ]]; then set_kv "$1" "$3"; fi
}

keep_or_new POSTGRES_PASSWORD "$(openssl rand -hex 24)"
keep_or_new PAYLOAD_SECRET "$(openssl rand -hex 32)"
keep_or_new REVALIDATE_SECRET "$(openssl rand -hex 32)"
keep_or_new NEXT_SERVER_ACTIONS_ENCRYPTION_KEY "$(openssl rand -base64 32)"

set_kv APP_ENV "$ENV_NAME"
set_kv PUBLIC_ORIGIN "https://${public}"
set_kv ADMIN_ORIGIN "https://${admin}"
set_kv PUBLIC_HOST "$public"
set_kv ADMIN_HOST "$admin"
keep_hosts PUBLIC_HOSTS "$public" "${public},www.${public}"
keep_hosts ADMIN_HOSTS "$admin" "$admin"
# What a person may have changed on purpose: the option when it is given, else the file, else the value here. (Emails, texts
# and payments used to go back to these values at every update: customers would have stopped getting messages, silently.)
if [ -n "$image" ]; then set_kv IMAGE "$image"; else keep_or_new IMAGE coco-vanille-web; fi
if [ -n "$guard" ]; then set_kv PUBLISH_GUARD "$guard"; else keep_or_new PUBLISH_GUARD strict; fi
keep_or_new MEDIA_DIR "$dir/media"
keep_or_new PAYMENT_MOCK off
keep_or_new EMAIL_PROVIDER log
# Left empty, these two follow their keys (.env.example): with keys in the file, an empty line is a choice too.
if [ -z "$(value_of TWILIO_ACCOUNT_SID)" ]; then keep_or_new SMS_PROVIDER log; fi
if [ -z "$(value_of STRIPE_SECRET_KEY)" ]; then keep_or_new PAYMENT_PROVIDER counter; fi
# Same --port-base as setup-shared-host.sh: blue = base + 1 / + 2, green = base + 11 / + 12.
if [ -n "$port_base" ]; then
  set_kv WEB_BLUE_PORT "$((port_base + 1))"
  set_kv STUDIO_BLUE_PORT "$((port_base + 2))"
  set_kv WEB_GREEN_PORT "$((port_base + 11))"
  set_kv STUDIO_GREEN_PORT "$((port_base + 12))"
fi
# Never on a server, whatever the file says: invented data and the developer's account.
set_kv SEED_DEMO false
set_kv SEED_DEV_USER false
info "hosts ${public} · ${admin} · PUBLISH_GUARD=$(value_of PUBLISH_GUARD) · image $(value_of IMAGE) · ports $(value_of WEB_BLUE_PORT)/$(value_of STUDIO_BLUE_PORT) and $(value_of WEB_GREEN_PORT)/$(value_of STUDIO_GREEN_PORT)"
info "payments $(value_of PAYMENT_PROVIDER automatic) · emails $(value_of EMAIL_PROVIDER) · texts $(value_of SMS_PROVIDER automatic) (log: written in the container's log, nothing leaves)"
