import asyncio
import json
import os
from pathlib import Path

from dotenv import load_dotenv

from .crawl import crawl, domain_name
from .extract import Lead, evidence, extract, grounded

load_dotenv()
DEFAULT = ["postman.com", "supabase.com", "vapi.ai"]


async def enrich(
    domain: str, capture: Path | None = None, replay: Path | None = None
) -> dict:
    row = {
        "domain": domain,
        "status": "failed",
        "sources": [],
        "warnings": [],
        "data": None,
        "usage": None,
    }
    try:
        name = domain_name(domain)
        row["domain"] = name
        if replay:
            snapshot = json.loads((replay / f"{name}.json").read_text(encoding="utf8"))
            context = snapshot["context"]
            row["warnings"] = snapshot["warnings"]
        else:
            pages, row["warnings"] = await asyncio.wait_for(crawl(name), 150)
            context = evidence(pages)
        row["sources"] = [p["url"] for p in context]
        if not context:
            raise ValueError("No usable public pages")
        if capture:
            capture.mkdir(exist_ok=True, parents=True)
            (capture / f"{name}.json").write_text(
                json.dumps(
                    {"context": context, "warnings": row["warnings"]},
                    ensure_ascii=False,
                    indent=2,
                ),
                encoding="utf8",
            )
        if replay:
            lead = grounded(Lead.model_validate(snapshot["response"]), context)
            row["usage"] = {"model": snapshot["model"], "replayed": True}
        elif os.getenv("OPENAI_API_KEY"):
            lead, row["usage"] = await asyncio.wait_for(extract(context), 155)
        else:
            row["status"] = "collected"
            row["warnings"].append("Set OPENAI_API_KEY for live extraction.")
            return row
        row.update(status="complete", data=lead.model_dump())
    except Exception as exc:  # noqa: BLE001 - isolate failures per company
        row["warnings"].append(
            str(exc)[:180] if type(exc) is ValueError else type(exc).__name__
        )
    return row


async def run(
    domains: list[str], capture: Path | None = None, replay: Path | None = None
) -> list[dict]:
    limit = asyncio.Semaphore(3)

    async def one(name: str) -> dict:
        async with limit:
            print("Processing", name, flush=True)
            result = await enrich(name, capture, replay)
            print(
                name,
                result["status"],
                len(result["sources"]),
                "pages",
                result["usage"] or result["warnings"],
                flush=True,
            )
            return result

    return await asyncio.gather(*(one(d) for d in domains))
