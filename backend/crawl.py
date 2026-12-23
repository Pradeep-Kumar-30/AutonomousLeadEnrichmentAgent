"""Bounded navigation over public HTTPS pages."""

import asyncio
import ipaddress
import os
import re
import socket
from urllib.parse import urlsplit

from playwright.async_api import async_playwright

PRIORITY = (
    "about",
    "team",
    "leadership",
    "company",
    "press",
    "contact",
    "pricing",
    "support",
    "careers",
    "privacy",
)
DOM = r"""() => {
 const links = [...document.links].map(a => [a.href, a.innerText.trim().slice(0,80)])
 const profiles = [...document.links].filter(a=>/linkedin\.com\/in\//i.test(a.href))
   .slice(0,30).map(a=>[a.href.split('?')[0],a.parentElement.parentElement.innerText.slice(0,140)])
 const emails = (document.body.innerText+' '+links.filter(([u])=>u.startsWith('mailto:')).flat().join(' '))
   .match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/ig)||[]
 document.querySelectorAll('nav,footer,header nav,script,style,svg,noscript,aside,[role=navigation],[role=dialog],iframe').forEach(n=>n.remove())
 const lines = (document.querySelector('main')||document.body).innerText.split('\n')
    .map(s=>s.trim().replace(/\s+/g,' ')).filter(s=>s.length>2)
 return {links:links.slice(0,1500),profiles,emails:[...new Set(emails)].slice(0,40),
 text:[...new Set(lines)].join('\n').slice(0,18000)}
}"""


def domain_name(value: str) -> str:
    name = (
        value.strip().lower().removeprefix("https://").removeprefix("www.").rstrip("/")
    )
    if not re.fullmatch(
        r"(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", name
    ):
        raise ValueError("Expected a company domain")
    return name


def rank(url: str, domain: str) -> int:
    p = urlsplit(url)
    if p.scheme != "https" or p.netloc not in (domain, "www." + domain):
        return 999
    path = p.path.strip("/").lower()
    for i, key in enumerate(PRIORITY):
        if re.fullmatch(
            r"(?:company/|legal/)?"
            + key
            + r"(?:-us|-policy|-"
            + re.escape(domain.split(".")[0])
            + ")?",
            path,
        ):
            return i
    return 999


async def guard(route):
    request = route.request
    p = urlsplit(request.url)
    if (
        request.resource_type in ("media", "font", "image")
        or p.scheme != "https"
        or not p.hostname
        or p.port not in (None, 443)
    ):
        return await route.abort()
    try:
        addresses = await asyncio.wait_for(
            asyncio.get_running_loop().getaddrinfo(
                p.hostname, 443, type=socket.SOCK_STREAM
            ),
            4,
        )
        if addresses and all(
            ipaddress.ip_address(row[4][0]).is_global for row in addresses
        ):
            return await route.continue_()
    except (OSError, ValueError):
        pass
    await route.abort()


async def crawl(domain: str, report=None, max_pages: int = 6) -> tuple[list, list]:
    pages, warnings = [], []
    pending = {f"https://{domain}/": -1}
    seen = set()
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel=os.getenv("BROWSER_CHANNEL") or None)
        ctx = await browser.new_context(service_workers="block")
        await ctx.route("**/*", guard)
        while pending and len(seen) < max_pages:
            url = min(pending, key=pending.get)
            if report:
                report("Discovery" if not seen else "Crawling", url)
            del pending[url]
            seen.add(url)
            page = await ctx.new_page()
            try:
                for attempt in range(2):
                    response = await page.goto(
                        url, wait_until="domcontentloaded", timeout=17000
                    )
                    if response.status not in (429, 502, 503, 504) or attempt:
                        break
                    await asyncio.sleep(2)
                if not response.ok:
                    raise ValueError(f"HTTP {response.status}")
                if urlsplit(page.url).hostname not in (domain, "www." + domain):
                    raise ValueError("off-site redirect")
                await page.wait_for_function(
                    "document.body?.innerText.length > 80", timeout=6500
                )
                await page.wait_for_timeout(900)
                data = await page.evaluate(DOM)
                if len(data["text"]) < 50 or re.search(
                    "verify you are human|just a moment|access denied|checking your browser",
                    data["text"][:350],
                    re.IGNORECASE,
                ):
                    raise ValueError("empty or blocked page")
                links = data.pop("links")
                pages.append(dict(url=page.url, **data))
                if report:
                    report("Collected", page.url)
                for href, _ in links:
                    target = href.split("#")[0].split("?")[0].rstrip("/")
                    score = rank(target, domain)
                    if score < 999 and target not in seen:
                        pending[target] = score
            except Exception as exc:  # noqa: BLE001 - keep previously collected pages
                warnings.append(f"{url} {str(exc).splitlines()[0][:150]}")
            finally:
                await page.close()
        await browser.close()
    return pages, warnings
