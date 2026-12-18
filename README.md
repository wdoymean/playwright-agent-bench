# Playwright tests written by AI agents: Claude, Gemini and open models compared

Every model gets the same agent loop, prompt, tools and limits, and writes a Playwright Test suite
for a small shop page from its specification. The suite is then scored by how many of 32 seeded bugs it catches,
and the run by what it cost.

## What the agent gets

- A workspace: `playwright.config.ts`, an empty `tests/`, and [`SPEC.md`](app/SPEC.md).
- The application at `http://127.0.0.1:8765/` ([`app/index.html`](app/index.html)): catalog with search, filter and sort,
  cart with stock limits, promo code, shipping and checkout with validation.
- Tools ([`bench/tools.py`](bench/tools.py)): `list_files`, `read_file`, `write_file`, `delete_file`,
  `snapshot` (ARIA snapshot of the page, optionally after Playwright steps), `run_tests`, `finish`.
- The task ([`bench/agent.py`](bench/agent.py)): cover SPEC.md so that a bug in any rule fails a test, make all tests pass, call `finish`.
- Limits: 60 model turns, 30 minutes, $6 per run. Default thinking settings of each model.

## How a suite is scored

[`bench/score.py`](bench/score.py):

1. The suite runs 3 times on the correct app. Only tests that pass all 3 times count further.
2. The app is served with one of 32 bugs switched on ([`bench/mutants.json`](bench/mutants.json)) and the suite runs once per bug.
   A bug is caught when at least one of those tests fails.
3. Static counts over the test code: `expect` calls, locator kinds, `waitForTimeout`, hard-coded URLs.

The reference suite in [`reference/tests`](reference/tests) (19 tests) catches all 32 bugs; it checks that every bug can be caught.
The first 20 bugs were too easy: in a pilot, three cheap models caught 19 of 20 each, so 12 subtler ones were added
for rules SPEC.md already had. Agents never see bugs, so this changed scoring only.

Cost is computed from the usage each API returns, with prices from [`bench/models.json`](bench/models.json).

## Run

Node.js, Python 3.11+, Playwright 1.65.1 with Chromium (`npm install`, `npx playwright install chromium`).

```sh
export ANTHROPIC_API_KEY=...       # Claude
export GEMINI_API_KEY=...          # Gemini
export OLLAMA_API_KEY=...          # Ollama Cloud through ollama.com/api,
                                   # or `ollama signin` and a local `ollama serve` without the key

python run.py --models reference --runs 1          # checks the harness, no model
python run.py --models all --runs 3 --parallel 3
python run.py --models opus-5.5,glm-5.4 --runs 3   # a subset
```

Runs live in `runs/<model>/<n>/` (`ws/` is what the agent saw, plus `agent.json`, `score.json`, `transcript.jsonl`).
An interrupted bench resumes: finished runs are skipped. `results/summary.md` and `results/raw.json` are the results,
`results/tests/` the suites the models wrote, `results/transcripts/` every turn with tokens and tool calls.
