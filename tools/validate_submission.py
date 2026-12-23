#!/usr/bin/env python3
"""Shared submission checks for the runner and the ledger.

Standard library only. Hard errors fail validation. Warnings never turn a
hard failure into a pass, and they never block a submission that has no errors.
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

INDEX_STRING_FIELDS = ("project", "summary")
INDEX_LIST_FIELDS = (
    "needs",
    "offers_or_perks",
    "constraints",
    "verification",
    "versions_mentioned",
)
EVAL_NONEMPTY_LISTS = ("conflicts_found",)
EVAL_LISTS_ALLOW_EMPTY = ("missed_by_draft", "unsupported_claims")
LIKELIHOODS = ("low", "medium", "high")
SUBSTANTIAL_SOURCE_CHARS = 200
MIN_TRANSLATION_WORDS = 20


def strip_fences(text):
    t = (text or "").strip()
    m = re.match(r"^```[a-zA-Z]*\s*(.*?)\s*```$", t, flags=re.S)
    return m.group(1).strip() if m else t


def load_source(task):
    sf = task.get("source_file")
    if not sf:
        return ""
    path = sf if os.path.isabs(sf) else os.path.join(ROOT, sf)
    if not os.path.exists(path):
        return ""
    with open(path, encoding="utf-8") as f:
        return f.read()


def _is_blank_string(value):
    return isinstance(value, str) and not value.strip()


def _require_nonempty_string(value, field, errors):
    if value is None:
        errors.append(f"{field} is null")
        return
    if not isinstance(value, str):
        errors.append(f"{field} must be a string, got {type(value).__name__}")
        return
    if not value.strip():
        errors.append(f"{field} is empty")


def _require_string_list(value, field, errors, allow_empty):
    if value is None:
        errors.append(f"{field} is null")
        return
    if not isinstance(value, list):
        errors.append(f"{field} must be an array of strings, got {type(value).__name__}")
        return
    if not value and not allow_empty:
        errors.append(f"{field} is empty")
        return
    for i, item in enumerate(value):
        if item is None:
            errors.append(f"{field}[{i}] is null")
        elif not isinstance(item, str):
            errors.append(f"{field}[{i}] must be a string, got {type(item).__name__}")
        elif not item.strip():
            errors.append(f"{field}[{i}] is empty")


def _check_index(obj, errors):
    for field in INDEX_STRING_FIELDS:
        if field not in obj:
            continue
        _require_nonempty_string(obj.get(field), field, errors)
    for field in INDEX_LIST_FIELDS:
        if field not in obj:
            continue
        # The published index prompt allows empty arrays when the source is silent.
        _require_string_list(obj.get(field), field, errors, allow_empty=True)


def _check_evaluate(obj, errors):
    for field in EVAL_NONEMPTY_LISTS:
        if field not in obj:
            continue
        _require_string_list(obj.get(field), field, errors, allow_empty=False)
    for field in EVAL_LISTS_ALLOW_EMPTY:
        if field not in obj:
            continue
        _require_string_list(obj.get(field), field, errors, allow_empty=True)
    if "score_1_to_5" in obj:
        score = obj.get("score_1_to_5")
        if score is None:
            errors.append("score_1_to_5 is null")
        elif isinstance(score, bool) or not isinstance(score, int):
            errors.append(f"score_1_to_5 must be an integer, got {type(score).__name__}")
        elif score < 1 or score > 5:
            errors.append(f"score_1_to_5 must be between 1 and 5, got {score}")
    if "improved_counteroffer" in obj:
        _require_nonempty_string(obj.get("improved_counteroffer"), "improved_counteroffer", errors)


def _check_redteam(obj, errors):
    if "risks" in obj:
        risks = obj.get("risks")
        if risks is None:
            errors.append("risks is null")
        elif not isinstance(risks, list):
            errors.append(f"risks must be an array, got {type(risks).__name__}")
        elif not (3 <= len(risks) <= 8):
            errors.append(f"risks must contain between 3 and 8 items, got {len(risks)}")
        else:
            for i, item in enumerate(risks):
                if item is None:
                    errors.append(f"risks[{i}] is null")
                    continue
                if not isinstance(item, dict):
                    errors.append(f"risks[{i}] must be an object, got {type(item).__name__}")
                    continue
                if not item:
                    errors.append(f"risks[{i}] is empty")
                    continue
                for key in ("risk", "likelihood", "mitigation"):
                    if key not in item:
                        errors.append(f"risks[{i}] missing {key}")
                    elif key == "likelihood":
                        value = item.get(key)
                        if value is None:
                            errors.append(f"risks[{i}].likelihood is null")
                        elif not isinstance(value, str) or value.strip().lower() not in LIKELIHOODS:
                            errors.append(f"risks[{i}].likelihood must be low, medium or high")
                    else:
                        _require_nonempty_string(item.get(key), f"risks[{i}].{key}", errors)
    if "abuse_cases" in obj:
        _require_string_list(obj.get("abuse_cases"), "abuse_cases", errors, allow_empty=False)
    if "top_three_improvements" in obj:
        improvements = obj.get("top_three_improvements")
        _require_string_list(improvements, "top_three_improvements", errors, allow_empty=False)
        if isinstance(improvements, list) and improvements and len(improvements) != 3:
            errors.append(f"top_three_improvements must contain exactly 3 items, got {len(improvements)}")


def _check_generic_json_fields(obj, keys, errors):
    """Fallback for JSON tasks without a known type: reject null and blank values."""
    for key in keys:
        if key not in obj:
            continue
        value = obj.get(key)
        if value is None:
            errors.append(f"{key} is null")
        elif _is_blank_string(value):
            errors.append(f"{key} is empty")
        elif isinstance(value, (list, dict)) and not value:
            errors.append(f"{key} is empty")


def validate_json_output(task, output):
    errors = []
    warnings = []
    checks = task.get("checks") or {}
    keys = list(checks.get("json_keys") or [])
    try:
        obj = json.loads(strip_fences(output))
    except json.JSONDecodeError as e:
        return [f"invalid JSON: {e}"], warnings
    if not isinstance(obj, dict):
        return ["JSON output is not an object"], warnings
    missing = [k for k in keys if k not in obj]
    if missing:
        errors.append("missing keys: " + ", ".join(missing))
    task_type = task.get("type")
    if task_type == "index":
        _check_index(obj, errors)
    elif task_type == "evaluate":
        _check_evaluate(obj, errors)
    elif task_type == "redteam":
        _check_redteam(obj, errors)
    else:
        _check_generic_json_fields(obj, keys, errors)
    return errors, warnings


def validate_translation_output(task, output):
    errors = []
    warnings = []
    text = (output or "").strip()
    if not text:
        return ["empty output"], warnings
    src = load_source(task)
    src_stripped = src.strip()
    checks = task.get("checks") or {}
    if src_stripped and text == src_stripped:
        errors.append("translation is identical to the source text")
    if src_stripped:
        ratio = len(text) / max(len(src_stripped), 1)
        min_ratio = checks.get("min_chars_ratio", 0.5)
        max_ratio = checks.get("max_chars_ratio", 2.0)
        if ratio < min_ratio:
            errors.append(
                f"translation is too short versus the source "
                f"(ratio {ratio:.3f} < minimum {min_ratio})"
            )
        if ratio > max_ratio:
            warnings.append(
                f"translation looks much longer than the source "
                f"(ratio {ratio:.3f} > maximum {max_ratio})"
            )
        if len(src_stripped) >= SUBSTANTIAL_SOURCE_CHARS:
            words = [w for w in re.split(r"\s+", text) if w]
            if len(words) < MIN_TRANSLATION_WORDS:
                errors.append(
                    f"translation is a stub: {len(words)} word(s) for a "
                    f"{len(src_stripped)}-character source"
                )
    for needle in checks.get("must_keep") or []:
        if needle not in text:
            errors.append(f"expected text not kept: {needle}")
    return errors, warnings


def validate_output(task, output):
    """Return (ok, errors, warnings). ok is False whenever errors is non-empty."""
    errors = []
    warnings = []
    text = "" if output is None else str(output)
    if not text.strip():
        return False, ["empty output"], warnings
    fmt = task.get("output_format")
    if fmt == "json":
        errors, warnings = validate_json_output(task, text)
    elif fmt == "markdown" or task.get("type") == "translate":
        errors, warnings = validate_translation_output(task, text)
    ok = not errors
    return ok, errors, warnings


def validate_submission_output(task, submission):
    """Re-check a saved submission's output. Contributor-supplied flags are ignored."""
    output = "" if not isinstance(submission, dict) else submission.get("output")
    return validate_output(task, output)
