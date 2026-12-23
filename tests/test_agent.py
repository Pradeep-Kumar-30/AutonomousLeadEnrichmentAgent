from unittest import IsolatedAsyncioTestCase, TestCase
from unittest.mock import patch

from pydantic import ValidationError

from backend.crawl import domain_name, rank
from backend.extract import Lead, evidence, grounded
from backend.pipeline import run

BASE = {
    "overview": "It hosts apps. Developers deploy code.",
    "target_audience": "developers",
    "emails": ["sales@site.com", "fake@site.com"],
    "confidence": 0.98,
    "leadership": [
        {"name": "Ada Bell", "role": "CEO", "linkedin": "https://linkedin.com/in/fake"}
    ],
}
PAGE = {
    "url": "https://site.com",
    "text": "Ada Bell\nCEO\nDeveloper platform",
    "emails": ["sales@site.com"],
    "profiles": [],
}


class Validation(TestCase):
    def test_navigation(self):
        self.assertLess(
            rank("https://www.site.com/about-us", "site.com"),
            rank("https://site.com/pricing", "site.com"),
        )
        self.assertEqual(rank("https://evil.com/team", "site.com"), 999)
        for name in [
            "127.0.0.1",
            "localhost",
            "site.com:123",
            "bad.com/path",
            "user@site.com",
        ]:
            with self.assertRaises(ValueError):
                domain_name(name)

    def test_schema(self):
        for change in [{"confidence": 2}, {"overview": "Short."}, {"extra": True}]:
            with self.assertRaises(ValidationError):
                Lead.model_validate(BASE | change)

    def test_evidence(self):
        result = grounded(Lead(**BASE), [PAGE])
        self.assertEqual(result.emails, ["sales@site.com"])
        self.assertIsNone(result.leadership[0].linkedin)
        self.assertLessEqual(result.confidence, 0.9)

    def test_budget(self):
        selected = evidence([PAGE | {"text": "x" * 20000 + "\nAda Bell\nCEO"}])
        self.assertLessEqual(len(selected[0]["text"]), 4000)


class Resilience(IsolatedAsyncioTestCase):
    async def test_independent_results(self):
        async def fake(domain):
            if domain == "down.com":
                raise TimeoutError()
            if domain == "blocked.com":
                return [], ["HTTP 403"]
            return [PAGE], ["HTTP 404"]

        with (
            patch("backend.pipeline.crawl", fake),
            patch.dict("os.environ", OPENAI_API_KEY="test"),
            patch("backend.pipeline.extract", return_value=(Lead(**BASE), {})),
        ):
            rows = await run(["down.com", "blocked.com", "site.com"])
        self.assertEqual([r["status"] for r in rows], ["failed", "failed", "complete"])
        self.assertIn("HTTP 404", rows[-1]["warnings"])
