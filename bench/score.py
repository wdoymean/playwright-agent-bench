"""Scores a finished workspace: does the suite pass, is it stable, which bugs it catches, how it is written.

A mutant counts as caught only by tests that passed in all clean runs. A test that is red or flaky
on the correct app proves nothing when it fails on a broken one.
"""
import json
import re
from pathlib import Path

from . import pwrun

ROOT = Path(__file__).resolve().parent.parent
MUTANTS = json.loads((ROOT / "bench" / "mutants.json").read_text(encoding="utf-8"))
CLEAN_RUNS = 3


def static_metrics(workspace):
    files = [p for p in (Path(workspace) / "tests").rglob("*") if p.suffix in (".ts", ".js") and p.is_file()]
    code = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in files)
    count = lambda pattern: len(re.findall(pattern, code))
    return {
        "files": len(files),
        "lines": sum(1 for line in code.splitlines() if line.strip()),
        "expects": count(r"\bexpect(?:\.soft)?\s*\("),
        "role_label_text": count(r"\.getBy(?:Role|Label|Text|Placeholder|AltText|Title)\s*\("),
        "test_id": count(r"\.getByTestId\s*\("),
        "css_xpath": count(r"\.locator\s*\(|\$\$?\s*\(|xpath="),
        "wait_for_timeout": count(r"waitForTimeout\s*\("),
        "hardcoded_url": count(r"https?://(?:127\.0\.0\.1|localhost)"),
        "skips": count(r"\btest\.(?:skip|fixme|only)\s*\("),
    }


def score(workspace, server, log=print):
    clean = []
    for i in range(CLEAN_RUNS):
        server.bug = ""
        r = pwrun.run_json(workspace)
        clean.append(r)
        if r is None:
            break
    if any(r is None for r in clean) or not clean[0]["tests"]:
        return {"tests": 0, "green": False, "stable_tests": 0, "caught": [], "mutation_score": 0.0,
                "static": static_metrics(workspace), "note": "suite did not run or has no tests"}

    keys = set().union(*(r["tests"] for r in clean))
    stable = {k for k in keys if all(r["tests"].get(k) is True for r in clean)}
    ever_failed = {k for k in keys if any(r["tests"].get(k) is False for r in clean)}
    flaky = {k for k in ever_failed if any(r["tests"].get(k) is True for r in clean)}
    green_all = all(r["load_errors"] == 0 and all(v is not False for v in r["tests"].values()) for r in clean)

    caught = []
    per_mutant = {}
    for m in MUTANTS:
        server.bug = m["id"]
        r = pwrun.run_json(workspace)
        failed = sorted(k for k in stable if r is not None and r["tests"].get(k) is not True)
        per_mutant[m["id"]] = failed
        if failed:
            caught.append(m["id"])
        log(f"    {m['id']:<26} {'caught' if failed else 'missed'}")
    server.bug = ""

    return {
        "tests": len(keys),
        "green": green_all,
        "stable_tests": len(stable),
        "failing_tests": len(ever_failed - flaky),
        "flaky_tests": len(flaky),
        "caught": caught,
        "mutation_score": len(caught) / len(MUTANTS),
        "per_mutant": per_mutant,
        "static": static_metrics(workspace),
    }
