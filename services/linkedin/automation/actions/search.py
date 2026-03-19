"""
LinkedIn candidate search + profile scraping with human-like behavior.
Uses selectors verified against current LinkedIn DOM (March 2026).
"""

import asyncio
import logging
import random
import re
from typing import List, Optional

from utils.human import human_click, human_delay, random_scroll

logger = logging.getLogger(__name__)


async def search_candidates(page, keyword: str, max_pages: int = 3) -> List[dict]:
    """
    Search LinkedIn People and collect profile data.
    Returns list of: {"profileUrl", "name", "headline", "location"}
    """
    results = []
    seen_ids = set()

    try:
        search_url = f"https://www.linkedin.com/search/results/people/?keywords={keyword}&origin=SWITCH_SEARCH_VERTICAL"
        logger.info("Searching: %s (max %d pages)", keyword, max_pages)
        await page.goto(search_url, wait_until="domcontentloaded")
        await human_delay(4, 6)

        for page_num in range(1, max_pages + 1):
            logger.info("Scraping search page %d/%d", page_num, max_pages)

            # Scroll to load all results
            for _ in range(5):
                await page.mouse.wheel(0, random.randint(350, 550))
                await asyncio.sleep(random.uniform(0.8, 1.5))

            # Extract all profile links
            links = await page.locator('a[href*="/in/"]').all()
            logger.info("Found %d /in/ links on page %d", len(links), page_num)

            for link in links:
                try:
                    href = await link.get_attribute("href")
                    if not href:
                        continue
                    match = re.search(r"/in/([^/?]+)", href)
                    if not match or match.group(1) in seen_ids:
                        continue

                    profile_id = match.group(1)
                    seen_ids.add(profile_id)

                    # Get name + headline from link text
                    text = (await link.inner_text()).strip()
                    lines = [l.strip() for l in text.split("\n") if l.strip()]

                    name = lines[0] if lines else None
                    # Filter out non-name entries
                    if not name or len(name) < 2 or name.startswith("View"):
                        continue

                    headline = None
                    location = None

                    # Try to get more info from parent container
                    try:
                        # Go up to the search result item
                        container = link.locator("xpath=./ancestor::*[contains(@class,'entity') or contains(@class,'result') or self::li][1]")
                        if await container.count() > 0:
                            container_text = (await container.inner_text()).strip()
                            parts = [l.strip() for l in container_text.split("\n") if l.strip()]
                            # Typically: name, degree, headline, location, ...
                            for part in parts[1:]:
                                if part.startswith("•") or part in ("1st", "2nd", "3rd", "3rd+"):
                                    continue
                                if not headline and len(part) > 5:
                                    headline = part
                                elif headline and not location and len(part) > 2:
                                    location = part
                                    break
                    except Exception:
                        pass

                    results.append({
                        "profileUrl": f"https://www.linkedin.com/in/{profile_id}/",
                        "name": name,
                        "headline": headline,
                        "location": location,
                    })
                except Exception as e:
                    logger.debug("Link extraction failed: %s", e)
                    continue

            # Next page
            if page_num < max_pages:
                has_next = await _go_next_page(page)
                if not has_next:
                    break
                await human_delay(3, 5)

        logger.info("Search complete: %d profiles found", len(results))
        return results

    except Exception as e:
        logger.exception("Search failed")
        return results


async def _go_next_page(page) -> bool:
    """Click next page button."""
    try:
        next_btn = page.locator("button[aria-label='Next']").first
        if await next_btn.is_visible(timeout=3000):
            if await next_btn.get_attribute("disabled"):
                return False
            await human_click(page, "button[aria-label='Next']")
            await human_delay(3, 5)
            return True
    except Exception:
        pass
    return False


async def scrape_profile(page, profile_url: str) -> dict:
    """Navigate to a profile and extract detailed information."""
    logger.info("Scraping profile: %s", profile_url)

    try:
        await page.goto(profile_url, wait_until="domcontentloaded")
        await human_delay(3, 5)

        # Scroll to load lazy sections
        for _ in range(4):
            await page.mouse.wheel(0, random.randint(400, 600))
            await asyncio.sleep(random.uniform(1, 2))

        profile = {
            "profileUrl": profile_url,
            "name": None,
            "headline": None,
            "location": None,
            "about": None,
            "experience": [],
            "education": [],
            "skills": [],
        }

        # Name
        for sel in ["h1", "h1.text-heading-xlarge"]:
            try:
                el = page.locator(sel).first
                if await el.is_visible(timeout=2000):
                    profile["name"] = (await el.inner_text()).strip()
                    break
            except Exception:
                continue

        # Headline
        for sel in [".text-body-medium.break-words", "div.text-body-medium"]:
            try:
                el = page.locator(sel).first
                if await el.is_visible(timeout=2000):
                    profile["headline"] = (await el.inner_text()).strip()
                    break
            except Exception:
                continue

        # Location
        for sel in [".text-body-small.inline.t-black--light.break-words", "span.text-body-small"]:
            try:
                el = page.locator(sel).first
                if await el.is_visible(timeout=2000):
                    text = (await el.inner_text()).strip()
                    if text and len(text) > 2:
                        profile["location"] = text
                        break
            except Exception:
                continue

        # About
        try:
            about_section = page.locator("#about").first
            if await about_section.is_visible(timeout=2000):
                about_container = about_section.locator("xpath=./ancestor::section[1]")
                spans = about_container.locator("span[aria-hidden='true']")
                count = await spans.count()
                for i in range(count):
                    text = (await spans.nth(i).inner_text()).strip()
                    if len(text) > 50:
                        profile["about"] = text
                        break
        except Exception:
            pass

        # Experience
        try:
            exp_section = page.locator("#experience").first
            if await exp_section.is_visible(timeout=2000):
                exp_container = exp_section.locator("xpath=./ancestor::section[1]")
                items = exp_container.locator("li.artdeco-list__item, li[class*='pvs-list__paged-list-item'], ul > li")
                count = await items.count()
                for i in range(min(count, 8)):
                    item = items.nth(i)
                    spans = item.locator("span[aria-hidden='true']")
                    span_texts = []
                    sc = await spans.count()
                    for j in range(min(sc, 5)):
                        t = (await spans.nth(j).inner_text()).strip()
                        if t:
                            span_texts.append(t)
                    if span_texts:
                        exp = {"role": span_texts[0]}
                        exp["company"] = span_texts[1] if len(span_texts) > 1 else None
                        exp["duration"] = span_texts[2] if len(span_texts) > 2 else None
                        profile["experience"].append(exp)
        except Exception:
            pass

        # Education
        try:
            edu_section = page.locator("#education").first
            if await edu_section.is_visible(timeout=2000):
                edu_container = edu_section.locator("xpath=./ancestor::section[1]")
                items = edu_container.locator("li.artdeco-list__item, li[class*='pvs-list__paged-list-item'], ul > li")
                count = await items.count()
                for i in range(min(count, 5)):
                    item = items.nth(i)
                    spans = item.locator("span[aria-hidden='true']")
                    span_texts = []
                    sc = await spans.count()
                    for j in range(min(sc, 4)):
                        t = (await spans.nth(j).inner_text()).strip()
                        if t:
                            span_texts.append(t)
                    if span_texts:
                        edu = {"institution": span_texts[0]}
                        edu["degree"] = span_texts[1] if len(span_texts) > 1 else None
                        edu["year"] = span_texts[2] if len(span_texts) > 2 else None
                        profile["education"].append(edu)
        except Exception:
            pass

        logger.info("Scraped: %s — %s", profile["name"], profile["headline"])
        return profile

    except Exception as e:
        logger.exception("Profile scrape failed: %s", profile_url)
        return {"profileUrl": profile_url, "error": str(e)}
