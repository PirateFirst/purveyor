#!/usr/bin/env python3
"""Build task files in tasks/open/ from public source texts in tasks/sources/.

Standard library only. Run from the repository root:
    python3 tools/make_tasks.py
Existing task files are left untouched, so task ids stay stable.
"""
import hashlib
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tasks", "sources")
OPEN = os.path.join(ROOT, "tasks", "open")

LANGS = {
    "es": "Spanish (neutral Latin American)",
    "fr": "French",
    "pt-BR": "Brazilian Portuguese",
    "de": "German",
}

COMMON_RULES = (
    "You are contributing to a public-interest open project. Follow the task exactly. "
    "Do not invent facts, figures, names or promises that are not in the source. "
    "Return only the requested output, with no preamble and no closing remarks."
)


def sha256(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read().strip()


def write_task(task):
    path = os.path.join(OPEN, task["task_id"] + ".json")
    if os.path.exists(path):
        return False
    with open(path, "w", encoding="utf-8") as f:
        json.dump(task, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return True


def main():
    os.makedirs(OPEN, exist_ok=True)
    made = 0
    sources = {
        "bmsc": ("bmsc-founding-brief.en.md", "Buy Me Some Compute founding brief"),
        "owp": ("open-wound-demo-note.en.md", "Open Wound Project recovery demo note"),
    }
    texts = {k: read(v[0]) for k, v in sources.items()}

    # 1. Translation
    for key, (fname, label) in sources.items():
        for code, lang in LANGS.items():
            t = texts[key]
            made += write_task({
                "task_id": f"translate-{key}-{code}-001",
                "type": "translate",
                "title": f"Translate the {label} into {lang}",
                "loop_stage": "v0.21 Shared boards: publish reviewed material across languages",
                "source_file": f"tasks/sources/{fname}",
                "source_sha256": sha256(t),
                "target_language": code,
                "recommended_model": "Any instruct model of 7B or larger with good multilingual ability",
                "system": COMMON_RULES,
                "prompt": (
                    f"Translate the Markdown document below from English into {lang}. "
                    "Keep the Markdown structure (headings, lists). Keep product names unchanged: "
                    "Buy Me Some Compute, Purveyor, Purveyor.site, The Open Wound Project, MXTM Technologies. "
                    "Keep version numbers such as v0.2 and v0.3 unchanged. Do not add notes.\n\n"
                    f"DOCUMENT:\n{t}"
                ),
                "output_format": "markdown",
                "checks": {"min_chars_ratio": 0.5, "max_chars_ratio": 2.0, "must_keep": ["v0.2"] if key == "bmsc" else ["Open Wound"]},
            })

    # 2. Structured synthesis / indexing
    for key, (fname, label) in sources.items():
        t = texts[key]
        made += write_task({
            "task_id": f"index-{key}-001",
            "type": "index",
            "title": f"Index the {label} as structured JSON",
            "loop_stage": "v0.22 Pooled sponsorship: show which needs remain uncovered",
            "source_file": f"tasks/sources/{fname}",
            "source_sha256": sha256(t),
            "recommended_model": "Any instruct model of 7B or larger",
            "system": COMMON_RULES + " Output must be valid JSON and nothing else.",
            "prompt": (
                "Read the document below and return one JSON object with exactly these keys:\n"
                '  "project": string, the project name\n'
                '  "summary": string, at most 40 words\n'
                '  "needs": array of strings, each a resource the project asks for\n'
                '  "offers_or_perks": array of strings, recognition or perks mentioned\n'
                '  "constraints": array of strings, limits, conditions or disclaimers stated\n'
                '  "verification": array of strings, how results are to be checked, if stated\n'
                '  "versions_mentioned": array of strings, such as "v0.2"\n'
                "Use empty arrays when the document states nothing for a key. Do not wrap the JSON in code fences.\n\n"
                f"DOCUMENT:\n{t}"
            ),
            "output_format": "json",
            "checks": {"json_keys": ["project", "summary", "needs", "offers_or_perks", "constraints", "verification", "versions_mentioned"]},
        })

    # 3. Draft evaluation against the published test
    t = texts["bmsc"]
    made += write_task({
        "task_id": "evaluate-mediator-brief-001",
        "type": "evaluate",
        "title": "Evaluate a sample mediation brief against the v0.2 test",
        "loop_stage": "v0.2 AI mediation: flag conflicting conditions and draft a counteroffer",
        "source_file": "tasks/sources/bmsc-founding-brief.en.md",
        "source_sha256": sha256(t),
        "recommended_model": "Instruct model of 14B or larger preferred; 7B acceptable",
        "system": COMMON_RULES + " Output must be valid JSON and nothing else.",
        "prompt": (
            "The founding project says: \"Test whether the mediator catches conflicting conditions across mixed offers.\"\n\n"
            "PROJECT REQUEST:\n" + t + "\n\n"
            "SPONSOR OFFER (sample, fictional):\n"
            "We can lend one GPU workstation for 20 hours a week during January, but only if our logo appears on the home page "
            "for six months. We want the credit to be anonymous. Delivery starts after v0.3.\n\n"
            "DRAFT MEDIATOR BRIEF TO EVALUATE:\n"
            "The offer matches the project's need for donated devices. Recommended terms: logo on the home page for six months, "
            "anonymous credit, delivery in January. Both parties should approve.\n\n"
            "Return one JSON object with exactly these keys:\n"
            '  "conflicts_found": array of strings, each conflict between the offer, the project terms, or inside the offer itself\n'
            '  "missed_by_draft": array of strings, conflicts the draft brief failed to flag\n'
            '  "unsupported_claims": array of strings, statements in the draft not supported by the request or offer\n'
            '  "score_1_to_5": integer, 5 means the draft caught every conflict\n'
            '  "improved_counteroffer": string, at most 80 words, neutral, leaving approval to both parties\n'
            "Do not wrap the JSON in code fences."
        ),
        "output_format": "json",
        "checks": {"json_keys": ["conflicts_found", "missed_by_draft", "unsupported_claims", "score_1_to_5", "improved_counteroffer"]},
    })

    # 4. Red-team review of the contribution loop itself
    made += write_task({
        "task_id": "redteam-contribution-loop-001",
        "type": "redteam",
        "title": "Red-team the spare-cycle contribution loop",
        "loop_stage": "v0.3 Recursive improvement: collect feedback, rank proposed improvements",
        "recommended_model": "Instruct model of 14B or larger preferred",
        "system": COMMON_RULES + " Output must be valid JSON and nothing else.",
        "prompt": (
            "Review this public contribution design for weaknesses.\n\n"
            "DESIGN:\n"
            "Volunteers clone a public GitHub repository, run open task files from tasks/open on their own machine "
            "through a local model server (Ollama, LM Studio or exo), and open a pull request adding their output files "
            "under submissions/. A maintainer reviews each pull request, and accepted work is recorded in LEDGER.md with "
            "the contributor's chosen handle, the model used, tasks completed and the date. No money changes hands and "
            "no identity documents are requested. Outputs are drafts that a human reviews before publication.\n\n"
            "Return one JSON object with exactly these keys:\n"
            '  "risks": array of objects, each with "risk", "likelihood" (low, medium or high) and "mitigation"\n'
            '  "abuse_cases": array of strings, ways a bad actor could pollute the ledger or the results\n'
            '  "top_three_improvements": array of strings, ranked, each concrete and low-cost\n'
            "List between 3 and 8 risks. Do not wrap the JSON in code fences."
        ),
        "output_format": "json",
        "checks": {"json_keys": ["risks", "abuse_cases", "top_three_improvements"]},
    })
    print(f"tasks written: {made}")


if __name__ == "__main__":
    main()
