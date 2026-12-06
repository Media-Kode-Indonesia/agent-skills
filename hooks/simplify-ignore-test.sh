#!/bin/bash
# simplify-ignore-test.sh — Tests for the simplify-ignore hook
#
# Checks that the hook parses, exercises filter_file by extracting function
# definitions from the hook, then runs the real hook through Read → Edit/Write
# → Stop round trips.
# Run from the repo root: bash hooks/simplify-ignore-test.sh

set -euo pipefail

PASS=0 FAIL=0
TMPDIR=$(mktemp -d)
trap 'rm -rf "$TMPDIR"' EXIT

export CACHE="$TMPDIR/cache"
mkdir -p "$CACHE"

# Extract function definitions we need
hash_cmd() {
  if command -v shasum >/dev/null 2>&1; then shasum
  elif command -v sha1sum >/dev/null 2>&1; then sha1sum
  else printf '%s\n' "error: missing shasum or sha1sum" >&2; exit 1; fi
}
file_id() { printf '%s' "$1" | hash_cmd | cut -c1-16; }
block_hash() { printf '%s' "$1" | hash_cmd | cut -c1-8; }
escape_glob() {
  local s="$1"
  s="${s//\\/\\\\}"
  s="${s//\*/\\*}"
  s="${s//\?/\\?}"
  s="${s//\[/\\[}"
  printf '%s' "$s"
}

# Bash parses a script as it runs it, so a syntax error in a branch no test
# reaches (Read, Edit, Stop) would otherwise pass unnoticed.
if bash -n hooks/simplify-ignore.sh; then
  printf 'Syntax check: PASS (bash -n hooks/simplify-ignore.sh)\n\n'
else
  printf 'Syntax check: FAIL (bash -n hooks/simplify-ignore.sh)\n' >&2
  exit 1
fi

# Extract filter_file from the hook script (line 59 "filter_file()" to line 142 closing brace)
eval "$(sed -n '/^filter_file()/,/^}/p' hooks/simplify-ignore.sh)"

assert_eq() {
  local label="$1" expected="$2" actual="$3"
  if [ "$expected" = "$actual" ]; then
    PASS=$((PASS + 1))
    printf '  PASS: %s\n' "$label"
  else
    FAIL=$((FAIL + 1))
    printf '  FAIL: %s\n' "$label" >&2
    printf '    expected: %s\n' "$(printf '%s' "$expected" | cat -v)" >&2
    printf '    actual:   %s\n' "$(printf '%s' "$actual" | cat -v)" >&2
  fi
}

# ── Test 1: Single-line block produces exactly one placeholder ────────────
printf 'Test 1: Single-line block (start+end on same line)\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/single-line.js"
DEST="$TMPDIR/single-line-filtered.js"
cat > "$SRC" <<'EOF'
const a = 1;
/* simplify-ignore-start */ const secret = 42; /* simplify-ignore-end */
const b = 2;
EOF

FID="test_single"
filter_file "$SRC" "$DEST" "$FID"

placeholder_count=$(grep -c 'BLOCK_' "$DEST")
assert_eq "exactly one placeholder line" "1" "$placeholder_count"
assert_eq "line before block preserved" "1" "$(grep -c 'const a = 1' "$DEST")"
assert_eq "line after block preserved" "1" "$(grep -c 'const b = 2' "$DEST")"

block_files=$(ls "$CACHE/${FID}".block.* 2>/dev/null | wc -l | tr -d ' ')
assert_eq "one block file in cache" "1" "$block_files"

block_content=$(cat "$CACHE/${FID}".block.*)
assert_eq "block content matches" \
  "/* simplify-ignore-start */ const secret = 42; /* simplify-ignore-end */" \
  "$block_content"

# ── Test 2: Multi-line block ─────────────────────────────────────────────
printf '\nTest 2: Multi-line block\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/multi-line.js"
DEST="$TMPDIR/multi-line-filtered.js"
cat > "$SRC" <<'EOF'
const a = 1;
// simplify-ignore-start
const secret1 = 42;
const secret2 = 99;
// simplify-ignore-end
const b = 2;
EOF

FID="test_multi"
filter_file "$SRC" "$DEST" "$FID"

placeholder_count=$(grep -c 'BLOCK_' "$DEST")
assert_eq "exactly one placeholder for multi-line block" "1" "$placeholder_count"

output_lines=$(wc -l < "$DEST" | tr -d ' ')
assert_eq "output has 3 lines (before + placeholder + after)" "3" "$output_lines"

# ── Test 3: Multiple blocks in one file ──────────────────────────────────
printf '\nTest 3: Multiple blocks in one file\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/multi-block.js"
DEST="$TMPDIR/multi-block-filtered.js"
cat > "$SRC" <<'EOF'
line1
// simplify-ignore-start
blockA
// simplify-ignore-end
line2
// simplify-ignore-start
blockB
// simplify-ignore-end
line3
EOF

FID="test_multiblock"
filter_file "$SRC" "$DEST" "$FID"

placeholder_count=$(grep -c 'BLOCK_' "$DEST")
assert_eq "two placeholders for two blocks" "2" "$placeholder_count"

block_files=$(ls "$CACHE/${FID}".block.* 2>/dev/null | wc -l | tr -d ' ')
assert_eq "two block files in cache" "2" "$block_files"

# ── Test 4: Reason string preserved ──────────────────────────────────────
printf '\nTest 4: Reason string in placeholder\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/reason.js"
DEST="$TMPDIR/reason-filtered.js"
cat > "$SRC" <<'EOF'
// simplify-ignore-start: perf-critical
hot_loop();
// simplify-ignore-end
EOF

FID="test_reason"
filter_file "$SRC" "$DEST" "$FID"

assert_eq "placeholder includes reason" "1" "$(grep -c 'perf-critical' "$DEST")"

reason_files=$(ls "$CACHE/${FID}".reason.* 2>/dev/null | wc -l | tr -d ' ')
assert_eq "reason file saved" "1" "$reason_files"
assert_eq "reason content" "perf-critical" "$(cat "$CACHE/${FID}".reason.*)"

# ── Test 5: Trailing newline preservation ────────────────────────────────
printf '\nTest 5: Trailing newline preservation\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/no-trailing-nl.js"
DEST="$TMPDIR/no-trailing-nl-filtered.js"
printf 'line1\n// simplify-ignore-start\nsecret\n// simplify-ignore-end' > "$SRC"

FID="test_trail"
filter_file "$SRC" "$DEST" "$FID"

# Source has no trailing newline; dest should also have no trailing newline
src_has_nl=$(tail -c 1 "$SRC" | wc -l | tr -d ' ')
dest_has_nl=$(tail -c 1 "$DEST" | wc -l | tr -d ' ')
assert_eq "dest preserves no-trailing-newline from source" "$src_has_nl" "$dest_has_nl"

# ── Test 6: No blocks → return 1 ────────────────────────────────────────
printf '\nTest 6: No blocks returns 1\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/no-blocks.js"
DEST="$TMPDIR/no-blocks-filtered.js"
cat > "$SRC" <<'EOF'
const a = 1;
const b = 2;
EOF

FID="test_noblocks"
rc=0
filter_file "$SRC" "$DEST" "$FID" || rc=$?
assert_eq "returns 1 when no blocks found" "1" "$rc"

# ── Test 7: Unclosed block emits warning and flushes ─────────────────────
printf '\nTest 7: Unclosed block\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/unclosed.js"
DEST="$TMPDIR/unclosed-filtered.js"
cat > "$SRC" <<'EOF'
line1
// simplify-ignore-start
orphan code
EOF

FID="test_unclosed"
stderr_out=$(filter_file "$SRC" "$DEST" "$FID" 2>&1) || true
assert_eq "warning emitted for unclosed block" "1" "$(printf '%s' "$stderr_out" | grep -c 'unclosed')"
assert_eq "orphan code flushed to output" "1" "$(grep -c 'orphan code' "$DEST")"

# ── Test 8: Single-line block with reason ────────────────────────────────
printf '\nTest 8: Single-line block with reason\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/single-reason.js"
DEST="$TMPDIR/single-reason-filtered.js"
cat > "$SRC" <<'EOF'
before
/* simplify-ignore-start: hot-path */ x = compute(); /* simplify-ignore-end */
after
EOF

FID="test_single_reason"
filter_file "$SRC" "$DEST" "$FID"

placeholder_count=$(grep -c 'BLOCK_' "$DEST")
assert_eq "exactly one placeholder for single-line+reason" "1" "$placeholder_count"
assert_eq "reason in placeholder" "1" "$(grep -c 'hot-path' "$DEST")"

# ── Test 9: HTML comment syntax ──────────────────────────────────────────
printf '\nTest 9: HTML comment syntax\n'
rm -f "$CACHE"/*

SRC="$TMPDIR/html.html"
DEST="$TMPDIR/html-filtered.html"
cat > "$SRC" <<'EOF'
<div>
<!-- simplify-ignore-start -->
<secret-component />
<!-- simplify-ignore-end -->
</div>
EOF

FID="test_html"
filter_file "$SRC" "$DEST" "$FID"

placeholder_count=$(grep -c 'BLOCK_' "$DEST")
assert_eq "HTML block replaced" "1" "$placeholder_count"
assert_eq "HTML suffix preserved" "1" "$(grep -c '\-\->' "$DEST")"

# ── Test 10: JSON parsing error warning ──────────────────────────────────
printf '\nTest 10: Malformed JSON input produces warning\n'

# Bad JSON leaves tool_name empty, which takes the Stop branch. Point the hook
# at an empty project so it can't restore files from a real cache in this repo.
warning_out=$(echo 'NOT_JSON{{{' | CLAUDE_PROJECT_DIR="$TMPDIR" bash hooks/simplify-ignore.sh 2>&1) || true
assert_eq "warning on bad JSON" "1" "$(printf '%s' "$warning_out" | grep -c 'Warning.*failed to parse')"

# ── Round trip through the real hook ─────────────────────────────────────
# Tests 1-9 call filter_file directly. Tests 11-17 run the hook the way
# Claude Code does: JSON on stdin, cache under $CLAUDE_PROJECT_DIR.
PROJECT="$TMPDIR/project"
mkdir -p "$PROJECT"
HOOK_CACHE="$PROJECT/.claude/.simplify-ignore-cache"
HOOK_ERR="$TMPDIR/hook.err"

# run_hook <Read|Edit|Write|Stop> [file] — feeds the hook its JSON input and
# asserts a zero exit. The hook's stderr is kept in $HOOK_ERR.
run_hook() {
  local event="$1" file="${2:-}" input rc=0
  if [ "$event" = "Stop" ]; then
    input='{"hook_event_name":"Stop"}'
  else
    input=$(jq -cn --arg t "$event" --arg f "$file" '{tool_name: $t, tool_input: {file_path: $f}}')
  fi
  printf '%s' "$input" | CLAUDE_PROJECT_DIR="$PROJECT" bash hooks/simplify-ignore.sh 2> "$HOOK_ERR" || rc=$?
  assert_eq "$event hook exits 0" "0" "$rc"
}

# assert_same_file <label> <expected> <actual> — byte for byte; diff on failure
assert_same_file() {
  if cmp -s "$2" "$3"; then
    PASS=$((PASS + 1))
    printf '  PASS: %s\n' "$1"
  else
    FAIL=$((FAIL + 1))
    printf '  FAIL: %s\n' "$1" >&2
    diff -u "$2" "$3" 2>&1 | sed 's/^/    /' >&2 || true
  fi
}

# count_existing <path...> — how many of the (glob-expanded) paths exist
count_existing() {
  local n=0 p
  for p in "$@"; do
    if [ -e "$p" ]; then n=$((n + 1)); fi
  done
  printf '%s' "$n"
}

# model_edit <file> <perl substitution> — stands in for the model's Edit tool
model_edit() { perl -pi -e "$2" "$1"; }

# ── Test 11: Read hides the block ────────────────────────────────────────
printf '\nTest 11: Read hides the block on disk and backs up the original\n'

F="$PROJECT/app.js"
cat > "$F" <<'EOF'
const a = 1;
// simplify-ignore-start: perf-critical
const secret = unrolled();
// simplify-ignore-end
const b = 2;
EOF
cp "$F" "$TMPDIR/app.orig"

run_hook Read "$F"
assert_eq "block hidden on disk" "0" "$(grep -c 'secret' "$F")"
assert_eq "placeholder with reason on disk" "1" "$(grep -c '^// BLOCK_[0-9a-f]*: perf-critical$' "$F")"
assert_eq "one backup in cache" "1" "$(count_existing "$HOOK_CACHE"/*.bak)"
assert_same_file "backup matches the original" "$TMPDIR/app.orig" "$(printf '%s\n' "$HOOK_CACHE"/*.bak | head -1)"

# ── Test 12: Edit keeps the block hidden ─────────────────────────────────
printf '\nTest 12: Edit keeps the block hidden and records the change\n'

model_edit "$F" 's/const b = 2;/const b = 3;/'
run_hook Edit "$F"
assert_eq "block still hidden on disk" "0" "$(grep -c 'secret' "$F")"
assert_eq "model change on disk" "1" "$(grep -c 'const b = 3;' "$F")"
assert_eq "backup has the block" "1" "$(grep -c 'const secret = unrolled();' "$HOOK_CACHE"/*.bak)"
assert_eq "backup has the model change" "1" "$(grep -c 'const b = 3;' "$HOOK_CACHE"/*.bak)"

# ── Test 13: Stop restores ───────────────────────────────────────────────
printf '\nTest 13: Stop restores the block with the change applied\n'

run_hook Stop
sed 's/const b = 2;/const b = 3;/' "$TMPDIR/app.orig" > "$TMPDIR/app.expected"
assert_same_file "file is the original plus the model change" "$TMPDIR/app.expected" "$F"
assert_eq "cache emptied" "0" "$(count_existing "$HOOK_CACHE"/*)"

# ── Test 14: Write ───────────────────────────────────────────────────────
printf '\nTest 14: Write rewrites the file around the placeholder\n'

F="$PROJECT/page.html"
cat > "$F" <<'EOF'
<main>
<!-- simplify-ignore-start -->
<legacy-widget data-id="7"></legacy-widget>
<!-- simplify-ignore-end -->
</main>
EOF

run_hook Read "$F"
placeholder=$(grep 'BLOCK_' "$F" || true)
printf '<main class="app">\n%s\n<footer></footer>\n</main>\n' "$placeholder" > "$F"
run_hook Write "$F"
assert_eq "block still hidden after Write" "0" "$(grep -c 'legacy-widget' "$F")"

run_hook Stop
cat > "$TMPDIR/page.expected" <<'EOF'
<main class="app">
<!-- simplify-ignore-start -->
<legacy-widget data-id="7"></legacy-widget>
<!-- simplify-ignore-end -->
<footer></footer>
</main>
EOF
assert_same_file "rewrite kept, block restored" "$TMPDIR/page.expected" "$F"

# ── Test 15: Missing trailing newline survives the round trip ────────────
printf '\nTest 15: Round trip keeps a missing trailing newline\n'

F="$PROJECT/no-eol.py"
printf 'x = 1\n# simplify-ignore-start\nsecret = 2\n# simplify-ignore-end\ny = 3' > "$F"

run_hook Read "$F"
model_edit "$F" 's/^x = 1/x = 10/'
run_hook Edit "$F"
run_hook Stop
printf 'x = 10\n# simplify-ignore-start\nsecret = 2\n# simplify-ignore-end\ny = 3' > "$TMPDIR/no-eol.expected"
assert_same_file "content restored, still no trailing newline" "$TMPDIR/no-eol.expected" "$F"

# ── Test 16: Deleted file is recovered ───────────────────────────────────
printf '\nTest 16: Stop recovers the original when the file was deleted\n'

F="$PROJECT/gone.js"
cat > "$F" <<'EOF'
// simplify-ignore-start
keep_me();
// simplify-ignore-end
EOF
cp "$F" "$TMPDIR/gone.orig"

run_hook Read "$F"
rm -f "$F"
run_hook Stop
assert_same_file "original saved as .recovered" "$TMPDIR/gone.orig" "$F.recovered"
assert_eq "warning names the recovered file" "1" "$(grep -c "Recovered original to $F.recovered" "$HOOK_ERR")"

# ── Test 17: &, backslashes and glob characters in a block ───────────────
# Bash 5.2 turns on patsub_replacement by default: in ${line//pat/$repl}, an
# & in $repl becomes the matched text and backslashes are consumed. Without
# the hook's shopt -u, this block came back mangled after Edit.
printf '\nTest 17: Block with &, backslashes and glob characters survives Edit\n'

F="$PROJECT/special.c"
cat > "$F" <<'EOF'
int a = 1;
/* simplify-ignore-start: bitmask & regex */
if (x && y) { m = v & 0xff; }
path = "C:\\new\\tmp"; re = "[a-z]*\\d?";
/* simplify-ignore-end */
int b = 2;
EOF
cp "$F" "$TMPDIR/special.orig"

run_hook Read "$F"
model_edit "$F" 's/int b = 2;/int b = 3;/'
run_hook Edit "$F"
assert_eq "no fuzzy-match fallback" "0" "$(grep -c 'fuzzy match' "$HOOK_ERR")"
run_hook Stop
sed 's/int b = 2;/int b = 3;/' "$TMPDIR/special.orig" > "$TMPDIR/special.expected"
assert_same_file "block restored byte for byte" "$TMPDIR/special.expected" "$F"

# ── Summary ──────────────────────────────────────────────────────────────
printf '\n══════════════════════════════════════════\n'
printf 'Results: %d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
