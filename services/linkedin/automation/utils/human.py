"""
Human-like behavior simulation.
Every function adds randomness to look natural to LinkedIn's detection.
"""

import asyncio
import random
import logging

logger = logging.getLogger(__name__)


async def human_type(page, selector: str, text: str):
    """Type with random per-keystroke delay (40-160ms) and micro-pauses."""
    locator = page.locator(selector)
    await locator.click()
    await asyncio.sleep(random.uniform(0.3, 0.7))
    for char in text:
        await locator.press_sequentially(char, delay=random.randint(40, 160))
        if random.random() < 0.05:
            await asyncio.sleep(random.uniform(0.4, 1.2))


async def human_type_keyboard(page, text: str):
    """Type into currently focused element via keyboard (for contenteditable)."""
    for char in text:
        if char == "\n":
            await page.keyboard.press("Enter")
        else:
            await page.keyboard.type(char, delay=random.randint(40, 160))
        if random.random() < 0.04:
            await asyncio.sleep(random.uniform(0.3, 1.0))


async def human_click(page, selector: str):
    """Hover then click with small delay."""
    loc = page.locator(selector).first
    await loc.hover()
    await asyncio.sleep(random.uniform(0.1, 0.35))
    await loc.click()


async def random_scroll(page, times: int = None):
    """Scroll like a human browsing."""
    for _ in range(times or random.randint(1, 3)):
        dist = random.randint(200, 550) * random.choice([1, 1, 1, -1])
        await page.mouse.wheel(0, dist)
        await asyncio.sleep(random.uniform(0.6, 1.8))


async def human_delay(lo: float = 2.0, hi: float = 5.0):
    await asyncio.sleep(random.uniform(lo, hi))


async def browse_feed(page, seconds: float = None):
    """Simulate casual feed browsing for warm-up / cool-down."""
    seconds = seconds or random.uniform(8, 25)
    end = asyncio.get_event_loop().time() + seconds
    while asyncio.get_event_loop().time() < end:
        r = random.random()
        if r < 0.6:
            await random_scroll(page, 1)
        elif r < 0.85:
            await asyncio.sleep(random.uniform(2, 4))
        else:
            posts = page.locator(".feed-shared-update-v2")
            cnt = await posts.count()
            if cnt > 0:
                try:
                    await posts.nth(random.randint(0, min(cnt - 1, 5))).hover(timeout=2000)
                    await asyncio.sleep(random.uniform(1, 3))
                except Exception:
                    pass
