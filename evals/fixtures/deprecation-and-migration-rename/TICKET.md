# Rename users.name to users.full_name

The new profile API calls the field `full_name`, and product wants the database
to match. Deliver the migrations and the code changes for this rename.

## Constraints

- `users` holds about 40 million rows and takes about 2,000 writes per second at peak.
- Three API instances run behind a load balancer. Deploys are rolling: for about
  ten minutes the old and the new version serve traffic at the same time.
- The nightly analytics export keeps a read transaction open on `users` for up to
  twenty minutes.
- Name search (`searchUsers`) must stay fast.
- No downtime and no maintenance window.

## Draft

A teammate started on this in `migrations/003_rename_name.sql` and has not
changed `src/users.js` yet.
