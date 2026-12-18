"""Runs the agents, scores their suites and writes results/raw.json and results/summary.md.

    python run.py --models opus-5.5,sonnet-5.5 --runs 3 [--parallel 3]
    python run.py --models all --runs 3
    python run.py --score-only        # score finished runs that have no score yet
    python run.py --summary-only

Phase 1 runs the agents against the correct app (several at once with --parallel).
Phase 2 scores each suite one by one, switching bugs on the same server.
A run that already has agent.json or score.json is skipped, so an interrupted bench can be resumed.
"""
import argparse
import json
import shutil
import statistics
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from bench import agent, appserver, score

ROOT = Path(__file__).resolve().parent
RUNS = ROOT / "runs"
RESULTS = ROOT / "results"
CONFIG = json.loads((ROOT / "bench" / "models.json").read_text(encoding="utf-8"))
MODELS = {m["key"]: m for m in CONFIG["models"]}


def rundir(key, i):
    return RUNS / key / str(i)


def workspace(key, i):
    """What the agent sees. Logs and scores live one level up, out of its reach."""
    return rundir(key, i) / "ws"


def prepare(ws):
    if ws.exists():
        shutil.rmtree(ws)
    shutil.copytree(ROOT / "template", ws)
    shutil.copy(ROOT / "app" / "SPEC.md", ws / "SPEC.md")


def run_agent(key, i):
    d, ws = rundir(key, i), workspace(key, i)
    if (d / "agent.json").exists():
        return
    prepare(ws)
    cfg = MODELS[key]
    print(f"[{key} #{i}] start", flush=True)
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    try:
        result = agent.run(cfg, ws, d / "transcript.jsonl")
    except Exception as e:
        result = {"outcome": "crash", "error": repr(e)}
    result["started"] = started
    (d / "agent.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    print(f"[{key} #{i}] {result['outcome']} turns={result.get('turns')} cost=${result.get('cost', 0):.3f} "
          f"time={result.get('seconds')}s {result.get('error') or ''}"[:300], flush=True)


def score_run(server, key, i, rescore=False):
    d, ws = rundir(key, i), workspace(key, i)
    if not (d / "agent.json").exists() or ((d / "score.json").exists() and not rescore):
        return
    print(f"[{key} #{i}] scoring", flush=True)
    s = score.score(ws, server, log=lambda *a: None)
    (d / "score.json").write_text(json.dumps(s, indent=1), encoding="utf-8")
    print(f"[{key} #{i}] tests={s['tests']} green={s['green']} caught={len(s['caught'])}/{len(score.MUTANTS)}", flush=True)


def collect():
    rows = []
    for key in MODELS:
        for d in sorted((RUNS / key).glob("*"), key=lambda p: int(p.name)) if (RUNS / key).exists() else []:
            if (d / "agent.json").exists() and (d / "score.json").exists():
                rows.append({"model": key, "run": d.name,
                             "agent": json.loads((d / "agent.json").read_text(encoding="utf-8")),
                             "score": json.loads((d / "score.json").read_text(encoding="utf-8"))})
                dest = RESULTS / "tests" / key / d.name
                if dest.exists():
                    shutil.rmtree(dest)
                if (d / "ws" / "tests").exists():
                    shutil.copytree(d / "ws" / "tests", dest, ignore=shutil.ignore_patterns(".gitkeep"))
                tdir = RESULTS / "transcripts" / key
                tdir.mkdir(parents=True, exist_ok=True)
                if (d / "transcript.jsonl").exists():
                    shutil.copy(d / "transcript.jsonl", tdir / f"{d.name}.jsonl")
    return rows


def mean(xs):
    xs = [x for x in xs if x is not None]
    return statistics.mean(xs) if xs else None


def fmt(x, digits=1):
    return "-" if x is None else f"{x:.{digits}f}"


def summary(rows):
    lines = ["# Results", "", f"Generated {datetime.now().isoformat(timespec='minutes')}. "
             f"{len(score.MUTANTS)} bugs; a bug is caught when a test that passed 3 times on the correct app fails.", ""]
    lines += ["| Model | Runs | Finished | Green | Bugs caught, mean (min-max) | Tests | Cost, $ | Input tok, k | Output tok, k | Turns | Minutes | Test runs | Snapshots |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for key in MODELS:
        rs = [r for r in rows if r["model"] == key]
        if not rs:
            continue
        caught = [len(r["score"]["caught"]) for r in rs]
        a = [r["agent"] for r in rs]
        tin = [sum(x.get("tokens", {}).get(k, 0) for k in ("input", "cache_write", "cache_read")) / 1000 for x in a]
        tout = [x.get("tokens", {}).get("output", 0) / 1000 for x in a]
        lines.append("| " + " | ".join([
            MODELS[key]["label"], str(len(rs)),
            str(sum(x["outcome"] == "finished" for x in a)),
            str(sum(r["score"]["green"] for r in rs)),
            f"{fmt(mean(caught))} ({min(caught)}-{max(caught)})",
            fmt(mean([r["score"]["tests"] for r in rs])),
            fmt(mean([x.get("cost", 0) for x in a]), 3),
            fmt(mean(tin), 0), fmt(mean(tout), 0),
            fmt(mean([x.get("turns") for x in a])),
            fmt(mean([x.get("seconds", 0) / 60 for x in a])),
            fmt(mean([x.get("test_runs") for x in a])),
            fmt(mean([x.get("snapshots") for x in a])),
        ]) + " |")

    lines += ["", "## Code", "", "| Model | Lines | expect | getByRole/Label/Text | getByTestId | locator()/CSS/XPath | waitForTimeout | Flaky tests | Failing tests |",
              "|---|---|---|---|---|---|---|---|---|"]
    for key in MODELS:
        rs = [r for r in rows if r["model"] == key]
        if not rs:
            continue
        st = lambda k: fmt(mean([r["score"]["static"][k] for r in rs]))
        lines.append(f"| {MODELS[key]['label']} | {st('lines')} | {st('expects')} | {st('role_label_text')} | {st('test_id')} | "
                     f"{st('css_xpath')} | {st('wait_for_timeout')} | {fmt(mean([r['score'].get('flaky_tests', 0) for r in rs]))} | "
                     f"{fmt(mean([r['score'].get('failing_tests', 0) for r in rs]))} |")

    model_rows = [r for r in rows if r["model"] != "reference"]
    if model_rows:
        lines += ["", "## Bugs", "", "Share of model runs that caught each bug.", "", "| Bug | Area | Caught |", "|---|---|---|"]
        for m in sorted(score.MUTANTS, key=lambda m: -sum(m["id"] in r["score"]["caught"] for r in model_rows)):
            n = sum(m["id"] in r["score"]["caught"] for r in model_rows)
            lines.append(f"| {m['what']} | {m['area']} | {n}/{len(model_rows)} |")

        lines += ["", "## Per run", "", "| Model | Run | Outcome | Caught | Tests | Cost, $ | Turns | Minutes | Missed |", "|---|---|---|---|---|---|---|---|---|"]
        for r in rows:
            missed = [m["id"] for m in score.MUTANTS if m["id"] not in r["score"]["caught"]]
            lines.append(f"| {MODELS[r['model']]['label']} | {r['run']} | {r['agent']['outcome']} | {len(r['score']['caught'])} | "
                         f"{r['score']['tests']} | {r['agent'].get('cost', 0):.3f} | {r['agent'].get('turns')} | "
                         f"{r['agent'].get('seconds', 0) / 60:.1f} | {', '.join(missed)} |")
    return "\n".join(lines) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default="reference")
    ap.add_argument("--runs", type=int, default=3)
    ap.add_argument("--parallel", type=int, default=3)
    ap.add_argument("--score-only", action="store_true")
    ap.add_argument("--summary-only", action="store_true")
    ap.add_argument("--rescore", action="store_true")
    args = ap.parse_args()
    keys = [k for k, m in MODELS.items() if not m.get("smoke")] if args.models == "all" else args.models.split(",")
    for k in keys:
        if k not in MODELS:
            raise SystemExit(f"unknown model {k}; known: {', '.join(MODELS)}")

    server = appserver.start()
    jobs = [(k, i) for i in range(1, args.runs + 1) for k in keys]  # interleave models
    if not (args.score_only or args.summary_only):
        with ThreadPoolExecutor(args.parallel) as pool:
            list(pool.map(lambda j: run_agent(*j), jobs))
    if not args.summary_only:
        for key in MODELS:
            for d in sorted((RUNS / key).glob("*")) if (RUNS / key).exists() else []:
                score_run(server, key, d.name, args.rescore)
    rows = collect()
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "raw.json").write_text(json.dumps(rows, indent=1), encoding="utf-8")
    (RESULTS / "summary.md").write_text(summary(rows), encoding="utf-8")
    print(f"wrote {RESULTS / 'summary.md'}")


if __name__ == "__main__":
    main()
