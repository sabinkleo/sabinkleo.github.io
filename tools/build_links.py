"""Check local navigation in the assembled bilingual website."""
from collections import defaultdict
from urllib.parse import unquote, urljoin, urlsplit

from site_smoke import Document, ORIGIN, ROOT


class BuildDocument(Document):
    def __init__(self):
        super().__init__()
        self.fragments = set()

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        values = dict(attrs)
        if values.get("id"):
            self.fragments.add(values["id"])
        if tag == "a" and values.get("name"):
            self.fragments.add(values["name"])


def check(directory):
    pages = list(directory.rglob("*.html"))
    # Se pages for vazio ou falso, o programa sinaliza um erro.
    if not pages:
        raise ValueError("Build the website before checking links")
    errors = []
    fragments = defaultdict(set)
    anchors = []
    for page in pages:
        document = BuildDocument()
        document.feed(page.read_text())
        fragments[page] = document.fragments
        route = page.relative_to(directory).as_posix()
        # A cada volta, href recebe o próximo item de document.links. O bloco recuado usa esse valor.
        for href in document.links:
            url = urlsplit(urljoin(ORIGIN + "/" + route, href))
            if url.scheme not in ("https", "http") or url.hostname != urlsplit(ORIGIN).hostname:
                continue
            target = directory / unquote(url.path).lstrip("/")
            if target.is_dir():
                target /= "index.html"
            if url.fragment and target.suffix == ".html":
                anchors.append((route, href, target, unquote(url.fragment)))
            if not target.is_file():
                errors.append(f"{route} → {href}")
    for route, href, target, fragment in anchors:
        if fragment not in fragments[target]:
            errors.append(f"{route} → {href}")
    if errors:
        raise ValueError("\n".join(sorted(set(errors))))
    print(f"Verified internal navigation in {len(pages)} built pages")


if __name__ == "__main__":
    check(ROOT / "dist")
