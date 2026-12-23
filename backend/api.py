import asyncio
import json
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .pipeline import run

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="Signal Desk")
lock = asyncio.Lock()


class Batch(BaseModel):
    domains: list[str] = Field(min_length=1, max_length=10)


@app.get("/api/sample")
async def sample():
    path = ROOT / "sample/output.json"
    return {
        "rows": json.loads(path.read_text(encoding="utf8")) if path.exists() else [],
        "configured": bool(os.getenv("OPENAI_API_KEY")),
    }


@app.post("/api/enrich")
async def enrich(batch: Batch):
    async with lock:
        return await run(batch.domains)


if (ROOT / "frontend/dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "frontend/dist", html=True), name="ui")
