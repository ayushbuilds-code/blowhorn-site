#!/usr/bin/env python3
"""Fail if any page or stylesheet in the built site references a local file that does not exist.

Checks href, src, poster, srcset and imagesrcset on every element of every
HTML page (and data on <object>), and every url(...) in every stylesheet. A
root-relative reference ("/css/site.css") resolves against the site root,
which is how GitHub Pages serves blowhorn.ai; a relative one resolves against
the directory of the page or stylesheet. Percent-encoding is decoded first,
as a browser does, so "/my%20file.pdf" finds the file "my file.pdf".
Run it on the Hugo build output (`make check-links` builds and runs it).
"""

import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

CSS_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)
CSS_URL = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))\s*\)""")


def srcset_urls(value: str) -> list:
    """The image URLs in a srcset value, read the way the HTML spec does.

    A comma ends a candidate only after its URL and descriptor, so a URL may
    contain commas ("/img/a,b.png 1x, /c.png 2x" has two URLs). A URL that
    ends in a comma has no descriptor and the commas are not part of it.
    """
    urls = []
    i, n = 0, len(value)
    while i < n:
        while i < n and (value[i].isspace() or value[i] == ","):
            i += 1
        start = i
        while i < n and not value[i].isspace():
            i += 1
        url = value[start:i]
        if not url:
            break
        if url.endswith(","):
            url = url.rstrip(",")
        else:
            while i < n and value[i] != ",":
                i += 1
        if url:
            urls.append(url)
    return urls


class RefCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if not value:
                continue
            if name in ("href", "src", "poster") or (name == "data" and tag == "object"):
                self.refs.append(value)
            elif name in ("srcset", "imagesrcset"):
                self.refs.extend(srcset_urls(value))


def html_refs(page: Path) -> list:
    collector = RefCollector()
    collector.feed(page.read_text(encoding="utf-8"))
    return collector.refs


def css_refs(sheet: Path) -> list:
    text = CSS_COMMENT.sub("", sheet.read_text(encoding="utf-8"))
    refs = []
    for match in CSS_URL.finditer(text):
        ref = next(group for group in match.groups() if group is not None).strip()
        if ref:
            refs.append(ref)
    return refs


def is_external(ref: str) -> bool:
    parsed = urlparse(ref)
    return bool(parsed.scheme) or ref.startswith(("#", "//", "mailto:", "tel:"))


def resolve(root: Path, source: Path, ref: str) -> Path:
    path = unquote(urlparse(ref).path)
    base = root if path.startswith("/") else source.parent
    target = (base / path.lstrip("/")).resolve() if path else source.resolve()
    if target.is_dir():
        target = target / "index.html"
    return target


def check_aria_labelledby(page: Path) -> list[str]:
    text = page.read_text(encoding="utf-8", errors="ignore")
    ids = set(re.findall(r'(?<![a-zA-Z0-9_-])id="([^"]+)"', text))
    dangling = []
    for match in re.finditer(r'(?<![a-zA-Z0-9_-])aria-labelledby="([^"]+)"', text):
        for ref in match.group(1).split():
            if ref not in ids:
                dangling.append(ref)
    return dangling


def main(root: Path) -> int:
    root = root.resolve()
    missing = []
    dangling_aria = []
    pages = sorted(root.rglob("*.html"))
    sheets = sorted(root.rglob("*.css"))
    if not pages:
        print(f"no HTML pages found under {root}", file=sys.stderr)
        return 1
    sources = [(page, html_refs(page)) for page in pages] + [(sheet, css_refs(sheet)) for sheet in sheets]
    for source, refs in sources:
        for ref in refs:
            if is_external(ref):
                continue
            try:
                target = resolve(root, source, ref)
            except ValueError:
                # A decoded %00 is a null byte, which no file path can hold.
                missing.append(f"{source.relative_to(root)}: {ref} (not a valid path)")
                continue
            if not target.exists():
                missing.append(f"{source.relative_to(root)}: {ref}")
            elif root not in target.parents and target != root:
                missing.append(f"{source.relative_to(root)}: {ref} (outside the site root)")
    for page in pages:
        for ref in check_aria_labelledby(page):
            dangling_aria.append(f"{page.relative_to(root)}: aria-labelledby=\"{ref}\"")
    for item in missing:
        print(f"missing local reference: {item}", file=sys.stderr)
    for item in dangling_aria:
        print(f"dangling aria-labelledby: {item}", file=sys.stderr)
    print(f"checked {len(pages)} page(s) and {len(sheets)} stylesheet(s), {len(missing)} missing reference(s), {len(dangling_aria)} dangling aria-labelledby")
    return 1 if (missing or dangling_aria) else 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1] if len(sys.argv) > 1 else "public")))
