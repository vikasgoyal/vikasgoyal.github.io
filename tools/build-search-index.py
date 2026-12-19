#!/usr/bin/env python3
"""Build search-index.json for the site-wide search panel.

Reads sitemap.txt, maps each URL to its source file in this repo, and extracts:
  - title, meta description
  - section headings (h1-h3), with the anchor id to link to when one exists
  - main text, including markdown kept in hidden <textarea> elements
Pages are tagged with their top-level section (agentic, industries, showcase, ...).

sitemap.txt is a Jekyll template: the pattern-library URLs come from a Liquid loop over
the `patterns` collection. Those pages are read straight from _patterns/*.md, so this
script runs before Jekyll and needs no Ruby.

Usage: python tools/build-search-index.py [--out search-index.json] [--body-cap 1800]
Requires: PyYAML (pip install pyyaml)
"""

import argparse
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

import yaml

ROOT = Path(__file__).resolve().parent.parent
SITE_HOST = "vikasgoyal.github.io"
DEFAULT_BODY_CAP = 1200      # characters of body text kept per page
MAX_HEADINGS = 40            # headings kept per page

SECTION_LABELS = {
    "agentic": "Agentic AI",
    "industries": "Industries",
    "startups": "Startups",
    "ecp": "Career",
    "genai": "Generative AI",
    "general": "General",
    "blog": "Blog",
    "books": "Books",
    "showcase": "Showcase",
    "lol": "LOL",
    "home": "Home",
}

SKIP_TAGS = {"script", "style", "noscript", "template", "svg", "canvas", "iframe", "button", "select"}
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
             "param", "source", "track", "wbr"}
BLOCK_TAGS = {"p", "div", "section", "article", "main", "li", "ul", "ol", "table", "tr", "td",
              "th", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "figure",
              "figcaption", "dd", "dt", "br", "hr", "aside", "details", "summary"}
HEADING_TAGS = {"h1", "h2", "h3"}
# Site chrome some pages inline instead of loading header.html / footer.html.
CHROME_CLASSES = {"site-topbar", "site-bar", "site-foot", "site-footer", "site-shell-header",
                  "breadcrumb", "breadcrumbs", "crumbs", "skip-link", "toc"}
CHROME_IDS = {"header", "footer", "header-container", "footer-container"}


def slugify(text):
    """Same rule the textarea-rendered articles use for their H2 ids."""
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", text.strip().lower()))


def squash(text):
    return re.sub(r"\s+", " ", text).strip()


class TextBuilder:
    """Accumulates body text and records where each heading starts in it."""

    def __init__(self):
        self.parts = []
        self.length = 0
        self.headings = []   # [text, id or "", offset]

    def add(self, text):
        text = squash(text)
        if not text:
            return
        if self.parts:
            text = " " + text
        self.parts.append(text)
        self.length += len(text)

    def heading(self, text, anchor):
        text = squash(text)
        if not text:
            return
        self.headings.append([text, anchor or "", self.length + (1 if self.parts else 0)])
        self.add(text)

    def text(self):
        return "".join(self.parts)


HEADER_RE = re.compile(r"<header\b([^>]*)>(.*?)</header\s*>", re.S | re.I)
TEXTAREA_RE = re.compile(r"<textarea\b([^>]*)>(.*?)</textarea\s*>", re.S | re.I)


def markdown_into(md, out):
    """Feed rendered-in-browser markdown into the TextBuilder."""
    md = re.sub(r"```.*?```", " ", md, flags=re.S)          # code / mermaid blocks
    md = re.sub(r"<!--.*?-->", " ", md, flags=re.S)
    section_id = ""
    for line in md.splitlines():
        m = re.match(r"^(#{1,6})\s+(.*?)\s*#*\s*$", line)
        if m:
            text = strip_inline_md(m.group(2))
            level = len(m.group(1))
            if level <= 3:
                # The article renderers give H2s an id built with slugify(); H3s have no
                # id of their own, so they link to the H2 section that contains them.
                if level == 2:
                    section_id = slugify(text)
                out.heading(text, section_id if level >= 2 else "")
            else:
                out.add(text)
            continue
        line = re.sub(r"^\s*(?:[-*+]|\d+\.|>)\s+", "", line)
        if re.match(r"^\s*\|?\s*:?-{3,}", line):           # table rule
            continue
        out.add(strip_inline_md(line.replace("|", " ")))


def strip_inline_md(text):
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"(\*\*|__|\*|_|`|~~)", "", text)
    return html.unescape(text)


class PageParser(HTMLParser):
    def __init__(self, textareas):
        super().__init__(convert_charrefs=True)
        self.textareas = textareas
        self.out = TextBuilder()
        self.stack = []            # [tag, attrs, skip]
        self.title = ""
        self.description = ""
        self.og_title = ""
        self.in_title = False
        self.title_done = False
        self.heading = None        # [tag, anchor, [text parts]]

    def skipping(self):
        return bool(self.stack) and self.stack[-1][2]

    def inside(self, *tags):
        return any(e[0] in tags for e in self.stack)

    def handle_starttag(self, tag, attrs_list):
        attrs = {k: (v or "") for k, v in attrs_list}
        if tag == "meta":
            name = (attrs.get("name") or attrs.get("property") or "").lower()
            if name == "description" and not self.description:
                self.description = squash(attrs.get("content", ""))
            elif name == "og:title" and not self.og_title:
                self.og_title = squash(attrs.get("content", ""))
            return
        if tag == "x-textarea":
            if not self.skipping():
                hidden, raw = self.textareas[int(attrs["data-i"])]
                if hidden:
                    markdown_into(raw, self.out)
                else:
                    self.out.add(raw)
            return
        if tag in VOID_TAGS:
            if tag in ("br", "hr") and self.heading is None:
                self.out.add("")
            return
        if tag == "title" and not self.title_done and not self.inside("svg"):
            self.in_title = True

        el_id = attrs.get("id", "")
        skip = self.skipping() or (
            tag in SKIP_TAGS
            or tag in ("footer", "nav")
            or (tag == "header" and "data-chrome" in attrs and not self.inside("main", "article"))
            or el_id in CHROME_IDS
            or not CHROME_CLASSES.isdisjoint(attrs.get("class", "").split())
            or "hidden" in attrs
            or attrs.get("aria-hidden") == "true"
        )
        if self.heading is not None and tag in ("span", "small", "sup", "sub", "code", "a"):
            self.heading[2].append(" ")     # "<span>01</span>Why" -> "01 Why"
        self.stack.append([tag, attrs, skip])
        if tag in HEADING_TAGS and not skip and self.heading is None:
            anchor = el_id
            if not anchor:
                for t, a, _ in reversed(self.stack[:-1]):
                    if t == "section" and a.get("id"):
                        anchor = a["id"]
                        break
            self.heading = [tag, anchor, []]

    def handle_endtag(self, tag):
        if tag == "title" and self.in_title:
            self.in_title = False
            self.title_done = True     # later <title>s belong to inline SVGs, not the page
        if self.heading is not None and tag in ("span", "small", "sup", "sub", "code", "a"):
            self.heading[2].append(" ")
        if self.heading and tag == self.heading[0]:
            self.out.heading("".join(self.heading[2]), self.heading[1])
            self.heading = None
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.in_title:
            self.title += data
            return
        if self.skipping():
            return
        if self.heading is not None:
            self.heading[2].append(data)
        else:
            self.out.add(data)


def parse_html_file(path):
    raw = path.read_text(encoding="utf-8", errors="replace")
    if raw.startswith("---"):
        # Jekyll page: drop front matter and Liquid so neither leaks into the text.
        raw = re.sub(r"^---\s*\n.*?\n---\s*\n", "", raw, count=1, flags=re.S)
        raw = re.sub(r"\{%-?.*?-?%\}|\{\{-?.*?-?\}\}", " ", raw, flags=re.S)
    textareas = []

    def stash(m):
        textareas.append(("hidden" in m.group(1).lower(), html.unescape(m.group(2))))
        return f'<x-textarea data-i="{len(textareas) - 1}"></x-textarea>'

    raw = TEXTAREA_RE.sub(stash, raw)
    # A <header> without an <h1> is a nav bar; one with an <h1> is the page's hero.
    raw = HEADER_RE.sub(lambda m: m.group(0) if re.search(r"<h1\b", m.group(2), re.I)
                        else "<header data-chrome" + m.group(1) + ">" + m.group(2) + "</header>", raw)
    p = PageParser(textareas)
    p.feed(raw)
    p.close()
    title = squash(p.title) or p.og_title
    title = re.sub(r"\s*[|–—-]\s*Vikas Goyal\s*$", "", title)
    if not title and p.out.headings:
        title = p.out.headings[0][0]
    return title, p.description, p.out


# --- Pattern collection (_patterns/*.md, rendered by _layouts/pattern.html) ----------------

# Section ids and headings as they appear in _layouts/pattern.html, with the front-matter
# fields that fill each one.
PATTERN_SECTIONS = [
    ("problem", "Problem", ["problem", "forces"]),
    ("solution", "Solution", ["solution"]),
    ("diagram", "Diagram", ["diagram_caption"]),
    ("use", "When to use", ["use_when", "avoid_when"]),
    ("tradeoffs", "Trade-offs", ["gains", "costs"]),
    ("example", "Worked example", ["example"]),
    ("failures", "Failure modes", ["failures"]),
]


def flatten(value):
    if value is None:
        return []
    if isinstance(value, dict):
        return [s for v in value.values() for s in flatten(v)]
    if isinstance(value, (list, tuple)):
        return [s for v in value for s in flatten(v)]
    return [strip_inline_md(str(value))]


def read_front_matter(path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*(?:\n|$)(.*)", text, re.S)
    if not m:
        return {}, text
    return yaml.safe_load(m.group(1)) or {}, m.group(2)


def pattern_section_names():
    data = yaml.safe_load((ROOT / "_data" / "patterns.yml").read_text(encoding="utf-8"))
    return {s["id"]: s["name"] for s in data.get("sections", [])}, data.get("base", "/agentic/patterns/")


def pattern_pages():
    """Yield (url_path, page_dict) for every pattern, sorted like the sitemap loop."""
    names, base = pattern_section_names()
    items = []
    for path in sorted((ROOT / "_patterns").glob("*.md")):
        fm, body = read_front_matter(path)
        items.append((fm.get("n", 0), path.stem, fm, body))
    for _, stem, fm, body in sorted(items, key=lambda x: (x[0], x[1])):
        out = TextBuilder()
        out.heading(fm.get("title", stem), "")
        for field in ("aka", "intent"):
            for s in flatten(fm.get(field)):
                out.add(s)
        if fm.get("status") == "full":
            for sec_id, fallback, fields in PATTERN_SECTIONS:
                out.heading(names.get(sec_id, fallback), sec_id)
                for f in fields:
                    for s in flatten(fm.get(f)):
                        out.add(s)
        if body.strip():
            markdown_into(body, out)
        yield base.rstrip("/") + "/" + stem + "/", {
            "title": fm.get("title", stem),
            "description": squash(" ".join(flatten(fm.get("intent")))),
            "text": out,
        }


# --- Sitemap ------------------------------------------------------------------------------

def sitemap_entries():
    """Return a list of url paths, or the marker ("patterns",) where the Liquid loop sits."""
    lines = (ROOT / "sitemap.txt").read_text(encoding="utf-8").splitlines()
    if lines and lines[0].strip() == "---":
        end = next(i for i in range(1, len(lines)) if lines[i].strip() == "---")
        lines = lines[end + 1:]
    entries = []
    for line in lines:
        if "{%" in line and "site.patterns" in line:
            entries.append(("patterns",))
        # Text after a closing {% endfor %} on the same line is a normal URL.
        line = re.sub(r"\{%.*?%\}|\{\{.*?\}\}", " ", line)
        for token in line.split():
            u = urlparse(token)
            if u.netloc == SITE_HOST:
                entries.append(u.path or "/")
    return entries


_permalinks = None


def permalink_map():
    """url path -> file, for pages that set `permalink:` in Jekyll front matter."""
    global _permalinks
    if _permalinks is None:
        _permalinks = {}
        for path in ROOT.rglob("*"):
            if path.suffix not in (".html", ".md") or not path.is_file():
                continue
            rel = path.relative_to(ROOT).parts
            if rel[0].startswith(("_", ".")) or "node_modules" in rel:
                continue
            with path.open(encoding="utf-8", errors="replace") as fh:
                if fh.readline().strip() != "---":
                    continue
                head = fh.read(4000)
            m = re.search(r"^permalink:\s*['\"]?([^'\"\s]+)", head.split("\n---", 1)[0], re.M)
            if m:
                _permalinks[m.group(1)] = path
    return _permalinks


def source_file(url_path):
    if url_path in permalink_map():
        return permalink_map()[url_path]
    rel = url_path.lstrip("/")
    if rel == "" or rel.endswith("/"):
        rel += "index.html"
    path = ROOT / rel
    if path.is_file():
        return path
    if path.suffix == "" and (path / "index.html").is_file():
        return path / "index.html"
    return None


def section_for(url_path):
    first = url_path.strip("/").split("/")[0]
    if not first or "." in first:
        return "home"
    return first


def canonical_path(url_path):
    return re.sub(r"(^|/)index\.html$", r"\1", url_path)


def compact_record(url_path, title, description, text, body_cap):
    body = text.text()
    headings = []
    seen = set()
    for h_text, h_id, offset in text.headings:
        key = (h_text, h_id)
        if key in seen or h_text == title:
            continue
        seen.add(key)
        rec = [h_text[:120], h_id]
        if offset <= body_cap:
            rec.append(offset)
        headings.append(rec)
        if len(headings) >= MAX_HEADINGS:
            break
    # Most pages open with their own title (the H1); the snippet shouldn't repeat it.
    if title and body.lower().startswith(title.lower()):
        shift = len(title) + 1
        body = body[len(title):].lstrip()
        headings = [h[:2] + ([h[2] - shift] if len(h) > 2 and h[2] >= shift else []) for h in headings]
    if len(body) > body_cap:
        cut = body.rfind(" ", 0, body_cap)
        body = body[: cut if cut > body_cap * 0.8 else body_cap]
    return {
        "u": canonical_path(url_path),
        "t": squash(title)[:160],
        "d": squash(description)[:300],
        "s": section_for(url_path),
        "h": headings,
        "b": body,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", default=str(ROOT / "search-index.json"))
    ap.add_argument("--body-cap", type=int, default=DEFAULT_BODY_CAP)
    args = ap.parse_args()

    docs, seen, missing = [], set(), []
    for entry in sitemap_entries():
        if entry == ("patterns",):
            for url_path, page in pattern_pages():
                if url_path in seen:
                    continue
                seen.add(url_path)
                docs.append(compact_record(url_path, page["title"], page["description"],
                                           page["text"], args.body_cap))
            continue
        url_path = canonical_path(entry)
        if url_path in seen:
            continue
        seen.add(url_path)
        path = source_file(entry)
        if path is None:
            missing.append(entry)
            continue
        title, description, text = parse_html_file(path)
        if path.suffix == ".html" and path.read_text(encoding="utf-8", errors="replace").startswith("---"):
            fm, _ = read_front_matter(path)
            title = fm.get("title") or title
            description = fm.get("description") or description
        if not title:
            parts = canonical_path(url_path).strip("/").split("/")
            title = SECTION_LABELS.get(parts[-1], parts[-1].replace("-", " ").title()) if parts[-1] else "Home"
        docs.append(compact_record(url_path, title, description, text, args.body_cap))

    for i, d in enumerate(docs):
        d["i"] = i
    sections = sorted({d["s"] for d in docs}, key=lambda s: list(SECTION_LABELS).index(s)
                      if s in SECTION_LABELS else len(SECTION_LABELS))
    index = {
        "v": 1,
        "sections": [[s, SECTION_LABELS.get(s, s.title())] for s in sections],
        "docs": docs,
    }
    data = json.dumps(index, ensure_ascii=False, separators=(",", ":"))
    Path(args.out).write_text(data, encoding="utf-8")

    for m in missing:
        print(f"warning: no source file for {m}", file=sys.stderr)
    print(f"Indexed {len(docs)} pages -> {args.out} ({len(data.encode('utf-8')) / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
