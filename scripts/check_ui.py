import json
import os
from pathlib import Path

from dotenv import load_dotenv
from playwright.sync_api import sync_playwright

load_dotenv()
Path("runs").mkdir(exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel=os.getenv("BROWSER_CHANNEL") or None)
    p = b.new_page(viewport={"width": 1440, "height": 940})
    p.set_default_timeout(13000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:8000/")
    p.locator(".bare").first.wait_for()
    p.screenshot(path="runs/dashboard.png")
    p.get_by_label("Search companies").fill("postman")
    assert p.locator(".bare").count() == 1
    p.locator(".bare").first.click()
    assert p.locator(".cite").count() > 4
    p.get_by_text("All companies").click()
    with p.expect_download() as d:
        p.get_by_text("Export JSON").click()
    assert json.loads(d.value.path().read_text(encoding="utf8")) == json.loads(
        Path("sample/output.json").read_text(encoding="utf8")
    )

    def go(name):
        p.locator('.nav[href="#' + name + '"]').click()

    go("overview")
    go("settings")
    p.locator("select").first.select_option("csv")
    go("companies")
    with p.expect_download() as d:
        p.get_by_text("Export CSV").click()
    assert "postman.com" in d.value.path().read_text(encoding="utf8")
    go("enrich")
    p.get_by_text("Replay 3 sample companies").click()
    p.get_by_text("finished · 3/3 processed").wait_for()
    go("history")
    p.locator(".history").first.click()
    p.get_by_text("Agent activity").wait_for()
    p.set_viewport_size({"width": 390, "height": 844})
    p.screenshot(path="runs/mobile.png")
    assert p.evaluate("document.documentElement.scrollWidth<=390")
    p.get_by_label("Menu", exact=True).click()
    go("settings")
    print(
        "Dashboard, profile, citations, search, CSV and JSON, replay, history, mobile passed"
    )
    assert not errors, errors
    b.close()
