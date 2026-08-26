#!/usr/bin/env python3
"""Render the ZR link-preview card to public/assets/og-zr.png.

Social scrapers cannot run our WebGL hero, so the card is a static file.
It is generated rather than hand-drawn so it stays in the site's own type
and palette: the page is loaded against the running dev server so the
self-hosted Archivo is the same file the site ships.

    python3 tools/serve.py &        # anything serving public/ on :8099
    python3 tools/make_og.py
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT  = os.path.join(ROOT, 'public', 'assets', 'og-zr.png')
BASE = os.environ.get('OG_BASE', 'http://localhost:8099/')
CHROME = os.environ.get('CHROME', '/opt/pw-browsers/chromium')

CARD = '''<base href="%s">
<link rel="stylesheet" href="/fonts.css">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:1200px;height:630px;background:#0a0e1d;overflow:hidden;
       font-family:'Archivo',Helvetica,Arial,sans-serif;color:#edeff6}
  /* Centred, because previews are cropped toward the middle on some
     clients and square on others. */
  .card{width:100%%;height:100%%;display:flex;flex-direction:column;
        align-items:center;justify-content:center;
        background:radial-gradient(940px 660px at 50%% 118%%,#35284e 0%%,#1b2244 44%%,#0a0e1d 100%%)}
  .mark{display:flex;align-items:flex-start;gap:22px}
  .zr{font-size:268px;font-weight:700;letter-spacing:-0.055em;line-height:0.78}
  /* the amber dot rides the mark, as it does in the favicon */
  .dot{width:46px;height:46px;border-radius:50%%;background:#ff9e64;margin-top:14px}
  .rule{width:120px;height:2px;background:rgba(237,239,246,0.28);margin:44px 0 28px}
  .name{font-size:38px;font-weight:600;letter-spacing:-0.02em}
  .role{font-family:'Space Mono',monospace;font-size:18px;letter-spacing:0.17em;
        text-transform:uppercase;color:#99a2bc;margin-top:14px}
</style>
<div class="card">
  <div class="mark"><div class="zr">ZR</div><span class="dot"></span></div>
  <div class="rule"></div>
  <div class="name">Zachary Rosen</div>
  <div class="role">Designer &middot; Maker &middot; Engineer</div>
</div>''' % BASE


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={'width': 1200, 'height': 630},
                                      device_scale_factor=1)
        await page.set_content(CARD, wait_until='networkidle')
        await page.evaluate("document.fonts.ready")
        await page.wait_for_timeout(400)
        await page.screenshot(path=OUT)
        await browser.close()
    print('wrote %s (%.0f KB)' % (OUT, os.path.getsize(OUT) / 1024))

asyncio.run(main())
