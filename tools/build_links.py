"""Check local navigation in the assembled bilingual website."""
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from site_smoke import Document, ORIGIN, ROOT


def check(directory):
    pages = list(directory.rglob("*.html"))
    if not pages:
        raise ValueError("Build the website before checking links")
    errors = []
    for page in pages:
        document = Document()
        document.feed(page.read_text())
        route = page.relative_to(directory).as_posix()
        for href in document.links:
            url = urlsplit(urljoin(ORIGIN + "/" + route, href))
            if url.scheme not in ("https", "http") or url.hostname != urlsplit(ORIGIN).hostname:
                continue
            target = directory / unquote(url.path).lstrip("/")
            if target.is_dir():
                target /= "index.html"
            if not target.is_file():
                errors.append(f"{route} → {href}")
    if errors:
        raise ValueError("\n".join(sorted(set(errors))))
    print(f"Verified internal navigation in {len(pages)} built pages")


if __name__ == "__main__":
    check(ROOT / "dist")
