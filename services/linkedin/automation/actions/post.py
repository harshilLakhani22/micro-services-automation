"""
LinkedIn post creation with human-like behavior.
Uses ?shareActive=true URL param to open composer (works on all account types).
"""

import asyncio
import logging
import random

from utils.human import human_click, human_delay, human_type_keyboard, browse_feed
from pathlib import Path

logger = logging.getLogger(__name__)


async def create_post(page, content: str, image_path: str = None) -> dict:
    """
    Create a LinkedIn post with warm-up, human typing, and cool-down.
    Returns: {"ok": True/False, "error": "..." if failed}
    """
    try:
        # --- WARM UP: browse feed naturally ---
        if "/feed" not in page.url:
            await page.goto("https://www.linkedin.com/feed/", wait_until="domcontentloaded")
            await human_delay(3, 5)

        logger.info("Warm-up: browsing feed")
        await browse_feed(page, random.uniform(5, 12))

        # --- Open post composer via URL param ---
        logger.info("Opening post composer")
        await page.goto("https://www.linkedin.com/feed/?shareActive=true", wait_until="domcontentloaded")
        await human_delay(2, 3)

        # --- Click the editor ---
        editor = page.locator(".ql-editor").first
        try:
            await editor.wait_for(state="visible", timeout=5000)
        except Exception:
            return {"ok": False, "error": "Post editor (.ql-editor) not found"}

        await editor.click()
        await human_delay(0.4, 0.8)

        # --- Type content with human delays ---
        logger.info("Typing post (%d chars)", len(content))
        await human_type_keyboard(page, content)
        await human_delay(1, 2)

        # --- Attach image if provided ---
        if image_path and Path(image_path).exists():
            logger.info("Attaching image: %s", image_path)
            try:
                for btn_sel in [
                    "button[aria-label='Add a photo']",
                    "button[aria-label='Add media']",
                ]:
                    try:
                        btn = page.locator(btn_sel).first
                        if await btn.is_visible(timeout=2000):
                            await human_click(page, btn_sel)
                            break
                    except Exception:
                        continue
                await human_delay(1, 2)
                file_input = page.locator("input[type='file']").first
                await file_input.set_input_files(image_path)
                await human_delay(3, 6)
            except Exception as e:
                logger.warning("Image attach failed: %s", e)

        # --- "Review" pause ---
        await human_delay(2, 4)

        # --- Click Post button ---
        logger.info("Clicking Post button")
        posted = False
        for sel in [
            "button.share-actions__primary-action",
            "button:has-text('Post')",
        ]:
            try:
                btn = page.locator(sel).first
                if await btn.is_visible(timeout=3000):
                    if await btn.get_attribute("disabled"):
                        continue
                    await human_click(page, sel)
                    posted = True
                    break
            except Exception:
                continue

        if not posted:
            return {"ok": False, "error": "Could not click Post button"}

        await human_delay(3, 5)
        logger.info("Post published!")

        # --- COOL DOWN: browse feed ---
        await browse_feed(page, random.uniform(8, 15))

        return {"ok": True}

    except Exception as e:
        logger.exception("Post creation failed")
        return {"ok": False, "error": str(e)}
