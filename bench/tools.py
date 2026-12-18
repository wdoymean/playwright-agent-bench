"""The tools every agent gets, whatever the model. Files are confined to the workspace."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from . import pwrun

ROOT = Path(__file__).resolve().parent.parent
MAX_READ = 20_000
MAX_SNAPSHOT = 15_000
MAX_TEST_OUTPUT = 10_000

SCHEMAS = [
    {
        "name": "list_files",
        "description": "List files in a workspace directory (recursive).",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string", "description": "Directory relative to the workspace root, default '.'"}}},
    },
    {
        "name": "read_file",
        "description": "Read a text file from the workspace.",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string", "description": "File path relative to the workspace root"}},
            "required": ["path"]},
    },
    {
        "name": "write_file",
        "description": "Create or overwrite a text file in the workspace with the given content.",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string", "description": "File path relative to the workspace root"},
            "content": {"type": "string", "description": "Full file content"}},
            "required": ["path", "content"]},
    },
    {
        "name": "delete_file",
        "description": "Delete a file from the workspace.",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string", "description": "File path relative to the workspace root"}},
            "required": ["path"]},
    },
    {
        "name": "snapshot",
        "description": (
            "Open the application in a fresh browser and return the ARIA snapshot of the page (roles, names, text). "
            "Optionally run Playwright steps first: JavaScript statements using the `page` object, e.g. "
            "\"await page.getByRole('button', { name: 'Add to cart' }).first().click();\"."),
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string", "description": "URL path, default '/'"},
            "steps": {"type": "string", "description": "Optional Playwright statements to run before the snapshot"}}},
    },
    {
        "name": "run_tests",
        "description": "Run the Playwright tests in the workspace (npx playwright test) and return the output.",
        "parameters": {"type": "object", "properties": {
            "args": {"type": "string", "description": "Optional extra arguments, e.g. 'tests/cart.spec.ts' or '-g \"promo\"'"}}},
    },
    {
        "name": "finish",
        "description": "Call when the task is complete and all tests pass.",
        "parameters": {"type": "object", "properties": {
            "summary": {"type": "string", "description": "Short summary of what the tests cover"}},
            "required": ["summary"]},
    },
]


class Tools:
    def __init__(self, workspace):
        self.ws = Path(workspace).resolve()
        self.test_runs = 0
        self.snapshots = 0
        self.last_test_exit = None  # exit code of the latest run_tests, to compare with what the agent claims

    def _path(self, rel):
        p = (self.ws / (rel or ".")).resolve()
        if p != self.ws and self.ws not in p.parents:
            raise ValueError(f"path outside the workspace: {rel}")
        if "node_modules" in p.parts:
            raise ValueError("node_modules is not available")
        return p

    def call(self, name, args):
        try:
            return getattr(self, "t_" + name)(**(args or {}))
        except TypeError as e:
            return f"Error: bad arguments for {name}: {e}"
        except Exception as e:  # tool errors go back to the model
            return f"Error: {e}"

    def t_list_files(self, path="."):
        base = self._path(path)
        out = []
        for p in sorted(base.rglob("*")):
            rel = p.relative_to(self.ws)
            if p.is_file() and not any(part in ("test-results", "playwright-report", "node_modules") for part in rel.parts):
                out.append(rel.as_posix())
        return "\n".join(out) or "(empty)"

    def t_read_file(self, path):
        text = self._path(path).read_text(encoding="utf-8", errors="replace")
        return text if len(text) <= MAX_READ else text[:MAX_READ] + f"\n... truncated, {len(text)} chars total"

    def t_write_file(self, path, content):
        p = self._path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")
        return f"Wrote {len(content)} chars to {p.relative_to(self.ws).as_posix()}"

    def t_delete_file(self, path):
        self._path(path).unlink()
        return f"Deleted {path}"

    def t_snapshot(self, path="/", steps=""):
        self.snapshots += 1
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(steps or "")
        try:
            p = subprocess.run([shutil.which("node"), str(ROOT / "bench" / "snapshot.mjs"),
                                pwrun.BASE_URL + "/" + (path or "/").lstrip("/"), f.name],
                               cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
        finally:
            os.unlink(f.name)
        out = (p.stdout + ("\n" + p.stderr if p.returncode else "")).strip()
        return out[:MAX_SNAPSHOT]

    def t_run_tests(self, args=""):
        self.test_runs += 1
        import shlex
        argv = shlex.split(args or "", posix=True)
        code, out = pwrun.run_line(self.ws, argv)
        if not argv:
            self.last_test_exit = code
        else:
            self.last_test_exit = None if code == 0 else code  # a filtered green run says nothing about the rest
        out = out.strip()
        if len(out) > MAX_TEST_OUTPUT:
            out = "... (output truncated)\n" + out[-MAX_TEST_OUTPUT:]
        return f"exit code {code}\n{out}"
