#!/bin/bash
# agent-skills session start hook
# Injects the using-agent-skills meta-skill into every new session.
#
# Claude Code adds a SessionStart hook's plain-text stdout to the session's
# context (https://code.claude.com/docs/en/hooks). Keep the output plain text:
# stdout that is a single JSON object is read as structured hook output, and
# fields outside the hook schema never reach the model.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
META_SKILL="$(dirname "$SCRIPT_DIR")/skills/using-agent-skills/SKILL.md"

if [ -f "$META_SKILL" ]; then
  printf 'agent-skills loaded. Use the skill discovery flowchart to find the right skill for your task.\n\n'
  cat "$META_SKILL"
else
  echo "agent-skills: the using-agent-skills meta-skill was not found. Skills may still be available individually."
fi
