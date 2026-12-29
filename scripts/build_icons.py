"""Render design/*.svg to extension/icons. Usage: uv run --with playwright python scripts/build_icons.py"""
import pathlib
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", args=["--disable-gpu"])
    for size in (16, 32, 48, 128):
        svg = (root / "design" / ("icon-small.svg" if size == 16 else "icon.svg")).read_text()
        page = browser.new_page(viewport={"width": size, "height": size})
        page.set_content(f"<style>body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{svg}")
        page.screenshot(path=root / f"extension/icons/{size}.png", omit_background=True)
    browser.close()
