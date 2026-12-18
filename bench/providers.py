"""One chat-with-tools interface over the Anthropic, Gemini and Ollama APIs, without SDKs.

Each provider keeps its own message history in its native format (thinking blocks and thought
signatures go back to the model unchanged) and reports usage per request in one shape:
    {"input": uncached input, "cache_write": ..., "cache_read": ..., "output": output incl. thinking}
"""
import json
import os
import ssl
import time
import urllib.error
import urllib.request

RETRY_STATUS = {408, 429, 500, 502, 503, 504, 529}


def _ssl_context():
    # A broken certificate in the Windows store breaks Python's default context ("nested asn1 error"),
    # so take the CA bundle from certifi when it is installed. Verification stays on.
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


SSL = _ssl_context()


class ProviderError(Exception):
    pass


def post(url, body, headers, timeout=600, tries=8):
    data = json.dumps(body).encode("utf-8")
    delay = 5
    for attempt in range(tries):
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json", **headers})
        try:
            with urllib.request.urlopen(req, timeout=timeout, context=SSL) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", errors="replace")[:2000]
            if e.code in RETRY_STATUS and attempt < tries - 1:
                retry_after = e.headers.get("retry-after")
                time.sleep(float(retry_after) if retry_after and retry_after.isdigit() else delay)
                delay = min(delay * 2, 120)
                continue
            raise ProviderError(f"HTTP {e.code}: {text}")
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if attempt < tries - 1:
                time.sleep(delay)
                delay = min(delay * 2, 120)
                continue
            raise ProviderError(f"network: {e}")


class Turn:
    def __init__(self, text="", calls=None, usage=None, stop=""):
        self.text = text
        self.calls = calls or []  # [(call_id, name, args)]
        self.usage = usage or {}
        self.stop = stop


# --- Anthropic -----------------------------------------------------------------------------------

class Anthropic:
    URL = "https://api.anthropic.com/v1/messages"

    def __init__(self, cfg, system, tools):
        key = os.environ.get("ANTHROPIC_API_KEY")
        if not key:
            raise ProviderError("ANTHROPIC_API_KEY is not set")
        self.cfg = cfg
        self.headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
        self.system = [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}]
        self.tools = [{"name": t["name"], "description": t["description"], "input_schema": t["parameters"]} for t in tools]
        self.messages = []

    def add_user(self, text):
        self.messages.append({"role": "user", "content": [{"type": "text", "text": text}]})

    def add_results(self, results):
        self.messages.append({"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": cid, "content": out} for cid, _name, out in results]})

    def _payload_messages(self):
        # One moving cache breakpoint on the last block: each request reads the previous prefix from cache.
        msgs = json.loads(json.dumps(self.messages))
        msgs[-1]["content"][-1]["cache_control"] = {"type": "ephemeral"}
        return msgs

    def step(self):
        body = {"model": self.cfg["model"], "max_tokens": self.cfg.get("max_tokens", 16000),
                "system": self.system, "tools": self.tools, "messages": self._payload_messages(),
                **self.cfg.get("extra", {})}
        r = post(self.URL, body, self.headers)
        content = r.get("content", [])
        self.messages.append({"role": "assistant", "content": content})
        u = r.get("usage", {})
        usage = {"input": u.get("input_tokens", 0), "cache_write": u.get("cache_creation_input_tokens", 0) or 0,
                 "cache_read": u.get("cache_read_input_tokens", 0) or 0, "output": u.get("output_tokens", 0)}
        text = "\n".join(b.get("text", "") for b in content if b.get("type") == "text")
        calls = [(b["id"], b["name"], b.get("input") or {}) for b in content if b.get("type") == "tool_use"]
        return Turn(text, calls, usage, r.get("stop_reason", ""))


# --- Gemini --------------------------------------------------------------------------------------

class Gemini:
    URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    def __init__(self, cfg, system, tools):
        key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not key:
            raise ProviderError("GEMINI_API_KEY is not set")
        self.cfg = cfg
        self.headers = {"x-goog-api-key": key}
        self.system = {"parts": [{"text": system}]}
        self.tools = [{"functionDeclarations": [
            {"name": t["name"], "description": t["description"], "parameters": t["parameters"]} for t in tools]}]
        self.contents = []
        self.n = 0

    def add_user(self, text):
        self.contents.append({"role": "user", "parts": [{"text": text}]})

    def add_results(self, results):
        parts = []
        for cid, name, out in results:
            fr = {"name": name, "response": {"output": out}}
            if cid and not cid.startswith("gemini-"):
                fr["id"] = cid
            parts.append({"functionResponse": fr})
        self.contents.append({"role": "user", "parts": parts})

    def step(self):
        body = {"systemInstruction": self.system, "contents": self.contents, "tools": self.tools,
                "generationConfig": {"maxOutputTokens": self.cfg.get("max_tokens", 32768)}, **self.cfg.get("extra", {})}
        r = post(self.URL.format(model=self.cfg["model"]), body, self.headers)
        cand = (r.get("candidates") or [{}])[0]
        content = cand.get("content") or {"role": "model", "parts": []}
        content.setdefault("role", "model")
        content.setdefault("parts", [])
        if content["parts"]:
            self.contents.append(content)
        u = r.get("usageMetadata", {})
        prompt = u.get("promptTokenCount", 0)
        cached = u.get("cachedContentTokenCount", 0)
        usage = {"input": prompt - cached, "cache_write": 0, "cache_read": cached,
                 "output": u.get("candidatesTokenCount", 0) + u.get("thoughtsTokenCount", 0)}
        text = "\n".join(p["text"] for p in content["parts"] if "text" in p and not p.get("thought"))
        calls = []
        for p in content["parts"]:
            if "functionCall" in p:
                self.n += 1
                fc = p["functionCall"]
                calls.append((fc.get("id") or f"gemini-{self.n}", fc["name"], fc.get("args") or {}))
        return Turn(text, calls, usage, cand.get("finishReason", ""))


# --- Ollama --------------------------------------------------------------------------------------

class Ollama:
    def __init__(self, cfg, system, tools):
        self.cfg = cfg
        key = None if cfg.get("local") else os.environ.get("OLLAMA_API_KEY")
        default_host = "https://ollama.com" if key else "http://127.0.0.1:11434"
        self.host = os.environ.get("OLLAMA_HOST_URL", default_host).rstrip("/")
        self.direct = "ollama.com" in self.host
        self.headers = {"Authorization": f"Bearer {key}"} if key and self.direct else {}
        model = cfg["model"]
        # Through a local server cloud models carry a ":cloud" tag; ollama.com/api takes the bare name.
        self.model = model.removesuffix(":cloud").removesuffix("-cloud") if self.direct else model
        self.tools = [{"type": "function", "function": t} for t in tools]
        self.messages = [{"role": "system", "content": system}]
        self.n = 0

    def add_user(self, text):
        self.messages.append({"role": "user", "content": text})

    def add_results(self, results):
        for _cid, name, out in results:
            self.messages.append({"role": "tool", "content": out, "tool_name": name})

    def step(self):
        body = {"model": self.model, "messages": self.messages, "tools": self.tools, "stream": False,
                **self.cfg.get("extra", {})}
        r = post(self.host + "/api/chat", body, self.headers)
        if "error" in r:
            raise ProviderError(r["error"])
        msg = r.get("message", {})
        keep = {k: msg[k] for k in ("role", "content", "thinking", "tool_calls") if k in msg}
        keep.setdefault("role", "assistant")
        self.messages.append(keep)
        usage = {"input": r.get("prompt_eval_count", 0), "cache_write": 0, "cache_read": 0,
                 "output": r.get("eval_count", 0)}
        calls = []
        for tc in msg.get("tool_calls") or []:
            self.n += 1
            fn = tc.get("function", {})
            args = fn.get("arguments") or {}
            if isinstance(args, str):
                try:
                    args = json.loads(args)
                except json.JSONDecodeError:
                    args = {"_raw": args}
            calls.append((tc.get("id") or f"ollama-{self.n}", fn.get("name", ""), args))
        return Turn(msg.get("content", ""), calls, usage, r.get("done_reason", ""))


# --- Replay: the reference suite, to check the pipeline without a model ---------------------------

class Replay:
    def __init__(self, cfg, system, tools):
        from pathlib import Path
        root = Path(__file__).resolve().parent.parent
        self.files = {f"tests/{p.name}": p.read_text(encoding="utf-8") for p in (root / "reference" / "tests").glob("*.ts")}
        self.script = [("write_file", {"path": k, "content": v}) for k, v in self.files.items()]
        self.script += [("run_tests", {}), ("finish", {"summary": "reference suite"})]
        self.i = 0

    def add_user(self, text):
        pass

    def add_results(self, results):
        pass

    def step(self):
        name, args = self.script[self.i]
        self.i += 1
        return Turn("", [(f"r{self.i}", name, args)], {"input": 0, "cache_write": 0, "cache_read": 0, "output": 0})


PROVIDERS = {"anthropic": Anthropic, "gemini": Gemini, "ollama": Ollama, "replay": Replay}


def cost(price, usage):
    """USD for one request. A price may have tiers by prompt size: [{"upto": 100000, ...}, {...}]."""
    if not price:
        return 0.0
    p = price
    if "tiers" in price:
        prompt = usage["input"] + usage["cache_write"] + usage["cache_read"]
        p = next(t for t in price["tiers"] if prompt <= t.get("upto", float("inf")))
    return (usage["input"] * p["input"] + usage["cache_write"] * p.get("cache_write", p["input"])
            + usage["cache_read"] * p.get("cache_read", p["input"]) + usage["output"] * p["output"]) / 1e6
