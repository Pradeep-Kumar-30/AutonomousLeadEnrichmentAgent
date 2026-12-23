"""Exercise the actual SDK parser against a deterministic HTTP transport."""

import json
import os
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

import httpx
import openai

from backend.extract import extract


class Provider(IsolatedAsyncioTestCase):
    async def test_strict_schema_and_billing(self):
        def respond(request):
            payload = json.loads(request.content)
            self.assertTrue(payload["response_format"]["json_schema"]["strict"])
            result = {
                "overview": "This is a platform. It serves developers.",
                "target_audience": "Developers",
                "emails": ["invented@example.com"],
                "confidence": 0.91,
                "leadership": [],
                "overview_sources": [1],
                "audience_sources": [1],
            }
            return httpx.Response(
                200,
                json={
                    "id": "sample",
                    "object": "chat.completion",
                    "created": 1,
                    "model": "gpt-4o-mini",
                    "choices": [
                        {
                            "index": 0,
                            "message": {
                                "role": "assistant",
                                "content": json.dumps(result),
                            },
                            "finish_reason": "stop",
                        }
                    ],
                    "usage": {
                        "prompt_tokens": 100,
                        "completion_tokens": 50,
                        "total_tokens": 150,
                    },
                },
            )

        client = openai.AsyncOpenAI(
            api_key="dummy",
            http_client=httpx.AsyncClient(transport=httpx.MockTransport(respond)),
        )
        with (
            patch.object(openai, "AsyncOpenAI", return_value=client),
            patch.dict(os.environ, INPUT_USD_PER_M="1", OUTPUT_USD_PER_M="2"),
        ):
            lead, usage = await extract(
                [{"text": "Developer platform", "emails": [], "profiles": []}]
            )
        self.assertEqual(lead.emails, [])
        self.assertEqual(usage["estimated_usd"], 0.0002)
