"""The agent loop. The same prompt, tools and limits for every model."""
import json
import time
from pathlib import Path

from . import providers
from .tools import SCHEMAS, Tools

SYSTEM = (
    "You are an experienced QA automation engineer. You work only through the tools you are given: "
    "inspect the application, write files, run tests. Do not ask the user questions; there is nobody to answer."
)

TASK = """The workspace is a Playwright Test project in TypeScript: playwright.config.ts and an empty tests/ folder.
The application under test is already running at the baseURL from playwright.config.ts; open it with page.goto('/').
SPEC.md describes how the application must behave.

Your task: write an end-to-end test suite in tests/ that checks the behaviour described in SPEC.md, so that
a bug in any of the described rules would make at least one test fail.

- Look at the real page with the snapshot tool before choosing locators.
- Run the tests with run_tests and fix them until all of them pass. The current application works according to SPEC.md.
- Do not change playwright.config.ts or SPEC.md.
- When you are done and all tests pass, call finish."""

NUDGE = "Continue the task using the tools. When all tests pass, call finish."

LIMITS = {"max_turns": 60, "max_seconds": 30 * 60, "max_cost": 6.0, "max_nudges": 2}


def short(value, n=400):
    s = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    return s if len(s) <= n else s[:n] + f"... ({len(s)} chars)"


def run(cfg, workspace, log_path, limits=LIMITS):
    tools = Tools(workspace)
    provider = providers.PROVIDERS[cfg["provider"]](cfg, SYSTEM, SCHEMAS)
    provider.add_user(TASK)

    totals = {"input": 0, "cache_write": 0, "cache_read": 0, "output": 0}
    cost = 0.0
    calls = {}
    outcome, error, summary = "max_turns", None, None
    nudges = 0
    turns = 0
    t0 = time.time()
    log = open(log_path, "w", encoding="utf-8")
    try:
        for turns in range(1, limits["max_turns"] + 1):
            ts = time.time()
            try:
                turn = provider.step()
            except providers.ProviderError as e:
                outcome, error = "api_error", str(e)
                break
            c = providers.cost(cfg.get("price"), turn.usage)
            cost += c
            for k in totals:
                totals[k] += turn.usage.get(k, 0)
            record = {"turn": turns, "seconds": round(time.time() - ts, 1), "usage": turn.usage, "cost": round(c, 5),
                      "stop": turn.stop, "text": short(turn.text, 1000), "calls": []}

            if not turn.calls:
                nudges += 1
                log.write(json.dumps(record, ensure_ascii=False) + "\n")
                if nudges > limits["max_nudges"]:
                    outcome = "stopped"
                    break
                provider.add_user(NUDGE)
                continue

            results = []
            finished = False
            for cid, name, args in turn.calls:
                calls[name] = calls.get(name, 0) + 1
                if name == "finish":
                    finished, summary = True, (args or {}).get("summary")
                    out = "ok"
                elif name not in {s["name"] for s in SCHEMAS}:
                    out = f"Error: unknown tool {name}"
                else:
                    out = tools.call(name, args)
                results.append((cid, name, out))
                record["calls"].append({"name": name, "args": short(args), "result": short(out, 600)})
            log.write(json.dumps(record, ensure_ascii=False) + "\n")
            log.flush()
            if finished:
                outcome = "finished"
                break
            provider.add_results(results)
            if cost > limits["max_cost"]:
                outcome = "max_cost"
                break
            if time.time() - t0 > limits["max_seconds"]:
                outcome = "max_time"
                break
    finally:
        log.close()

    return {
        "outcome": outcome,
        "error": error,
        "summary": summary,
        "turns": turns,
        "seconds": round(time.time() - t0, 1),
        "tokens": totals,
        "cost": round(cost, 4),
        "tool_calls": calls,
        "test_runs": tools.test_runs,
        "snapshots": tools.snapshots,
        "last_full_test_exit": tools.last_test_exit,
    }
