"""
LinkedIn connection request + messaging with human-like behavior.
"""

import asyncio
import logging
import random

from utils.human import human_click, human_delay, human_type_keyboard

logger = logging.getLogger(__name__)


async def send_connection_request(page, profile_url: str, note: str = None) -> dict:
    """
    Visit a profile and send a connection request with optional note.
    
    Returns: {"ok": True/False, "status": "sent"|"already_connected"|"pending"|"error", ...}
    """
    try:
        logger.info("Sending connection request: %s", profile_url)
        await page.goto(profile_url, wait_until="domcontentloaded")
        await human_delay(2, 4)

        # Check if already connected
        try:
            msg_btn = page.locator("button:has-text('Message')").first
            if await msg_btn.is_visible(timeout=2000):
                logger.info("Already connected with this person")
                return {"ok": True, "status": "already_connected"}
        except Exception:
            pass

        # Check if pending
        try:
            pending = page.locator("button:has-text('Pending')").first
            if await pending.is_visible(timeout=1000):
                logger.info("Connection request already pending")
                return {"ok": True, "status": "pending"}
        except Exception:
            pass

        # Find and click Connect button
        connect_clicked = False
        for sel in [
            "button:has-text('Connect')",
            "button[aria-label*='connect' i]",
            "button[aria-label*='Connect' i]",
        ]:
            try:
                btn = page.locator(sel).first
                if await btn.is_visible(timeout=2000):
                    await human_click(page, sel)
                    connect_clicked = True
                    break
            except Exception:
                continue

        # If Connect not visible, try More menu
        if not connect_clicked:
            try:
                more_btn = page.locator("button[aria-label='More actions']").first
                if await more_btn.is_visible(timeout=2000):
                    await human_click(page, "button[aria-label='More actions']")
                    await human_delay(0.5, 1)
                    connect_option = page.locator("[role='menuitem']:has-text('Connect')").first
                    if await connect_option.is_visible(timeout=2000):
                        await connect_option.click()
                        connect_clicked = True
            except Exception:
                pass

        if not connect_clicked:
            return {"ok": False, "status": "error", "error": "Connect button not found"}

        await human_delay(1, 2)

        # Handle the connection modal
        if note:
            # Click "Add a note"
            try:
                add_note_btn = page.locator("button:has-text('Add a note')").first
                if await add_note_btn.is_visible(timeout=3000):
                    await human_click(page, "button:has-text('Add a note')")
                    await human_delay(0.5, 1)

                    # Type the note
                    textarea = page.locator("textarea[name='message'], textarea#custom-message").first
                    await textarea.click()
                    await human_type_keyboard(page, note[:300])  # LinkedIn limit
                    await human_delay(1, 2)
            except Exception as e:
                logger.warning("Could not add note: %s", e)

        # Click Send
        send_clicked = False
        for sel in ["button:has-text('Send')", "button[aria-label='Send now']"]:
            try:
                btn = page.locator(sel).first
                if await btn.is_visible(timeout=3000):
                    await human_click(page, sel)
                    send_clicked = True
                    break
            except Exception:
                continue

        if not send_clicked:
            return {"ok": False, "status": "error", "error": "Send button not found"}

        await human_delay(2, 3)
        logger.info("Connection request sent!")
        return {"ok": True, "status": "sent"}

    except Exception as e:
        logger.exception("Connection request failed")
        return {"ok": False, "status": "error", "error": str(e)}


async def send_message(page, profile_url: str, message: str) -> dict:
    """
    Send a direct message to a connected profile.
    """
    try:
        logger.info("Sending message to: %s", profile_url)
        await page.goto(profile_url, wait_until="domcontentloaded")
        await human_delay(2, 4)

        # Click Message button
        try:
            msg_btn = page.locator("button:has-text('Message')").first
            if not await msg_btn.is_visible(timeout=3000):
                return {"ok": False, "error": "Not connected — Message button not found"}
            await human_click(page, "button:has-text('Message')")
        except Exception:
            return {"ok": False, "error": "Message button not found"}

        await human_delay(1.5, 3)

        # Type message in the messaging overlay
        try:
            msg_box = page.locator(".msg-form__contenteditable, [role='textbox']").first
            await msg_box.click()
            await human_delay(0.3, 0.6)
            await human_type_keyboard(page, message)
        except Exception as e:
            return {"ok": False, "error": f"Could not type message: {e}"}

        await human_delay(1, 2)

        # Click Send
        try:
            send_btn = page.locator("button.msg-form__send-button, button:has-text('Send')").first
            await human_click(page, "button.msg-form__send-button")
        except Exception:
            return {"ok": False, "error": "Send button not found"}

        await human_delay(2, 3)
        logger.info("Message sent!")
        return {"ok": True}

    except Exception as e:
        logger.exception("Message send failed")
        return {"ok": False, "error": str(e)}
