#!/usr/bin/env python3
"""Render public HTML from docs/base-page.html and _pages/*.html.in."""
import argparse
import hashlib
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parent
SOURCES = ROOT / "_pages"
TEMPLATE = ROOT / "docs/base-page.html"
BASE_SLOT = re.compile(r"^[ \t]*<!-- base:([a-z-]+) -->\n(.*?)^[ \t]*<!-- /base:\1 -->\n", re.S | re.M)
PAGE = re.compile(r"\s*<head>(.*?)</head>\s*<body([^>]*)>(.*?)</body>\s*", re.S)
HEADER_MARKER = "<!-- site:header -->"
FOOTER_MARKER = "<!-- site:footer -->"
SITE_LINK = re.compile(r'<a\b([^>]*?)href="/([^"?#]+\.html)(#[^"]*)?"')


def version_frame(template, slots):
    """Keep links and frame assets on one release even with cached HTML."""
    digest = hashlib.sha256(template.encode())
    for asset in ("css/site-frame.css", "js/site-frame.js"):
        digest.update((ROOT / asset).read_bytes())
    version = digest.hexdigest()[:10]
    slots["frame"] = re.sub(r'(site-frame\.(?:js|css))"', rf'\1?v={version}"', slots["frame"])
    for slot in ("header", "footer"):
        slots[slot] = SITE_LINK.sub(rf'<a\1href="/\2?ax-nav={version}\3"', slots[slot])


def render_page(source, template, defaults):
    page = PAGE.fullmatch(source.read_text())
    if not page:
        raise ValueError(f"{source.relative_to(ROOT)} must contain a head and a body")

    head, body_attributes, body = page.groups()
    relative_source = source.relative_to(SOURCES)
    page_path = relative_source.with_suffix("").as_posix()
    parent = re.search(r'\bdata-nav-section="([^"]+)"', body_attributes)
    active = parent[1] if parent else page_path
    current = "location" if parent else "page"
    # A page with a base tag (the Gazette preview) already sets the site root.
    prefix = "" if re.search(r"<base\b", head, re.I) else "../" * (len(relative_source.parts) - 1)
    defaults = {
        label: re.sub(r'\b(href|src)="/(?![/#"])', rf'\1="{prefix}', content)
        for label, content in defaults.items()
    }
    # Mark the active item before the first paint. The brand also links home.
    # Home always points to the site root, without a filename or cache key.
    active_href = "/" if active == "index.html" else f"{prefix}{active}?"
    active_link = f'class="nav__a" href="{active_href}'
    if parent and active_link not in defaults["header"]:
        raise ValueError(f"{relative_source}: unknown navigation section {active}")
    defaults["header"] = defaults["header"].replace(
        active_link, f'aria-current="{current}" {active_link}'
    )
    if HEADER_MARKER in body or FOOTER_MARKER in body:
        if body.count(HEADER_MARKER) != 1 or body.count(FOOTER_MARKER) != 1:
            raise ValueError(f"{source.relative_to(ROOT)} must use each site marker once")
        before_header, rest = body.split(HEADER_MARKER)
        if FOOTER_MARKER not in rest:
            raise ValueError(f"{source.relative_to(ROOT)} must place the header before the footer")
        content, after_footer = rest.split(FOOTER_MARKER)
    else:
        before_header, content, after_footer = "", body, defaults["after-footer"]

    slots = dict(defaults)
    slots.update({
        "head": "",
        "metadata": head.replace("<!-- site:head -->", defaults["head"]),
        "before-header": before_header,
        "content": content,
        "after-footer": after_footer,
    })
    def fill_slot(match):
        content = re.sub(r"\A(?:[ \t]*\n)+|(?:\n[ \t]*)+\Z", "", slots[match[1]])
        return content + "\n" if content.strip() else ""

    output = BASE_SLOT.sub(fill_slot, template)
    output = output.replace("<body>", f"<body{body_attributes}>", 1)
    for element_id in ("nav", "navLinks", "company"):
        if output.count(f'id="{element_id}"') != 1:
            raise ValueError(f"{relative_source}: expected exactly one #{element_id}")
    banner = f"<!-- Generated from _pages/{relative_source.as_posix()} and docs/base-page.html. -->"
    return output.replace("<!doctype html>", "<!doctype html>\n" + banner, 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check that generated pages are current")
    args = parser.parse_args()
    template = TEMPLATE.read_text()
    defaults = dict(BASE_SLOT.findall(template))
    required = {"head", "metadata", "frame", "before-header", "header", "content", "footer", "after-footer"}
    if defaults.keys() != required or len(BASE_SLOT.findall(template)) != len(required):
        parser.exit(1, "Base page must define each page slot exactly once.\n")

    version_frame(template, defaults)
    try:
        pages = {
            ROOT / source.relative_to(SOURCES).with_suffix(""): render_page(source, template, defaults)
            for source in sorted(SOURCES.rglob("*.html.in"))
        }
    except ValueError as error:
        parser.exit(1, f"{error}\n")

    stale = [path for path, content in pages.items() if not path.exists() or path.read_text() != content]
    if args.check and stale:
        parser.exit(1, "Rebuild these pages:\n" + "\n".join(str(path.relative_to(ROOT)) for path in stale) + "\n")
    if not args.check:
        for path in stale:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(pages[path])
    print(f"{'Checked' if args.check else 'Rendered'} {len(pages)} pages from {TEMPLATE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
