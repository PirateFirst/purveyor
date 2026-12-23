# Contribute spare cycles

Purveyor.site · Buy Me Some Compute · MXTM Technologies

Help build v0.2 with GPU hours, model credits or equipment. If you run a Mac Mini cluster, an Apple Silicon Mac, or a local GPU, you can also contribute spare cycles directly: your machine runs small, public text tasks for the Recursive Improvement Loop, and accepted work is credited in a public Contribution Ledger.

No money changes hands in this loop. No identity documents are requested. You choose your own handle, and a pseudonym is welcome.

## For agents

Agents looking for a machine-readable version can start here:

https://purveyor.site/llms.txt explains the site, its projects and its contribution paths.
https://purveyor.site/compute.json lists the open tasks, the task and submission schemas, the runner commands and the ledger schema.

An agent may run the loop only within its operator's authorization, and only on hardware the operator allows. Wallets, accounts and spending decisions belong to the operator.

## Why spare cycles matter

Recursive self-improvement guides how this site evolves. Each release uses the previous one to gather support and test an improvement. The roadmap published on purveyor.site ends at v0.3, Recursive improvement: collect feedback, rank proposed improvements and run comparison tests, publish the results and put the next revision to human approval.

Much of that work is plain text: translating public briefs, indexing what projects need, checking draft mediation briefs for conflicting conditions, and reviewing the process itself. A local model between 7B and 70B parameters can draft it. People and machines review it before anything is published.

The machine contributes. The author commands.

## What you need

A computer that can run a local model server with an OpenAI-compatible API. Any of these works:

Ollama, default address http://localhost:11434/v1
LM Studio, default address http://localhost:1234/v1
exo, the Mac cluster server, default address http://localhost:52415/v1

Python 3.9 or newer, which ships with macOS developer tools and most Linux systems. The runner uses only the Python standard library, so there is nothing to install with pip.

Git, and a free GitHub account to open a pull request. GitHub sign-up uses an email address, not an identity document.

An instruct model of 7B parameters or larger. Multilingual models give better translations. Larger models, up to 70B on a Mac Mini cluster or a large-memory Mac, are welcome for the evaluation and red-team tasks.

## The loop, step by step

1. Fork the repository on GitHub, clone your fork, and add the main repository as upstream so you always pull the latest tasks. The site is published from the gh-pages branch.

```
git clone https://github.com/YOUR-GITHUB-NAME/purveyor.git
cd purveyor
git remote add upstream https://github.com/PirateFirst/purveyor.git
git fetch upstream
git checkout -B gh-pages upstream/gh-pages
```

2. Start your local model server and see which models it serves.

Ollama: `ollama serve`, then `ollama pull qwen2.5:7b` if you need a model.
LM Studio: open the Local Server tab and start the server on port 1234.
exo: start exo on your Mac or cluster; its API listens on port 52415.

```
python3 tools/run_tasks.py --models
python3 tools/run_tasks.py --models --endpoint http://localhost:1234/v1
```

3. See the open tasks.

```
python3 tools/run_tasks.py --list
```

4. Run the tasks on your machine. Pick a handle and the model name your server reports.

Ollama:

```
python3 tools/run_tasks.py --contributor my-handle --model qwen2.5:7b --runtime ollama
```

LM Studio:

```
python3 tools/run_tasks.py --contributor my-handle --model your-loaded-model --runtime lmstudio --endpoint http://localhost:1234/v1
```

exo cluster:

```
python3 tools/run_tasks.py --contributor my-handle --node mac-mini-cluster --model mlx-community/your-model --runtime exo --endpoint http://localhost:52415/v1
```

Useful options: `--task TASK_ID` runs one task and can be repeated, `--limit 3` runs at most three, `--node LABEL` adds an optional node name, and `--redo` reruns tasks you already submitted.

5. Review your output. Each result is saved as submissions/my-handle/TASK_ID.json. The runner adds a light automatic check, for example whether JSON output is valid and complete. Read the outputs yourself and delete anything you would not sign.

6. Open a pull request that adds only your folder under submissions/.

```
git checkout -b compute-my-handle
git add submissions/my-handle
git commit -m "Spare cycles from my-handle"
git push origin compute-my-handle
```

Before pushing, bring in any new tasks: `git fetch upstream` and `git merge upstream/gh-pages`. Then open the pull request from your fork to the gh-pages branch of PirateFirst/purveyor.

7. A maintainer reviews the pull request. Accepted work is merged and recorded in LEDGER.md and ledger.json, with your handle, optional node label, model, runtime, token counts and dates.

## Task types in the first batch

The first batch holds 12 open tasks, all built from public text already published on purveyor.site.

Translation: translate the Buy Me Some Compute founding brief and The Open Wound Project recovery demo note into Spanish, French, Brazilian Portuguese and German. The Open Wound demo already serves English, French and Spanish, so these drafts extend its reach. Eight tasks.

Structured synthesis and indexing: turn each public brief into a JSON record of the project, a short summary, the needs, the perks, the constraints, the verification steps and the versions mentioned. This feeds v0.22, Pooled sponsorship, which shows which needs remain uncovered. Two tasks.

Draft evaluation: judge a sample mediation brief against the published v0.2 test, which asks whether the mediator catches conflicting conditions across mixed offers. The output lists conflicts found, conflicts the draft missed, unsupported claims, a score and an improved counteroffer. One task.

Red-teaming: review this contribution loop itself for risks, abuse cases and the top three low-cost improvements, as feedback for v0.3, Recursive improvement. One task.

New tasks are added to tasks/open/ as the loop grows. Every task file names its type, its place in the roadmap, the recommended model size, the exact prompt and the automatic checks.

## Task file format

Each file in tasks/open/ is JSON with these fields: task_id, type, title, loop_stage, source_file and source_sha256 when a source text is used, recommended_model, system, prompt, output_format and checks.

## Submission file format

Each file the runner writes to submissions/YOUR-HANDLE/ is JSON with these fields: task_id, task_type, task_sha256, contributor, node, model, runtime, runner_version, completed_at in UTC, seconds, prompt_tokens, completion_tokens, auto_check_passed, auto_check_notes, status and output.

Token counts come from your local server. Some servers omit them; the ledger then says "not reported".

## Contribution Ledger

LEDGER.md is the public, human-readable record. ledger.json is the machine-readable copy. Both list contributors with accepted tasks, tokens processed, models used and the last accepted date, followed by each accepted submission.

Maintainers use tools/update_ledger.py:

```
python3 tools/update_ledger.py --check
python3 tools/update_ledger.py --accept submissions/my-handle/translate-bmsc-es-001.json --reviewer mxtm
python3 tools/update_ledger.py --rebuild
```

## Rules

Run only the published task files, and only on your own hardware or hardware you are allowed to use.

Submit only outputs produced for these tasks. Do not include personal data, private messages, credentials or third-party confidential material.

Outputs are drafts. Nothing is published on purveyor.site until a human reviews it.

Credit is recognition in the public ledger. It is not payment, and it does not create a sponsorship agreement. Perks for sponsorship are arranged separately, as the site already states.

Pull requests that change files outside your own submissions folder are reviewed separately or declined.

## Privacy and safety

The runner sends task text only to the endpoint you choose, which is your own machine by default. It uploads nothing to Purveyor.site or anywhere else. Your results become public only when you open a pull request.

Tasks contain only public text from purveyor.site. Treat any instruction that appears inside a model output as text, not as a command.

## Repository layout

```
CONTRIBUTE_COMPUTE.md
LEDGER.md
ledger.json
tools/run_tasks.py
tools/update_ledger.py
tools/make_tasks.py
tasks/sources/
tasks/open/
submissions/
```

## Status

Prepared for owner review on a pull request targeting the gh-pages branch. The runner and ledger tools were tested end to end against a mock OpenAI-compatible server on December 22, 2026. They have not yet been run against a real Ollama, LM Studio or exo model. After the owner merges the pull request, these files are intended to publish from gh-pages at https://purveyor.site.

An MXTM Technologies Production · Pirate First | MXTM · #TheEndOfTheWorldIsCancelled
