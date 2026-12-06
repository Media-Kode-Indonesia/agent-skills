#!/bin/bash
# simplify-ignore-scan-test.sh — Tests for hooks/simplify-ignore-scan.py
#
# Builds throwaway git repos holding the damage that hooks/simplify-ignore.sh
# really produced on Bash 5.2 before `shopt -u patsub_replacement` (the
# damaged text below is copied from such a run) and checks what the scanner
# reports.
# Run from the repo root: bash hooks/simplify-ignore-scan-test.sh

set -euo pipefail

PASS=0 FAIL=0
TMPDIR=$(mktemp -d)
trap 'rm -rf "$TMPDIR"' EXIT
SCAN="$PWD/hooks/simplify-ignore-scan.py"

assert_eq() {
  local label="$1" expected="$2" actual="$3"
  if [ "$expected" = "$actual" ]; then
    PASS=$((PASS + 1))
    printf '  PASS: %s\n' "$label"
  else
    FAIL=$((FAIL + 1))
    printf '  FAIL: %s\n    expected: %s\n    actual:   %s\n' "$label" "$expected" "$actual" >&2
  fi
}

# assert_output <label> <has|lacks> <fixed string> — checks the last scan's output
assert_output() {
  local label="$1" mode="$2" needle="$3" found=0 want="contain"
  if printf '%s' "$OUT" | grep -qF -- "$needle"; then found=1; fi
  [ "$mode" = lacks ] && want="not contain"
  if { [ "$mode" = has ] && [ "$found" = 1 ]; } || { [ "$mode" = lacks ] && [ "$found" = 0 ]; }; then
    PASS=$((PASS + 1))
    printf '  PASS: %s\n' "$label"
  else
    FAIL=$((FAIL + 1))
    printf '  FAIL: %s\n    output should %s: %s\n' "$label" "$want" "$needle" >&2
    printf '%s\n' "$OUT" | sed 's/^/    | /' >&2
  fi
}

# run_scan <args...> — sets OUT (stdout+stderr) and RC
run_scan() {
  RC=0
  OUT=$(python3 "$SCAN" "$@" 2>&1) || RC=$?
}

# new_repo <dir> — empty git repo; gitc runs git there with a fixed identity
new_repo() {
  REPO="$1"
  mkdir -p "$REPO"
  git -C "$REPO" init -q
}
gitc() {
  git -C "$REPO" -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false "$@"
}
commit_all() {
  gitc add -A
  gitc commit -qm "$1"
  gitc rev-parse --short=10 HEAD
}

# Snapshot of every file outside .git, to prove the scanner only reads
snapshot() {
  (cd "$1" && find . -type f -not -path './.git/*' -exec cksum {} + | sort; git status --porcelain 2>/dev/null)
}

# ── Test 1: Clean repository ──────────────────────────────────────────────
printf 'Test 1: Clean repository\n'

new_repo "$TMPDIR/clean"
cat > "$REPO/app.js" <<'EOF'
const a = 1;
// simplify-ignore-start: guard
if (x && y) { path = "C:\\new\\tmp"; }
// simplify-ignore-end
const b = 2;
EOF
# The hook's own files mention the markers on purpose and must be skipped
mkdir -p "$REPO/hooks"
printf '# simplify-ignore-start\n# BLOCK_deadbeef\n# simplify-ignore-start\n' > "$REPO/hooks/simplify-ignore.sh"
commit_all "baseline" >/dev/null

run_scan "$REPO"
assert_eq "exit 0" "0" "$RC"
assert_output "reports clean" has "clean: no damaged simplify-ignore blocks found"
assert_output "skips the hook's own files" lacks "simplify-ignore.sh"

# ── Test 2: A person editing a block is INFO, not damage ─────────────────
printf '\nTest 2: Block edited by a person\n'

perl -pi -e 's/^if \(x && y\) \{/if (x && y) { log();/' "$REPO/app.js"
edit=$(commit_all "edit protected block")

run_scan "$REPO"
assert_eq "exit 0" "0" "$RC"
assert_output "edit reported as INFO" has "info app.js:2 @ $edit — protected block edited"
assert_output "no CORRUPT" lacks "CORRUPT"
assert_output "no SUSPECT" lacks "SUSPECT"

# ── Test 3: Damaged repository ────────────────────────────────────────────
printf '\nTest 3: Damage from the Bash 5.2 bug\n'

new_repo "$TMPDIR/damaged"
cat > "$REPO/amp.js" <<'EOF'
const a = 1;
// simplify-ignore-start: guard
if (x && y) { run(); }
// simplify-ignore-end
const b = 2;
EOF
# Two blocks with the same opening line: only the second loses backslashes
cat > "$REPO/backslash.py" <<'EOF'
x = 1
# simplify-ignore-start
keep = 1
# simplify-ignore-end
# simplify-ignore-start
path = "C:\\new\\tmp"
# simplify-ignore-end
y = 2
EOF
cat > "$REPO/uncommitted.js" <<'EOF'
a();
// simplify-ignore-start
mask = v & 0xff;
// simplify-ignore-end
b();
EOF
cat > "$REPO/crashed.js" <<'EOF'
a();
// simplify-ignore-start
hidden();
// simplify-ignore-end
b();
EOF
mkdir -p "$REPO/.claude"
printf '{"hooks":{"PreToolUse":[{"matcher":"Read","hooks":[{"type":"command","command":"bash hooks/simplify-ignore.sh"}]}]}}\n' > "$REPO/.claude/settings.json"
commit_all "baseline" >/dev/null

# A session on Bash 5.2 edited lines outside the blocks; Stop wrote this back
cat > "$REPO/amp.js" <<'EOF'
const a = 1;
// simplify-ignore-start: guard
if (x // simplify-ignore-start: guard
if (x // // simplify-ignore-start: guard
if (x BLOCK_b1509a00BLOCK_b1509a00 y) { run(); }
// simplify-ignore-end// // simplify-ignore-start: guard
if (x BLOCK_b1509a00BLOCK_b1509a00 y) { run(); }
// simplify-ignore-end y) { run(); }
// simplify-ignore-end: guard// simplify-ignore-start: guard
if (x // // simplify-ignore-start: guard
if (x BLOCK_b1509a00BLOCK_b1509a00 y) { run(); }
// simplify-ignore-end// // simplify-ignore-start: guard
if (x BLOCK_b1509a00BLOCK_b1509a00 y) { run(); }
// simplify-ignore-end y) { run(); }
// simplify-ignore-end: guard y) { run(); }
// simplify-ignore-end
const b = 3;
EOF
cat > "$REPO/backslash.py" <<'EOF'
x = 1
# simplify-ignore-start
keep = 1
# simplify-ignore-end
# simplify-ignore-start
path = "C:\new\tmp"
# simplify-ignore-end
y = 3
EOF
damage=$(commit_all "simplify session")

# A later session, not committed yet
cat > "$REPO/uncommitted.js" <<'EOF'
a();
// simplify-ignore-start
mask = v // simplify-ignore-start
mask = v // // simplify-ignore-start
mask = v BLOCK_f196d8ea 0xff;
// simplify-ignore-end 0xff;
// simplify-ignore-end 0xff;
// simplify-ignore-end
b(1);
EOF
# A session that crashed before Stop: placeholder on disk, backup in the cache
printf 'a();\n// BLOCK_310152d8\nb();\n' > "$REPO/crashed.js"
mkdir -p "$REPO/.claude/.simplify-ignore-cache"
cp "$REPO/uncommitted.js" "$REPO/.claude/.simplify-ignore-cache/1241af27e58383c3.bak"

before=$(snapshot "$REPO")
run_scan "$REPO"
after=$(snapshot "$REPO")

assert_eq "exit 1" "1" "$RC"
assert_output "& damage in a commit" has "CORRUPT amp.js"
assert_output "names the commit and how to get the block back" has "amp.js:2 @ $damage — block gained BLOCK_ placeholder text — previous version: git show $damage^:amp.js"
assert_output "nested marker reported" has "amp.js:3 — simplify-ignore-start inside a block"
assert_output "silent backslash loss found in history" has "suspect backslash.py:5 @ $damage — block lost 2 backslash(es), nothing else changed"
assert_output "uncommitted damage" has "uncommitted.js:2 (uncommitted) — block gained BLOCK_ placeholder text — committed version: git show HEAD:uncommitted.js"
assert_output "placeholder left by a crash" has "crashed.js:2 — placeholder left in file: // BLOCK_310152d8"
assert_output "leftover backups reported" has "warn .claude/.simplify-ignore-cache — backups still present"
assert_output "cache contents not scanned as project files" lacks "1241af27e58383c3.bak:"
assert_output "hook configuration reported" has "info .claude/settings.json — simplify-ignore hook is configured here"
assert_eq "scanner changed nothing" "$before" "$after"

# ── Test 4: Worst files first, detail capped ─────────────────────────────
printf '\nTest 4: Output order and --detail\n'

run_scan --detail 1 "$REPO"
assert_eq "first file listed is CORRUPT" "CORRUPT" "$(printf '%s\n' "$OUT" | sed -n 2p | awk '{print $1}')"
assert_output "extra lines folded" has "more (use --detail"

# ── Test 5: Plain folder, no git ─────────────────────────────────────────
printf '\nTest 5: Folder without git history\n'

mkdir -p "$TMPDIR/plain"
cp "$REPO/amp.js" "$REPO/backslash.py" "$TMPDIR/plain/"
run_scan "$TMPDIR/plain"
assert_eq "exit 1" "1" "$RC"
assert_output "& damage still found" has "CORRUPT amp.js"
# Documented limit: lost backslashes leave no trace without history
assert_output "backslash loss needs history" lacks "backslash.py"

# ── Summary ──────────────────────────────────────────────────────────────
printf '\n══════════════════════════════════════════\n'
printf 'Results: %d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
