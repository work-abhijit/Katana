"""Tiny JSON state so topics are not repeated between runs."""
import json
from datetime import datetime, timezone

from .settings import Settings


def load(cfg: Settings) -> dict:
    if cfg.state_file.exists():
        return json.loads(cfg.state_file.read_text(encoding="utf-8"))
    return {"runs": 0, "titles": [], "history": []}


def record(cfg: Settings, state: dict, area: str, title: str, outcome: dict) -> None:
    state["runs"] += 1
    state["titles"] = (state["titles"] + [title])[-60:]
    state["history"] = (state["history"] + [{
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "area": area, "title": title, **outcome,
    }])[-200:]
    cfg.state_file.write_text(json.dumps(state, indent=2), encoding="utf-8")
