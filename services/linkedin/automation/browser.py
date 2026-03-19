"""
Stealth browser session using Camoufox (modified Firefox).
Headless mode — full anti-detection with proper HTML rendering on macOS ARM.
"""

import asyncio
import json
import logging
import random
from pathlib import Path
from typing import Optional

from camoufox.async_api import AsyncCamoufox
from playwright.async_api import Page, BrowserContext

from utils.human import human_type, human_click, human_delay

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).parent / "data"
COOKIES_FILE = DATA_DIR / "cookies.json"


class LinkedInBrowser:
    def __init__(self, email: str, password: str, proxy: Optional[str] = None, headless: bool = True):
        self.email = email
        self.password = password
        self.proxy = proxy
        self.headless = headless  # Default True — headless works, headed is buggy on macOS ARM
        self._cm = None
        self._browser = None
        self._context: Optional[BrowserContext] = None
        self._page: Optional[Page] = None

    @property
    def page(self) -> Page:
        assert self._page, "Call start() first"
        return self._page

    async def start(self):
        """Launch Camoufox headless, restore or perform login."""
        logger.info("Launching Camoufox (headless=%s)", self.headless)

        kw = {
            "headless": self.headless,
            "humanize": True,
            "geoip": True,
        }
        if self.proxy:
            kw["proxy"] = {"server": self.proxy}

        self._cm = AsyncCamoufox(**kw)
        self._browser = await self._cm.__aenter__()
        self._context = await self._browser.new_context(
            viewport={"width": random.randint(1280, 1440), "height": random.randint(800, 900)},
            locale="en-US",
        )
        self._page = await self._context.new_page()

        if await self._load_cookies():
            await self._page.goto("https://www.linkedin.com/feed/", wait_until="domcontentloaded")
            await asyncio.sleep(3)
            if await self._is_logged_in():
                logger.info("Session restored from cookies")
                return

        await self._login()
        await self._save_cookies()
        logger.info("Logged in, cookies saved")

    async def _is_logged_in(self) -> bool:
        url = self._page.url
        # If we're on feed/mynetwork and NOT redirected to login/authwall, we're in
        if "/feed" in url or "/mynetwork" in url:
            html = await self._page.content()
            # If there's no login form, we're logged in
            if "login" not in url and "authwall" not in url and len(html) > 10000:
                return True
        return False

    async def _login(self):
        logger.info("Performing fresh login...")
        await self._page.goto("https://www.linkedin.com/login", wait_until="domcontentloaded")
        await human_delay(2, 4)
        await human_type(self._page, "#username", self.email)
        await human_delay(0.4, 1.2)
        await human_type(self._page, "#password", self.password)
        await human_delay(0.4, 0.9)
        await human_click(self._page, "button[type='submit']")

        try:
            await self._page.wait_for_url("**/feed/**", timeout=30000)
        except Exception:
            url = self._page.url
            if "checkpoint" in url or "challenge" in url:
                logger.warning("Security challenge at %s — waiting 120s for manual solve", url)
                await self._page.wait_for_url("**/feed/**", timeout=120000)
            else:
                raise RuntimeError(f"Login failed, stuck at {url}")
        await human_delay(2, 4)

    async def _save_cookies(self):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        cookies = await self._context.cookies()
        COOKIES_FILE.write_text(json.dumps(cookies, indent=2))

    async def _load_cookies(self) -> bool:
        if not COOKIES_FILE.exists():
            return False
        try:
            await self._context.add_cookies(json.loads(COOKIES_FILE.read_text()))
            return True
        except Exception:
            return False

    async def refresh_session(self):
        """Re-login if li_at cookie expired."""
        cookies = await self._context.cookies(["https://www.linkedin.com"])
        if not any(c["name"] == "li_at" for c in cookies):
            logger.warning("li_at expired, re-logging in")
            await self._login()
            await self._save_cookies()

    async def close(self):
        if self._cm:
            try:
                await self._save_cookies()
                await self._cm.__aexit__(None, None, None)
            except Exception as e:
                logger.warning("Close error: %s", e)
            self._cm = self._browser = self._context = self._page = None
