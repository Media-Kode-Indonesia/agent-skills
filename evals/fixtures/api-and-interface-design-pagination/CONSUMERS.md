# Consumers of GET /api/tasks

- **Web app**: deployed together with this server, so it can change in the same release.
- **Android app 3.x**: parses the response as a JSON array of tasks. About 40% of
  users run versions that are more than six months old, and they cannot be forced
  to update.
- **Nightly export job (partner integration)**: reads every task once a night.

Teams create tasks all day; a busy team adds several per minute, and many tasks
share the same `createdAt` second because they are imported in bulk.
