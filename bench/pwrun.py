"""Runs Playwright Test in a workspace with the bench's own node_modules."""
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLI = ROOT / "node_modules" / "@playwright" / "test" / "cli.js"
NODE = shutil.which("node")
BASE_URL = "http://127.0.0.1:8765"


def env():
    return {**os.environ, "BASE_URL": BASE_URL, "PLAYWRIGHT_HTML_OPEN": "never", "CI": "1", "FORCE_COLOR": "0"}


def run_line(workspace, args=None, timeout=240):
    """For the agent: line reporter output and the exit code."""
    cmd = [NODE, str(CLI), "test", "--reporter=line", *(args or [])]
    try:
        p = subprocess.run(cmd, cwd=workspace, env=env(), capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=timeout)
        return p.returncode, (p.stdout + p.stderr)
    except subprocess.TimeoutExpired as e:
        return -1, f"Test run timed out after {timeout}s\n{(e.stdout or '')[-3000:] if isinstance(e.stdout, str) else ''}"


def run_json(workspace, timeout=300):
    """For the scorer: per-test outcomes {test_key: passed}."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "report.json"
        e = {**env(), "PLAYWRIGHT_JSON_OUTPUT_NAME": str(out)}
        cmd = [NODE, str(CLI), "test", "--reporter=json", "--retries=0", "--output", str(Path(tmp) / "results")]
        try:
            subprocess.run(cmd, cwd=workspace, env=e, capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=timeout)
        except subprocess.TimeoutExpired:
            return None
        if not out.exists():
            return None
        report = json.loads(out.read_text(encoding="utf-8"))
    tests = {}
    load_errors = len(report.get("errors", []))

    def walk(suite, path):
        for spec in suite.get("specs", []):
            for t in spec.get("tests", []):
                key = " > ".join([spec.get("file", ""), *path, spec["title"]])
                results = t.get("results", [])
                ok = t.get("status") in ("expected", "flaky") and bool(results) and results[-1].get("status") == "passed"
                if t.get("status") == "skipped" or (results and results[-1].get("status") == "skipped"):
                    ok = None
                tests[key] = ok
        for child in suite.get("suites", []):
            walk(child, path + [child["title"]] if child.get("title") and not child["title"].endswith((".ts", ".js")) else path)

    for s in report.get("suites", []):
        walk(s, [])
    return {"tests": tests, "load_errors": load_errors}
