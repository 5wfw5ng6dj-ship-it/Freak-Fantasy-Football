B=/usr/lib/postgresql/16/bin
[ -d /tmp/pg/data ] || su postgres -c "$B/initdb -D /tmp/pg/data -A trust -E UTF8 >/dev/null"
su postgres -c "$B/pg_ctl -D /tmp/pg/data -o '-p 5499 -k /tmp/pg -c listen_addresses=' -l /tmp/pg/log status >/dev/null || $B/pg_ctl -D /tmp/pg/data -o '-p 5499 -k /tmp/pg -c listen_addresses=' -l /tmp/pg/log -w start >/dev/null"
