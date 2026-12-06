#!/usr/bin/env python3
"""simplify-ignore-scan.py — find files the simplify-ignore hook may have damaged.

Bug: on Bash 5.2+ (patsub_replacement on by default), copies of
hooks/simplify-ignore.sh without `shopt -u patsub_replacement` spliced
protected blocks back with ${line//$placeholder/$block}. Every & in a block
became placeholder text and backslashes were dropped; Stop then wrote that
over the real file. See hooks/SIMPLIFY-IGNORE.md.

Usage:
  python3 hooks/simplify-ignore-scan.py [--max-commits N] [--detail N] PATH [PATH ...]

PATH may be a git repository or a plain directory. Read-only: it never
writes to the scanned paths.

Findings:
  CORRUPT  file holds BLOCK_<hash> placeholders or a simplify-ignore-start
           inside a block (signature of the & bug or of a session that never
           ran Stop)
  SUSPECT  a commit (or uncommitted change) changed a protected block only by
           dropping backslashes or & characters
  WARN     unbalanced markers, leftover hook cache, .recovered files
  INFO     hook configured; protected block edited in history (check it was
           intended)

Exit status: 1 if any CORRUPT or SUSPECT finding, else 0.
"""
import argparse
import os
import re
import subprocess
import sys

START, END = "simplify-ignore-start", "simplify-ignore-end"
PLACEHOLDER = re.compile(r"BLOCK_[0-9a-f]{8}\b")
SKIP_DIRS = {".git", "node_modules", "vendor", ".venv", "venv", "dist", "build", "__pycache__"}


def is_hook_file(path):
    """The hook, its docs and tests mention the markers on purpose."""
    return "simplify-ignore" in os.path.basename(path).lower()


def git(repo, *args):
    r = subprocess.run(["git", "-C", repo, *args], capture_output=True)
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else None


def parse_blocks(text):
    """Mirror the hook's line-based parsing. Returns (blocks, problems)."""
    blocks, problems = [], []
    in_block, buf, start = False, [], 0
    for i, line in enumerate(text.split("\n"), 1):
        if not in_block and START in line:
            if END in line:
                blocks.append((i, line))
                continue
            in_block, buf, start = True, [line], i
            continue
        if in_block:
            if START in line:
                problems.append(("CORRUPT", i, "simplify-ignore-start inside a block (line %d opened it)" % start))
            buf.append(line)
            if END in line:
                blocks.append((start, "\n".join(buf)))
                in_block = False
        elif END in line:
            problems.append(("WARN", i, "simplify-ignore-end without a start"))
    if in_block:
        problems.append(("WARN", start, "simplify-ignore-start never closed"))
    return blocks, problems


def scan_text(text):
    findings = []
    for i, line in enumerate(text.split("\n"), 1):
        if PLACEHOLDER.search(line):
            findings.append(("CORRUPT", i, "placeholder left in file: " + line.strip()[:100]))
    findings.extend(parse_blocks(text)[1])
    return findings


def compare_blocks(old_text, new_text):
    """Classify how protected blocks changed between two versions.

    Unchanged blocks are set aside first. Each remaining new block is then
    paired, in order, with the next remaining old block that has the same
    opening line, so several bare `// simplify-ignore-start` blocks in one
    file are compared one to one. A new block with no partner is new, not
    changed.
    """
    old_left = [b for _, b in parse_blocks(old_text)[0]]
    changed = []
    for line_no, nb in parse_blocks(new_text)[0]:
        if nb in old_left:
            old_left.remove(nb)
        else:
            changed.append((line_no, nb))
    out = []
    for line_no, nb in changed:
        head = nb.split("\n", 1)[0]
        ob = next((b for b in old_left if b.split("\n", 1)[0] == head), None)
        if ob is None:
            continue  # a new block, not a changed one
        old_left.remove(ob)
        if PLACEHOLDER.search(nb) and not PLACEHOLDER.search(ob):
            out.append(("CORRUPT", line_no, "block gained BLOCK_ placeholder text"))
        elif nb.replace("\\", "") == ob.replace("\\", "") and nb.count("\\") < ob.count("\\"):
            out.append(("SUSPECT", line_no, "block lost %d backslash(es), nothing else changed" % (ob.count("\\") - nb.count("\\"))))
        elif nb.replace("&", "") == ob.replace("&", "") and nb.count("&") < ob.count("&"):
            out.append(("SUSPECT", line_no, "block lost & characters, nothing else changed"))
        else:
            out.append(("INFO", line_no, "protected block edited"))
    return out


def list_files(root, repo):
    if repo:
        out = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard") or ""
        return [p for p in out.split("\0") if p]
    files = []
    for d, dirs, names in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        files.extend(os.path.relpath(os.path.join(d, n), root) for n in names)
    return files


def read_text(path):
    try:
        with open(path, "rb") as f:
            data = f.read(8 * 1024 * 1024)
    except OSError:
        return None
    return None if b"\0" in data else data.decode("utf-8", "replace")


def scan(root, max_commits):
    root = os.path.abspath(root)
    repo = git(root, "rev-parse", "--show-toplevel")
    repo = repo.strip() if repo else None
    if repo:
        root = repo
    findings = []  # (severity, where, message)

    def add(sev, where, msg):
        findings.append((sev, where, msg))

    marked = set()
    for rel in list_files(root, repo):
        full = os.path.join(root, rel)
        base = os.path.basename(rel)
        if base.endswith(".recovered"):
            add("WARN", rel, "hook saved a recovered original here (file was moved or deleted mid-session)")
        if rel.startswith(".claude/.simplify-ignore-cache/"):
            continue
        if base.startswith("settings") and base.endswith(".json") and ".claude" in rel:
            t = read_text(full) or ""
            if "simplify-ignore" in t:
                add("INFO", rel, "simplify-ignore hook is configured here")
            continue
        if is_hook_file(rel) or not os.path.isfile(full):
            continue
        text = read_text(full)
        if not text or (START not in text and END not in text and "BLOCK_" not in text):
            continue
        hits = scan_text(text)
        if START in text or hits:
            marked.add(rel)
        for sev, line, msg in hits:
            add(sev, "%s:%d" % (rel, line), msg)

    cache = os.path.join(root, ".claude", ".simplify-ignore-cache")
    if os.path.isdir(cache) and any(n.endswith(".bak") for n in os.listdir(cache)):
        add("WARN", ".claude/.simplify-ignore-cache", "backups still present: a session never ran Stop. Restore with: echo '{}' | bash hooks/simplify-ignore.sh")

    if repo:
        shallow = (git(root, "rev-parse", "--is-shallow-repository") or "").strip() == "true"
        if shallow:
            add("WARN", root, "shallow clone: history check covers only the fetched commits")
        hist = git(root, "log", "--all", "--format=", "--name-only", "-S", START) or ""
        marked |= {p for p in hist.split("\n") if p and not is_hook_file(p)}
        for rel in sorted(marked):
            commits = (git(root, "log", "--format=%H", "-n", str(max_commits), "--", rel) or "").split()
            for c in commits:
                new = git(root, "show", "%s:%s" % (c, rel))
                old = git(root, "show", "%s^:%s" % (c, rel))
                if new is None or old is None:
                    continue
                for sev, line, msg in compare_blocks(old, new):
                    add(sev, "%s:%d @ %s" % (rel, line, c[:10]), msg + " — previous version: git show %s^:%s" % (c[:10], rel))
            head = git(root, "show", "HEAD:%s" % rel)
            wt = read_text(os.path.join(root, rel))
            if head is not None and wt is not None and head != wt:
                for sev, line, msg in compare_blocks(head, wt):
                    add(sev, "%s:%d (uncommitted)" % (rel, line), msg + " — committed version: git show HEAD:%s" % rel)
    return root, sorted(set(findings))


SEVERITY = ("CORRUPT", "SUSPECT", "WARN", "INFO")


def report(root, findings, detail):
    """Group findings by file: worst severity first, then line order."""
    print("== %s" % root)
    if not findings:
        print("   clean: no damaged simplify-ignore blocks found")
        return
    groups = {}
    for sev, where, msg in findings:
        path = where.split(":", 1)[0].split(" ", 1)[0]
        groups.setdefault(path, []).append((sev, where, msg))

    def line_of(where):
        m = re.search(r":(\d+)", where)
        return int(m.group(1)) if m else 0

    order = sorted(groups, key=lambda k: (min(SEVERITY.index(f[0]) for f in groups[k]), k))
    for path in order:
        items = sorted(groups[path], key=lambda f: (SEVERITY.index(f[0]), line_of(f[1])))
        counts = ", ".join("%d %s" % (sum(1 for f in items if f[0] == s), s) for s in SEVERITY if any(f[0] == s for f in items))
        print("   %-7s %s (%s)" % (items[0][0], path, counts))
        for sev, where, msg in items[:detail]:
            print("           %s %s — %s" % (sev.lower(), where, msg))
        if len(items) > detail:
            print("           ... %d more (use --detail %d)" % (len(items) - detail, len(items)))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--max-commits", type=int, default=200, help="history depth per file (default 200)")
    ap.add_argument("--detail", type=int, default=4, help="detail lines per file (default 4)")
    args = ap.parse_args()
    bad = False
    for p in args.paths:
        root, findings = scan(p, args.max_commits)
        report(root, findings, args.detail)
        bad = bad or any(f[0] in ("CORRUPT", "SUSPECT") for f in findings)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
