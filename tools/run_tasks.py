#!/usr/bin/env python3
"""Run open Purveyor.site compute tasks on a local model server.

Works with any server that speaks the OpenAI Chat Completions API:
  Ollama     http://localhost:11434/v1   (default)
  LM Studio  http://localhost:1234/v1
  exo        http://localhost:52415/v1

Standard library only (Python 3.9 or newer). Nothing is uploaded anywhere:
the script talks only to the endpoint you give it, which is your own machine
unless you choose otherwise.

Examples:
  python3 tools/run_tasks.py --list
  python3 tools/run_tasks.py --contributor my-handle --model qwen2.5:7b
  python3 tools/run_tasks.py --contributor my-handle --model local-model \
      --endpoint http://localhost:1234/v1 --task translate-bmsc-es-001
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

RUNNER_VERSION = "0.1.0"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPEN = os.path.join(ROOT, "tasks", "open")
SUBS = os.path.join(ROOT, "submissions")
DEFAULT_ENDPOINT = "http://localhost:11434/v1"


def load_tasks():
    tasks = []
    if not os.path.isdir(OPEN):
        return tasks
    for name in sorted(os.listdir(OPEN)):
        if name.endswith(".json"):
            with open(os.path.join(OPEN, name), encoding="utf-8") as f:
                tasks.append(json.load(f))
    return tasks


def already_submitted(task_id):
    if not os.path.isdir(SUBS):
        return []
    found = []
    for who in sorted(os.listdir(SUBS)):
        p = os.path.join(SUBS, who, task_id + ".json")
        if os.path.isfile(p):
            found.append(who)
    return found


def http_json(url, payload=None, timeout=900):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def list_models(endpoint):
    try:
        d = http_json(endpoint.rstrip("/") + "/models", timeout=20)
        return [m.get("id") for m in d.get("data", [])]
    except Exception as e:  # noqa: BLE001
        return f"could not list models: {e}"


def strip_fences(text):
    t = text.strip()
    m = re.match(r"^```[a-zA-Z]*\s*(.*?)\s*```$", t, flags=re.S)
    return m.group(1).strip() if m else t


def check_output(task, output):
    """Lightweight automatic checks. They flag problems; a human still reviews."""
    notes = []
    ok = True
    fmt = task.get("output_format")
    checks = task.get("checks", {})
    if not output.strip():
        return False, ["empty output"]
    if fmt == "json":
        try:
            obj = json.loads(strip_fences(output))
            if not isinstance(obj, dict):
                ok = False
                notes.append("JSON output is not an object")
            else:
                missing = [k for k in checks.get("json_keys", []) if k not in obj]
                if missing:
                    ok = False
                    notes.append("missing keys: " + ", ".join(missing))
        except json.JSONDecodeError as e:
            ok = False
            notes.append(f"invalid JSON: {e}")
    if fmt == "markdown":
        src = ""
        sf = task.get("source_file")
        if sf and os.path.exists(os.path.join(ROOT, sf)):
            with open(os.path.join(ROOT, sf), encoding="utf-8") as f:
                src = f.read()
        ratio = len(output) / max(len(src), 1)
        if src and ratio < checks.get("min_chars_ratio", 0.5):
            notes.append("translation looks much shorter than the source")
        if src and ratio > checks.get("max_chars_ratio", 2.0):
            notes.append("translation looks much longer than the source")
        for needle in checks.get("must_keep", []):
            if needle not in output:
                notes.append(f"expected text not kept: {needle}")
    return ok, notes


def run_one(task, args):
    payload = {
        "model": args.model,
        "messages": [
            {"role": "system", "content": task.get("system", "")},
            {"role": "user", "content": task["prompt"]},
        ],
        "temperature": args.temperature,
        "stream": False,
    }
    t0 = time.time()
    resp = http_json(args.endpoint.rstrip("/") + "/chat/completions", payload, timeout=args.timeout)
    secs = round(time.time() - t0, 1)
    choice = (resp.get("choices") or [{}])[0]
    output = ((choice.get("message") or {}).get("content") or "").strip()
    if task.get("output_format") == "json":
        output = strip_fences(output)
    usage = resp.get("usage") or {}
    ok, notes = check_output(task, output)
    return {
        "task_id": task["task_id"],
        "task_type": task.get("type"),
        "task_sha256": hashlib.sha256(json.dumps(task, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest(),
        "contributor": args.contributor,
        "node": args.node,
        "model": resp.get("model") or args.model,
        "runtime": args.runtime,
        "runner_version": RUNNER_VERSION,
        "completed_at": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "seconds": secs,
        "prompt_tokens": usage.get("prompt_tokens"),
        "completion_tokens": usage.get("completion_tokens"),
        "auto_check_passed": ok,
        "auto_check_notes": notes,
        "status": "draft, awaiting human review",
        "output": output,
    }


def main():
    ap = argparse.ArgumentParser(description="Run open compute tasks on a local model server.")
    ap.add_argument("--list", action="store_true", help="list open tasks and exit")
    ap.add_argument("--models", action="store_true", help="list models served by the endpoint and exit")
    ap.add_argument("--contributor", help="your public handle for the ledger (a pseudonym is fine)")
    ap.add_argument("--node", default="", help="optional node label, e.g. 'mac-mini-m4-cluster-3'")
    ap.add_argument("--model", help="model name as your server knows it")
    ap.add_argument("--endpoint", default=DEFAULT_ENDPOINT, help=f"OpenAI-compatible base URL (default {DEFAULT_ENDPOINT})")
    ap.add_argument("--runtime", default="", help="ollama, lmstudio, exo or other (optional label)")
    ap.add_argument("--task", action="append", help="run only this task id (repeatable)")
    ap.add_argument("--limit", type=int, default=0, help="run at most this many tasks")
    ap.add_argument("--temperature", type=float, default=0.2)
    ap.add_argument("--timeout", type=int, default=900, help="seconds per task")
    ap.add_argument("--redo", action="store_true", help="also run tasks you already submitted")
    args = ap.parse_args()

    tasks = load_tasks()
    if args.list:
        for t in tasks:
            subs = already_submitted(t["task_id"])
            mark = f"  (submitted by: {', '.join(subs)})" if subs else ""
            print(f"{t['task_id']:36} {t.get('type',''):10} {t.get('title','')}{mark}")
        print(f"{len(tasks)} open tasks")
        return 0
    if args.models:
        print(list_models(args.endpoint))
        return 0
    if not args.contributor or not args.model:
        ap.error("--contributor and --model are required to run tasks")
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,40}", args.contributor):
        ap.error("--contributor may use letters, digits, dot, dash and underscore only (max 40)")

    todo = [t for t in tasks if not args.task or t["task_id"] in args.task]
    if not args.redo:
        todo = [t for t in todo if args.contributor not in already_submitted(t["task_id"])]
    if args.limit:
        todo = todo[: args.limit]
    if not todo:
        print("nothing to run")
        return 0

    outdir = os.path.join(SUBS, args.contributor)
    os.makedirs(outdir, exist_ok=True)
    failures = 0
    for t in todo:
        print(f"running {t['task_id']} on {args.model} ...", flush=True)
        try:
            result = run_one(t, args)
        except urllib.error.URLError as e:
            print(f"  could not reach {args.endpoint}: {e}")
            print("  is your local model server running? try --models")
            return 2
        except Exception as e:  # noqa: BLE001
            print(f"  failed: {e}")
            failures += 1
            continue
        path = os.path.join(outdir, t["task_id"] + ".json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
            f.write("\n")
        flag = "ok" if result["auto_check_passed"] else "check: " + "; ".join(result["auto_check_notes"])
        print(f"  saved {os.path.relpath(path, ROOT)}  ({result['seconds']} s, {flag})")
    print("done. review your files, then open a pull request that adds them under submissions/")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
