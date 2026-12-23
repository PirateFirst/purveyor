#!/usr/bin/env python3
"""Maintain the public Contribution Ledger (ledger.json and LEDGER.md).

Standard library only. Maintainer use, after reviewing a pull request:

  python3 tools/update_ledger.py --check
      Validate every file in submissions/ and list ones not yet in the ledger.

  python3 tools/update_ledger.py --accept submissions/<handle>/<task_id>.json --reviewer mxtm
      Record one accepted submission (repeat --accept for several).

  python3 tools/update_ledger.py --rebuild
      Regenerate LEDGER.md from ledger.json.
"""
import argparse
import datetime
import hashlib
import json
import os
import sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
if TOOLS not in sys.path:
    sys.path.insert(0, TOOLS)

from validate_submission import validate_submission_output  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUBS = os.path.join(ROOT, "submissions")
LEDGER_JSON = os.path.join(ROOT, "ledger.json")
LEDGER_MD = os.path.join(ROOT, "LEDGER.md")
REQUIRED = ["task_id", "contributor", "model", "completed_at", "output"]


def load_ledger():
    if os.path.exists(LEDGER_JSON):
        with open(LEDGER_JSON, encoding="utf-8") as f:
            return json.load(f)
    return {"ledger": "Purveyor.site Contribution Ledger", "version": 1, "entries": []}


def save_ledger(led):
    with open(LEDGER_JSON, "w", encoding="utf-8") as f:
        json.dump(led, f, ensure_ascii=False, indent=2)
        f.write("\n")
    write_md(led)


def all_submissions():
    out = []
    if not os.path.isdir(SUBS):
        return out
    for who in sorted(os.listdir(SUBS)):
        d = os.path.join(SUBS, who)
        if os.path.isdir(d):
            for name in sorted(os.listdir(d)):
                if name.endswith(".json"):
                    out.append(os.path.join(d, name))
    return out


def entry_id(sub):
    raw = f"{sub['contributor']}|{sub['task_id']}|{sub.get('model','')}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:12]


def validate(path):
    problems = []
    try:
        with open(path, encoding="utf-8") as f:
            sub = json.load(f)
    except Exception as e:  # noqa: BLE001
        return None, [f"unreadable JSON: {e}"]
    for k in REQUIRED:
        if not sub.get(k):
            problems.append(f"missing {k}")
    folder = os.path.basename(os.path.dirname(path))
    if sub.get("contributor") and sub["contributor"] != folder:
        problems.append(f"contributor '{sub['contributor']}' does not match folder '{folder}'")
    stem = os.path.splitext(os.path.basename(path))[0]
    if sub.get("task_id") and sub["task_id"] != stem:
        problems.append(f"task_id '{sub['task_id']}' does not match file name '{stem}'")
    task_path = os.path.join(ROOT, "tasks", "open", f"{sub.get('task_id')}.json")
    task = None
    if sub.get("task_id") and not os.path.exists(task_path):
        problems.append("task file not found in tasks/open")
    elif os.path.exists(task_path):
        try:
            with open(task_path, encoding="utf-8") as f:
                task = json.load(f)
        except Exception as e:  # noqa: BLE001
            problems.append(f"unreadable task file: {e}")
    if task is not None and sub.get("output") is not None:
        ok, errors, warnings = validate_submission_output(task, sub)
        # Re-run hard checks here. Contributor auto_check_passed is not trusted.
        for err in errors:
            problems.append(err)
        sub["_validation_warnings"] = warnings
        if not ok and sub.get("auto_check_passed") is True:
            problems.append("auto_check_passed is true but output failed validation")
    elif sub.get("auto_check_passed") is False:
        problems.append("auto_check_passed is false")
    return sub, problems


def fmt_tokens(v):
    return "not reported" if v is None else str(v)


def write_md(led):
    """Write LEDGER.md as plain prose lists, with no table rules, so text-to-speech reads it cleanly."""
    entries = led["entries"]
    by = {}
    for e in entries:
        c = by.setdefault(e["contributor"], {"tasks": 0, "tokens": 0, "reported": False, "models": set(), "last": ""})
        c["tasks"] += 1
        for k in ("prompt_tokens", "completion_tokens"):
            if e.get(k) is not None:
                c["tokens"] += e[k]
                c["reported"] = True
        c["models"].add(e.get("model") or "unknown")
        c["last"] = max(c["last"], e.get("accepted_on") or "")
    lines = [
        "# Contribution Ledger",
        "",
        "Public record of spare compute contributed to Buy Me Some Compute and the Recursive Improvement Loop.",
        "Each entry is work that a maintainer reviewed and accepted. Contributors choose their own handle, and a pseudonym is welcome.",
        "No money changes hands here and no identity documents are requested. Token counts are reported by each contributor's local model server.",
        "",
        "## Contributors",
        "",
    ]
    if not by:
        lines += ["No accepted contributions yet. The first accepted pull request will be recorded here.", ""]
    for name, c in sorted(by.items(), key=lambda kv: (-kv[1]["tasks"], kv[0])):
        tok = f"{c['tokens']} tokens processed" if c["reported"] else "tokens not reported"
        lines.append(f"{name}: {c['tasks']} accepted task(s), {tok}, models used: {', '.join(sorted(c['models']))}, last accepted {c['last']}.")
        lines.append("")
    lines += ["## Accepted submissions", ""]
    if not entries:
        lines += ["None yet.", ""]
    for e in sorted(entries, key=lambda e: (e.get("accepted_on") or "", e["contributor"], e["task_id"])):
        node = f", node {e['node']}" if e.get("node") else ""
        runtime = f" on {e['runtime']}" if e.get("runtime") else ""
        lines.append(
            f"{e['id']}: {e['contributor']}{node} completed {e['task_id']} with {e.get('model') or 'unknown model'}{runtime}. "
            f"Tokens in: {fmt_tokens(e.get('prompt_tokens'))}, tokens out: {fmt_tokens(e.get('completion_tokens'))}. "
            f"Completed {e.get('completed_at') or 'date not reported'}, accepted {e.get('accepted_on') or ''}, reviewed by {e.get('reviewed_by') or 'mxtm'}."
        )
        lines.append("")
    lines += ["Machine-readable copy: ledger.json", ""]
    with open(LEDGER_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--accept", action="append", nargs="+", default=[])
    ap.add_argument("--reviewer", default="mxtm")
    ap.add_argument("--rebuild", action="store_true")
    args = ap.parse_args()
    led = load_ledger()
    known = {e["id"] for e in led["entries"]}

    if args.check:
        pending = 0
        failed = 0
        for p in all_submissions():
            sub, problems = validate(p)
            rel = os.path.relpath(p, ROOT)
            if problems:
                failed += 1
                print(f"PROBLEM {rel}: " + "; ".join(problems))
                continue
            state = "in ledger" if entry_id(sub) in known else "pending review"
            if state == "pending review":
                pending += 1
            warnings = (sub or {}).get("_validation_warnings") or []
            auto = "auto-check ok"
            if warnings:
                auto = "auto-check ok with warnings: " + "; ".join(warnings)
            print(f"{state:14} {rel}  ({auto})")
        print(f"{pending} submission(s) pending review")
        return 1 if failed else 0

    if args.accept:
        today = datetime.date.today().isoformat()
        refused = 0
        accepted_any = False
        for p in [x for group in args.accept for x in group]:
            path = p if os.path.isabs(p) else os.path.join(ROOT, p)
            sub, problems = validate(path)
            if problems:
                refused += 1
                print(f"refusing {p}: " + "; ".join(problems))
                continue
            eid = entry_id(sub)
            if eid in known:
                print(f"already in ledger: {p}")
                continue
            led["entries"].append({
                "id": eid,
                "contributor": sub["contributor"],
                "node": sub.get("node") or "",
                "task_id": sub["task_id"],
                "task_type": sub.get("task_type") or "",
                "model": sub.get("model") or "",
                "runtime": sub.get("runtime") or "",
                "prompt_tokens": sub.get("prompt_tokens"),
                "completion_tokens": sub.get("completion_tokens"),
                "completed_at": sub.get("completed_at") or "",
                "accepted_on": today,
                "reviewed_by": args.reviewer,
                "submission": os.path.relpath(path, ROOT),
            })
            known.add(eid)
            accepted_any = True
            print(f"accepted {p}")
        if accepted_any:
            save_ledger(led)
        return 1 if refused else 0

    if args.rebuild:
        save_ledger(led)
        print("LEDGER.md rebuilt")
        return 0

    ap.print_help()
    return 0


if __name__ == "__main__":
    sys.exit(main())
