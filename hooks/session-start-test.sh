#!/bin/bash
# session-start-test.sh - Tests for the SessionStart hook output
#
# Claude Code adds plain-text SessionStart stdout to the model's context, but
# treats stdout that is a single JSON object as structured output and drops
# fields outside its schema. So the hook must print the meta-skill as plain
# text, never as a JSON object, and stay within the 10,000-character cap.

set -euo pipefail

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

bash hooks/session-start.sh > "$tmp_dir/payload.txt"

# A copy of the hook with no skills/ directory next to it exercises the
# missing-meta-skill branch.
mkdir -p "$tmp_dir/plugin/hooks"
cp hooks/session-start.sh "$tmp_dir/plugin/hooks/"
bash "$tmp_dir/plugin/hooks/session-start.sh" > "$tmp_dir/missing.txt"

PAYLOAD_PATH="$tmp_dir/payload.txt" MISSING_PATH="$tmp_dir/missing.txt" META_SKILL=skills/using-agent-skills/SKILL.md node <<'NODE'
const fs = require('fs');

const payload = fs.readFileSync(process.env.PAYLOAD_PATH, 'utf8');
const metaSkill = fs.readFileSync(process.env.META_SKILL, 'utf8');
const missing = fs.readFileSync(process.env.MISSING_PATH, 'utf8');

function isJsonObject(text) {
  try {
    const value = JSON.parse(text);
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  } catch {
    return false;
  }
}

if (!payload.startsWith('agent-skills loaded.')) {
  throw new Error('payload is missing the startup preface');
}
if (!payload.includes('# Using Agent Skills')) {
  throw new Error('payload is missing using-agent-skills content');
}
if (!payload.trimEnd().endsWith(metaSkill.trimEnd())) {
  throw new Error('payload does not end with the complete meta-skill');
}
// Claude Code caps hook stdout added to context at 10,000 characters; beyond
// that the model gets only a file path and a 2,000-character preview.
if (payload.length > 10000) {
  throw new Error(`payload is ${payload.length} characters; Claude Code shows only a 2,000-character preview of hook output over 10,000`);
}
if (isJsonObject(payload)) {
  throw new Error('payload is a JSON object; Claude Code would parse it as structured output instead of adding it to context');
}
if (!missing.includes('meta-skill was not found') || isJsonObject(missing)) {
  throw new Error('missing-meta-skill branch should print a plain-text notice');
}

console.log('session-start payload OK');
NODE
