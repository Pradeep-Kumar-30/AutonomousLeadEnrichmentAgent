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
    domain: str,
    capture: Path | None = None,
    replay: Path | None = None,
    report=None,
    max_pages: int = 6,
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
            pages, row["warnings"] = await asyncio.wait_for(
                crawl(name, report, max_pages)
                if report or max_pages != 6
                else crawl(name),
                150,
            )
            if report:
                report("Cleaning", f"{len(pages)} pages")
            context = evidence(pages)
        row["sources"] = [p["url"] for p in context]
        if not context:
            raise ValueError("No usable public pages")
        row["contacts"] = {
            email: [
                p["url"] for p in context if email in [e.lower() for e in p["emails"]]
            ]
            for email in sorted({e.lower() for p in context for e in p["emails"]})
        }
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
            if report:
                report("Replay", "Loading saved model response")
            lead = grounded(Lead.model_validate(snapshot["response"]), context)
            row["usage"] = {"model": snapshot["model"], "replayed": True}
        elif os.getenv("OPENAI_API_KEY"):
            if report:
                report("Extraction", "Requesting structured company data")
            lead, row["usage"] = await asyncio.wait_for(extract(context), 155)
        else:
            row["status"] = "collected"
            row["warnings"].append("Set OPENAI_API_KEY for live extraction.")
            return row
        if report:
            report("Validation", "Checking sources and contact details")
        citations = snapshot.get("citations", {}) if replay else lead.model_dump()
        row["evidence"] = {
            key: [
                p["url"]
                for i, p in enumerate(context, 1)
                if i in citations.get(field, [])
            ]
            for key, field in [
                ("overview", "overview_sources"),
                ("target_audience", "audience_sources"),
            ]
        }
        for person in lead.leadership:
            row["evidence"][person.name] = [
                p["url"]
                for p in context
                if person.name.casefold()
                in (
                    p["text"] + " " + " ".join(label for _, label in p["profiles"])
                ).casefold()
            ]
        row.update(
            status="complete",
            data=lead.model_dump(exclude={"overview_sources", "audience_sources"}),
        )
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
