import asyncio
import tempfile
from pathlib import Path
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

import httpx

from backend import api


class Dashboard(IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=api.app), base_url="http://test"
        )
        self.addAsyncCleanup(self.client.aclose)
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(api, "HISTORY", Path(folder)))

    async def submit(self, **batch):
        response = await self.client.post("/api/runs", json=batch)
        self.assertEqual(response.status_code, 202)
        key = response.json()["id"]
        await asyncio.gather(*api.tasks)
        self.assertNotIn(key, api.active)
        return (await self.client.get("/api/runs/" + key)).json()

    async def test_replay_history_and_citations(self):
        job = await self.submit(
            domains=["postman.com", "www.postman.com", "supabase.com", "vapi.ai"],
            mode="replay",
        )
        self.assertEqual(job["state"], "finished")
        self.assertEqual(len(job["rows"]), 3)
        history = (await self.client.get("/api/runs")).json()
        self.assertEqual(history[0]["complete"], 3)
        self.assertTrue(any(e["stage"] == "Validation" for e in job["events"]))
        for row in job["rows"]:
            for field in ["overview", "target_audience"] + [
                m["name"] for m in row["data"]["leadership"]
            ]:
                self.assertTrue(row["evidence"][field])
                self.assertTrue(set(row["evidence"][field]) <= set(row["sources"]))
            for email in row["data"]["emails"]:
                self.assertTrue(row["contacts"][email])

    async def test_live_collection_without_key(self):
        async def browser(domain, report, max_pages):
            self.assertEqual(max_pages, 2)
            report("Discovery", domain)
            return [
                {
                    "url": "https://site.com",
                    "text": "Example company",
                    "emails": ["HELLO@site.com"],
                    "profiles": [],
                }
            ], []

        with (
            patch("backend.pipeline.crawl", browser),
            patch.dict("os.environ", OPENAI_API_KEY=""),
        ):
            job = await self.submit(domains=["site.com"], max_pages=2)
        row = job["rows"][0]
        self.assertEqual(row["status"], "collected")
        self.assertEqual(row["contacts"]["hello@site.com"], ["https://site.com"])
        self.assertIsNone(row["data"])

    async def test_invalid_batch(self):
        for batch in [
            {"domains": ["localhost"]},
            {"domains": []},
            {"domains": ["example.org"], "max_pages": 40},
        ]:
            self.assertEqual(
                (await self.client.post("/api/runs", json=batch)).status_code, 422
            )
        self.assertEqual((await self.client.get("/api/runs/missing")).status_code, 404)
