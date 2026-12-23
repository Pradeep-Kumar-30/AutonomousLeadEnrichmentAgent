# Signal Desk

A local lead enrichment agent for public company websites. Run a list of domains in Python or use the React, JavaScript and Tailwind dashboard. Both paths use the same Playwright crawler and Pydantic models.

## Quick start

Use Python 3.12 and Node.js 22.12+ or 24. Run from the repository root. In PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m playwright install chromium
Copy-Item .env.example .env
```

On macOS or Linux use `python3 -m venv .venv`, `source .venv/bin/activate` and `cp .env.example .env`. With Chrome already installed you can skip the Chromium download and set `BROWSER_CHANNEL=chrome`.

Set `OPENAI_API_KEY` in .env to enable live extraction. The default model is gpt-4o-mini. If changing `OPENAI_MODEL`, choose a model with strict structured outputs. Optional `INPUT_USD_PER_M` and `OUTPUT_USD_PER_M` take your current USD rates per million tokens. Estimated cost stays null if either is missing. Keep credentials on the server and never commit .env. Live runs send selected public website content to the configured model.

```sh
python -m backend postman.com supabase.com vapi.ai --output output.json
python -m backend --capture runs/pages --output runs/latest.json
```

With no arguments the CLI uses the three assignment domains. Without a key it still crawls and reports sources with status `collected`. Use --capture to retain the cleaned page context. A failed company produces warnings and a nonzero exit after writing the batch. Inspect each row's status before using it.

## Dashboard

```sh
npm ci --prefix frontend
npm run build --prefix frontend
python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000 to explore the sample, run up to ten domains, review sources and export JSON. For frontend development run `npm run dev --prefix frontend` in a second shell. The Vite server proxies /api to port 8000. On Windows run Uvicorn without reload so Playwright can start subprocesses.

## Sample and verification

```sh
python -m backend --replay sample/evidence --output runs/replayed.json
python -m unittest discover -s tests
```

[Sample output](sample/output.json) covers 15 pages across Postman, Supabase and Vapi. Chrome rendered the sites live. ChatGPT extracted the profiles interactively from those captures because no API key was configured. The CLI validated the saved responses and generated the output via replay. The bundled evidence contains shortened page excerpts and observed contact fields. Replay uses no network or tokens. Live API responses can vary. Tests exercise schema enforcement, mocked SDK transport, cost calculation, navigation, evidence limits and per-domain failures.

Postman's about page explicitly names three founders. Supabase lists executives of other companies as investors and Vapi includes customer quotes. Neither is evidence of internal leadership. Missing people and profile links are left empty. The sample includes specialized mailboxes such as privacy and legal contacts. Use each channel only for its stated purpose.

## Design

- `backend/crawl.py` launches isolated headless browsers, ranks same-domain links after each page and attempts up to six pages per domain. It retries selected transient HTTP failures once and records blocked, empty and timed-out pages. It does not bypass challenges.
- `backend/extract.py` removes repeated lines and prioritizes leadership context within 4,000 text characters per page. Emails and profile links come from separate DOM fields. The structured response requires a two-sentence overview, audience, contact lists and confidence. Observed names, emails and profile URLs are cross-checked. Role attribution still requires review.
- Confidence is the model estimate capped at 0.60 plus 0.15 each for email and leadership evidence and 0.10 for a profile URL. It measures coverage, not a calibrated probability.
- `backend/pipeline.py` limits concurrency to three domains, preserves input order and isolates failures. `backend/api.py` serves the UI and accepts JSON such as `{"domains":["postman.com"]}` at POST /api/enrich.
- `frontend/` contains the Vite application. The project uses separate frontend and backend directories inspired by the [FastAPI full-stack template](https://github.com/fastapi/full-stack-fastapi-template).

Use locally with trusted domain lists. Browser request filtering rejects private DNS answers but is not a network sandbox. For shared deployment add authentication, rate limits, isolated workers and network-level egress controls. Respect site terms and access restrictions. Sites with unusual URL structures or content that renders late may yield incomplete profiles.
