#!/usr/bin/env python3
"""Build the site catalog: one record per page, the source of truth for agents and the home page.

Runs in CI after build-search-index.py (it reads search-index.json) and before Jekyll.
For every indexed page it adds:
  - kind      what the page is (perspective, primer, pattern, math model, briefing, ...)
  - published first commit date of the page's source file (follows renames)
  - updated   last commit date of the source file
  - md        URL of the page's Markdown twin, when one exists next to it

Writes (all generated, all gitignored):
  _data/catalog.json   for Liquid: stats, section counts, recently added, all items
  catalog.json         public, for agents: every page with kind, summary, dates, Markdown twin
  sitemap.xml          every page with <lastmod>
  feed.xml             Atom feed of the most recently added pages

Usage: python tools/build-catalog.py
Needs full git history for real dates (actions/checkout with fetch-depth: 0). Without git,
it falls back to file modification times.
"""

import importlib.util
import json
import subprocess
import sys
from datetime import date, datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://vikasgoyal.github.io"
RECENT_COUNT = 6
FEED_COUNT = 30

# Reuse the search index's URL -> source file mapping so both tools agree on every page.
_spec = importlib.util.spec_from_file_location("search_index", ROOT / "tools" / "build-search-index.py")
search_index = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(search_index)

SECTION_LABELS = {
    "agentic": "Agentic AI",
    "industries": "Industries AI",
    "showcase": "Showcase",
    "ecp": "Career Guidance",
    "genai": "Generative AI",
    "startups": "Startups",
    "microsoft": "Microsoft",
    "general": "General",
    "books": "Books",
}
SECTION_BLURBS = {
    "agentic": "Architecture, patterns, evals, governance",
    "industries": "Legal, retail, healthcare, tax, startups",
    "showcase": "Interactive experiments with time and place",
    "ecp": "Judgment, trust and craft for early careers",
    "genai": "Foundations and adoption",
    "startups": "Founders, funding and mentorship",
}
# Sections shown on the home page, in order.
HOME_SECTIONS = ["agentic", "industries", "showcase", "ecp", "genai", "startups"]
# Never listed as "recently added" or counted as library content.
HIDDEN_SECTIONS = {"home", "lol", "blog"}
NOT_PATTERNS = {"template", "for-agents", "agents"}

# Explicit kinds win over the rules in kind_for(). Key: canonical URL path.
KIND_OVERRIDES = {
    "/agentic/agenticai.html": "Overview",
    "/agentic/refarchagentic.html": "Architecture",
    "/agentic/refarchmas.html": "Architecture",
    "/agentic/agenticai-types.html": "Framework",
    "/agentic/tools/claude-agent-sdk-patterns.html": "Patterns",
}


# --- Dates from git -----------------------------------------------------------------------

def git_dates():
    """Map repo-relative path -> (first_commit_date, last_commit_date), following renames."""
    try:
        log = subprocess.run(
            ["git", "log", "--format=@%cs", "--name-status", "-M"],
            cwd=ROOT, capture_output=True, text=True, check=True, encoding="utf-8",
        ).stdout
    except (OSError, subprocess.CalledProcessError):
        return {}
    alias = {}    # path as it was in an older commit -> path today
    dates = {}    # path today -> [first, last]
    day = None
    for line in log.splitlines():       # newest commit first
        if line.startswith("@"):
            day = line[1:]
            continue
        parts = line.split("\t")
        if len(parts) < 2:
            continue
        status, paths = parts[0], parts[1:]
        if status.startswith("R") and len(paths) == 2:
            old, new = paths
            current = alias.get(new, new)
            alias[old] = current
            path = current
        else:
            path = alias.get(paths[-1], paths[-1])
            if status == "D":
                continue
        first_last = dates.setdefault(path, [day, day])
        first_last[0] = day             # keeps moving back in time
    return dates


def file_date(path):
    return datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).date().isoformat()


# --- Page classification -------------------------------------------------------------------

def kind_for(url, title, hand_twin):
    if url in KIND_OVERRIDES:
        return KIND_OVERRIDES[url]
    parts = url.strip("/").split("/")
    t = title.lower()
    if url.startswith("/agentic/patterns/math/"):
        return "Collection" if url == "/agentic/patterns/math/" else "Math model"
    if url.startswith("/agentic/patterns/"):
        if url == "/agentic/patterns/":
            return "Collection"
        return "Page" if parts[-1] in NOT_PATTERNS else "Pattern"
    if url.endswith("/") and len(parts) <= 1:
        return "Hub"
    if parts[0] == "showcase":
        return "Showcase"
    if parts[0] == "industries":
        return "Briefing"
    if parts[0] == "events":
        return "Event notes"
    if any(w in t for w in ("primer", "understanding ")):
        return "Primer"
    if any(w in t for w in ("guide", "explained")):
        return "Guide"
    if hand_twin and parts[0] == "agentic":
        return "Perspective"
    if "/events/" in url:
        return "Event notes"
    return "Article"


GENERATED_MARK = "<!-- generated by tools/build-md-twins.py -->"


def md_twin(source):
    """(twin url or None, True if the twin was written by hand rather than generated)."""
    if source is None or source.suffix != ".html":
        return None, False
    twin = source.with_suffix(".md")
    if twin.is_file():
        hand = GENERATED_MARK not in twin.read_text(encoding="utf-8", errors="replace")
        return "/" + twin.relative_to(ROOT).as_posix(), hand
    return None, False


def clean_summary(text, limit=220):
    text = " ".join((text or "").split())
    if len(text) <= limit:
        return text
    cut = text.rfind(" ", 0, limit)
    return text[: cut if cut > limit * 0.6 else limit].rstrip(",;:") + "…"


# --- Outputs -------------------------------------------------------------------------------

def write_sitemap(items):
    rows = [f"  <url><loc>{escape(SITE + i['url'])}</loc><lastmod>{i['updated']}</lastmod></url>" for i in items]
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n")
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8")


def write_feed(items, updated):
    entries = []
    for i in items[:FEED_COUNT]:
        entries.append(
            "  <entry>\n"
            f"    <title>{escape(i['title'])}</title>\n"
            f"    <link href=\"{escape(SITE + i['url'])}\"/>\n"
            f"    <id>{escape(SITE + i['url'])}</id>\n"
            f"    <published>{i['published']}T00:00:00Z</published>\n"
            f"    <updated>{i['updated']}T00:00:00Z</updated>\n"
            f"    <category term=\"{escape(i['kind'])}\"/>\n"
            f"    <summary>{escape(i['summary'])}</summary>\n"
            "  </entry>"
        )
    xml = ('<?xml version="1.0" encoding="utf-8"?>\n'
           '<feed xmlns="http://www.w3.org/2005/Atom">\n'
           "  <title>Vikas Goyal: recently added to the library</title>\n"
           f"  <link href=\"{SITE}/feed.xml\" rel=\"self\"/>\n"
           f"  <link href=\"{SITE}/\"/>\n"
           f"  <id>{SITE}/</id>\n"
           f"  <updated>{updated}T00:00:00Z</updated>\n"
           "  <author><name>Vikas Goyal</name></author>\n"
           + "\n".join(entries) + "\n</feed>\n")
    (ROOT / "feed.xml").write_text(xml, encoding="utf-8")


def main():
    index_path = ROOT / "search-index.json"
    if not index_path.is_file():
        sys.exit("search-index.json not found: run tools/build-search-index.py first")
    docs = json.loads(index_path.read_text(encoding="utf-8"))["docs"]
    dates = git_dates()
    if not dates:
        print("warning: no git history; using file modification times", file=sys.stderr)

    items = []
    for d in docs:
        url = d["u"]
        if d["s"] in HIDDEN_SECTIONS:
            continue
        if url.startswith("/agentic/patterns/") and url.count("/") == 4 and url not in ("/agentic/patterns/math/",):
            stem = url.strip("/").split("/")[-1]
            source = ROOT / "_patterns" / f"{stem}.md"
            source = source if source.is_file() else search_index.source_file(url)
        else:
            source = search_index.source_file(url)
        rel = source.relative_to(ROOT).as_posix() if source else None
        first, last = dates.get(rel, [None, None]) if rel else (None, None)
        if source and not last:
            first = last = file_date(source)
        md, hand_written = md_twin(source)
        title = d["t"]
        items.append({
            "url": url,
            "md": md,
            "title": title,
            "summary": clean_summary(d.get("d")),
            "kind": kind_for(url, title, hand_written),
            "section": d["s"],
            "published": first or date.today().isoformat(),
            "updated": last or date.today().isoformat(),
        })

    by_new = sorted(items, key=lambda i: (i["published"], i["updated"]), reverse=True)
    listable = [i for i in by_new if i["kind"] not in ("Pattern", "Math model", "Hub", "Collection", "Page")]
    updated = max(i["updated"] for i in items)

    counts = {}
    for i in items:
        counts[i["section"]] = counts.get(i["section"], 0) + 1
    stats = {
        "pages": len(items),
        "patterns": sum(1 for i in items if i["kind"] == "Pattern"),
        "math_models": sum(1 for i in items if i["kind"] == "Math model"),
        "briefings": sum(1 for i in items if i["kind"] == "Briefing"),
        "showcase": sum(1 for i in items if i["kind"] == "Showcase"),
    }
    sections = [{"id": s, "label": SECTION_LABELS[s], "blurb": SECTION_BLURBS.get(s, ""),
                 "count": counts.get(s, 0), "url": f"/{s}/"} for s in HOME_SECTIONS]

    data = {
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "updated": updated,
        "stats": stats,
        "sections": sections,
        "recent": listable[:RECENT_COUNT],
    }
    (ROOT / "_data").mkdir(exist_ok=True)
    (ROOT / "_data" / "catalog.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

    public = {
        "site": SITE,
        "name": "Vikas Goyal: Agentic AI Library",
        "author": {"name": "Vikas Goyal", "url": "https://www.linkedin.com/in/vikasgoyal/"},
        "description": "A working library for building with agentic AI: design patterns, the math behind "
                       "reliable agents, evals, governance, protocol primers and industry briefings.",
        "generated": data["generated"],
        "updated": updated,
        "stats": stats,
        "how_to_use": "Each item has a page URL; prefer its Markdown twin (md) when present. "
                      "Start at /llms.txt for a curated index.",
        "items": [{**i, "url": SITE + i["url"], "md": SITE + i["md"] if i["md"] else None} for i in by_new],
    }
    (ROOT / "catalog.json").write_text(json.dumps(public, ensure_ascii=False, indent=1), encoding="utf-8")

    write_sitemap(sorted(items, key=lambda i: i["url"]))
    write_feed(listable, updated)

    kinds = {}
    for i in items:
        kinds[i["kind"]] = kinds.get(i["kind"], 0) + 1
    print(f"Catalogued {len(items)} pages (updated {updated}): " +
          ", ".join(f"{k} {v}" for k, v in sorted(kinds.items(), key=lambda x: -x[1])))


if __name__ == "__main__":
    main()
