# Nightly order export

- Cron runs `npm start` every day at 02:00 UTC on the batch host.
- Finance imports `out/orders.csv` at 08:00 UTC.
- Metrics: Prometheus scrapes services; short-lived jobs push to the Pushgateway
  at `http://pushgateway:9091`. Alertmanager pages the data on-call rotation.
- Logs: stdout is shipped to the log aggregator as-is.

Last week the export produced no file for three nights in a row. Nobody noticed
until finance asked on the fourth morning.
