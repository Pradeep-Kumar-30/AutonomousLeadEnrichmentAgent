"""Local dashboard endpoints. One process owns the browser queue."""

import asyncio
import json
import os
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from .pipeline import domain_name, enrich, run

ROOT = Path(__file__).resolve().parents[1]
HISTORY = ROOT / "runs/history"
app = FastAPI(title="Signal Desk")
lock = asyncio.Lock()
active = {}
tasks = set()


class Batch(BaseModel):
    domains: list[str] = Field(min_length=1, max_length=10)

    @field_validator("domains")
    @classmethod
    def validate_domains(cls, values):
        return list(dict.fromkeys(domain_name(v) for v in values))


class Job(Batch):
    mode: Literal["live", "replay"] = "live"
    max_pages: int = Field(default=6, ge=1, le=6)


@app.get("/api/sample")
async def sample():
    return {
        "rows": json.loads((ROOT / "sample/output.json").read_text(encoding="utf8")),
        "configured": bool(os.getenv("OPENAI_API_KEY")),
        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
    }


@app.post("/api/enrich")
async def enrich_batch(batch: Batch):
    async with lock:
        return await run(batch.domains)


def now():
    return datetime.now(UTC).isoformat()


async def execute(job, batch):
    limit = asyncio.Semaphore(3)

    async def one(domain):
        def report(stage, detail):
            job["events"].append(
                {"time": now(), "domain": domain, "stage": stage, "detail": detail}
            )

        async with limit:
            report("Started", domain)
            result = await enrich(
                domain,
                replay=ROOT / "sample/evidence" if batch.mode == "replay" else None,
                report=report,
                max_pages=batch.max_pages,
            )
            job["rows"].append(result)
            report(result["status"].capitalize(), f"{len(result['sources'])} pages")

    try:
        async with lock:
            job["state"] = "running"
            await asyncio.gather(*(one(d) for d in batch.domains))
            job["rows"].sort(key=lambda r: batch.domains.index(r["domain"]))
            job["state"] = "finished"
    except Exception as exc:  # noqa: BLE001
        job.update(state="error", error=type(exc).__name__)
    finally:
        try:
            HISTORY.mkdir(parents=True, exist_ok=True)
            path = HISTORY / (job["id"] + ".json")
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(job, ensure_ascii=False), encoding="utf8")
            tmp.replace(path)
            active.pop(job["id"], None)
        except OSError:
            job["error"] = "Unable to save this run to disk."


@app.post("/api/runs", status_code=202)
async def start(batch: Job):
    if len(active) >= 10:
        raise HTTPException(429, "Queue full")
    key = uuid4().hex
    job = dict(
        id=key, created=now(), state="queued", events=[], rows=[], **batch.model_dump()
    )
    active[key] = job
    task = asyncio.create_task(execute(job, batch))
    tasks.add(task)
    task.add_done_callback(tasks.discard)
    return job


def read_job(path):
    try:
        return json.loads(path.read_text(encoding="utf8"))
    except (OSError, ValueError):
        return None


@app.get("/api/runs")
async def history():
    jobs = list(active.values())
    for path in HISTORY.glob("*.json"):
        if path.stem not in active and (job := read_job(path)):
            jobs.append(job)
    return sorted(
        [
            {k: v for k, v in j.items() if k not in ("events", "rows")}
            | {
                "complete": sum(r["status"] == "complete" for r in j["rows"]),
                "processed": len(j["rows"]),
            }
            for j in jobs
        ],
        key=lambda j: j["created"],
        reverse=True,
    )


@app.get("/api/runs/{key}")
async def detail(key: str):
    if len(key) == 32 and key.isalnum():
        job = active.get(key) or read_job(HISTORY / (key + ".json"))
        if job:
            return job
    raise HTTPException(404, "Run unavailable")


if (ROOT / "frontend/dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "frontend/dist", html=True), name="ui")
