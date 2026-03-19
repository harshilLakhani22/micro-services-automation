#!/usr/bin/env python3
"""
LinkedIn Automation Worker
Communicates with TypeScript via JSON over stdin/stdout.

Protocol:
  IN:  {"id": "uuid", "action": "...", "payload": {...}}
  OUT: {"id": "uuid", "ok": true/false, "data": {...}, "error": "..."}

Actions:
  - init: Start browser + login
  - post: Create a LinkedIn post
  - search: Search candidates by keyword
  - scrape_profile: Scrape a single profile
  - connect: Send connection request
  - message: Send DM to connected profile
  - login_test: Verify login with screenshot
  - close: Shut down browser
"""

import asyncio
import json
import logging
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from browser import LinkedInBrowser
from actions.post import create_post
from actions.search import search_candidates, scrape_profile
from actions.connect import send_connection_request, send_message

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    stream=sys.stderr,
)
logger = logging.getLogger("worker")

browser: LinkedInBrowser = None


def send(msg: dict):
    sys.stdout.write(json.dumps(msg) + "\n")
    sys.stdout.flush()


async def handle(cmd: dict):
    global browser
    msg_id = cmd.get("id", "?")
    action = cmd.get("action")
    payload = cmd.get("payload", {})

    try:
        # ---- INIT ----
        if action == "init":
            browser = LinkedInBrowser(
                email=payload["email"],
                password=payload["password"],
                proxy=payload.get("proxy"),
                headless=payload.get("headless", False),
            )
            await browser.start()
            send({"id": msg_id, "ok": True})

        # ---- POST ----
        elif action == "post":
            _require_browser(msg_id)
            await browser.refresh_session()
            result = await create_post(
                browser.page,
                content=payload["content"],
                image_path=payload.get("imagePath"),
            )
            send({"id": msg_id, **result})

        # ---- SEARCH ----
        elif action == "search":
            _require_browser(msg_id)
            await browser.refresh_session()
            results = await search_candidates(
                browser.page,
                keyword=payload["keyword"],
                max_pages=payload.get("maxPages", 3),
            )
            send({"id": msg_id, "ok": True, "data": {"profiles": results, "count": len(results)}})

        # ---- SCRAPE PROFILE ----
        elif action == "scrape_profile":
            _require_browser(msg_id)
            await browser.refresh_session()
            profile = await scrape_profile(browser.page, payload["profileUrl"])
            send({"id": msg_id, "ok": True, "data": {"profile": profile}})

        # ---- CONNECT ----
        elif action == "connect":
            _require_browser(msg_id)
            await browser.refresh_session()
            result = await send_connection_request(
                browser.page,
                profile_url=payload["profileUrl"],
                note=payload.get("note"),
            )
            send({"id": msg_id, **result})

        # ---- MESSAGE ----
        elif action == "message":
            _require_browser(msg_id)
            await browser.refresh_session()
            result = await send_message(
                browser.page,
                profile_url=payload["profileUrl"],
                message=payload["message"],
            )
            send({"id": msg_id, **result})

        # ---- LOGIN TEST ----
        elif action == "login_test":
            _require_browser(msg_id)
            ss_path = os.path.join(os.path.dirname(__file__), "data", "login_test.png")
            os.makedirs(os.path.dirname(ss_path), exist_ok=True)
            await browser.page.screenshot(path=ss_path)
            send({"id": msg_id, "ok": True, "data": {"screenshot": ss_path}})

        # ---- CLOSE ----
        elif action == "close":
            if browser:
                await browser.close()
                browser = None
            send({"id": msg_id, "ok": True})

        else:
            send({"id": msg_id, "ok": False, "error": f"Unknown action: {action}"})

    except _BrowserRequired:
        pass  # already sent error
    except Exception as e:
        logger.exception("Error handling %s", action)
        send({"id": msg_id, "ok": False, "error": str(e)})


class _BrowserRequired(Exception):
    pass


def _require_browser(msg_id):
    if not browser:
        send({"id": msg_id, "ok": False, "error": "Browser not initialized. Send 'init' first."})
        raise _BrowserRequired()


async def main():
    logger.info("Worker started, waiting for commands...")
    send({"id": "_ready", "ok": True, "data": {"status": "ready"}})

    loop = asyncio.get_event_loop()
    reader = asyncio.StreamReader()
    protocol = asyncio.StreamReaderProtocol(reader)
    await loop.connect_read_pipe(lambda: protocol, sys.stdin)

    while True:
        line = await reader.readline()
        if not line:
            break
        line = line.decode().strip()
        if not line:
            continue
        try:
            cmd = json.loads(line)
        except json.JSONDecodeError as e:
            send({"id": "?", "ok": False, "error": f"Invalid JSON: {e}"})
            continue
        await handle(cmd)

    if browser:
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
