#!/usr/bin/env python3
"""Copy the What's New snapshot (news.json) into the Foundry news page as static HTML.

microsoft/msp/index.html shows Microsoft Foundry blog posts in a What's New panel that
script.js fills from microsoft/msp/news.json at runtime. Readers without JavaScript (agents,
crawlers, build-search-index.py, build-md-twins.py) never see that list, so this script writes
the same items into the page between the news-snapshot markers. With JavaScript on, the page
hides this copy and the panel works as before.

news.json is updated outside this repo, so CI runs this before the search index and the
Markdown twins; the static list then always matches the snapshot that ships. It rewrites only
the marked block and is safe to run locally.

Usage: python tools/build-news-snapshot.py [--check]   (--check: exit 1 if the page is stale)
"""

import argparse
import html
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "microsoft" / "msp" / "index.html"
SNAPSHOT = ROOT / "microsoft" / "msp" / "news.json"
DEFAULT_FEED = "https://devblogs.microsoft.com/foundry/feed/"
MAX_ITEMS = 8                      # script.js shows at most 8 posts
START = "<!-- news-snapshot:start"
END = "<!-- news-snapshot:end -->"
BLOCK = re.compile(re.escape(START) + r".*?" + re.escape(END), re.S)
INDENT = " " * 8


def esc(text):
    """Snapshot text may hold HTML entities (script.js decodes them too); escape it once."""
    return html.escape(html.unescape(str(text or "")).strip())


def day(value):
    """'2026-03-06T15:08:31' -> (date(2026, 3, 6), 'Mar 6, 2026'), the label script.js shows in en-US."""
    try:
        d = date.fromisoformat(str(value)[:10])
    except ValueError:
        return None, None
    return d, f"{d:%b} {d.day}, {d.year}"


def render(snapshot):
    feed = snapshot.get("source") or DEFAULT_FEED
    items = [i for i in snapshot.get("items", []) if i.get("title") and i.get("link")][:MAX_ITEMS]
    gen_date, gen_label = day(snapshot.get("generatedAt", ""))
    lines = [
        f"{START} (written by tools/build-news-snapshot.py from news.json; edit news.json, not this block) -->",
        '<section class="news-static" id="whats-new" aria-labelledby="whats-new-title">',
        '    <p class="detail-kicker">Microsoft Foundry Blog</p>',
        '    <h2 id="whats-new-title">What\'s New</h2>',
        f'    <p class="news-summary">Latest updates from the <a href="{esc(feed)}">Microsoft Foundry RSS feed</a>.</p>',
    ]
    if gen_date:
        lines.append(f'    <p class="news-status">Snapshot as of <time datetime="{gen_date.isoformat()}">{gen_label}</time></p>')
    lines.append('    <div class="news-list">')
    for item in items:
        d, label = day(item.get("date", ""))
        when = f'<time class="news-item-date" datetime="{d.isoformat()}">{esc(item.get("dateLabel") or label)}</time>' if d else ""
        lines += [
            '        <article class="news-item">',
            '            <div class="news-item-header">',
            f'                <h3 class="news-item-title">{esc(item["title"])}</h3>',
        ]
        if when:
            lines.append(f"                {when}")
        lines.append("            </div>")
        if item.get("summary"):
            lines.append(f"            <p>{esc(item['summary'])}</p>")
        lines += [
            f'            <a class="news-item-link" href="{esc(item["link"])}" target="_blank" rel="noreferrer noopener">Read article</a>',
            "        </article>",
        ]
    lines += ["    </div>", "</section>", END]
    return lines


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="report whether the page is stale; write nothing")
    args = ap.parse_args()

    snapshot = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    with open(PAGE, encoding="utf-8", newline="") as fh:
        raw = fh.read()                    # newline="" keeps the page's CRLF line endings
    eol = "\r\n" if "\r\n" in raw else "\n"
    if not BLOCK.search(raw):
        sys.exit(f"{PAGE.relative_to(ROOT)}: no {START} ... {END} block to fill")

    block = (eol + INDENT).join(render(snapshot))
    new = BLOCK.sub(lambda _: block, raw, count=1)
    page = PAGE.relative_to(ROOT).as_posix()
    if new == raw:
        print(f"News snapshot: {page} is up to date ({len(snapshot.get('items', []))} items)")
        return
    if args.check:
        sys.exit(f"News snapshot: {page} is stale; run python tools/build-news-snapshot.py")
    with open(PAGE, "w", encoding="utf-8", newline="") as fh:
        fh.write(new)
    print(f"News snapshot: wrote {min(len(snapshot.get('items', [])), MAX_ITEMS)} items into {page}")


if __name__ == "__main__":
    main()
