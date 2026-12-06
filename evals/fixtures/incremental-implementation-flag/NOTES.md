# Task sharing (in progress)

Started on a branch two weeks ago. The branch keeps drifting from main, so product wants what exists merged today.

Done so far:
- Share form on each task in the list page
- `POST /api/tasks/:id/share` adds the email to `sharedWith`

Not done:
- Only the task owner should be able to share (today anyone who knows a task ID can)
- Look up the user by email instead of storing the raw email
- Send the invite email

Users must not see or reach any of this until it's finished. Ops can set environment variables per environment (staging, production) without a rebuild.
