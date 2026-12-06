"""Index the assembled public website for the bilingual command palette."""

import json
from pathlib import Path

from tools.site_smoke import Document, ORIGIN


class PublicPage(Document):
    language = ""

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        if tag == "html":
            self.language = dict(attrs).get("lang", "")


def write_directory(output):
    routes = []
    for page in sorted(output.rglob("index.html")):
        path = "/" + page.relative_to(output).as_posix().removesuffix("index.html")
        if path.startswith(("/crm/", "/control/")):
            continue
        document = PublicPage()
        document.feed(page.read_text(encoding="utf-8"))
        if "noindex" in document.meta.get("robots", "").lower() or document.refresh:
            continue
        if document.canonical != [ORIGIN + path]:
            continue
        routes.append({"path": path, "title": document.title.strip(),
                       "lang": document.language.split("-")[0]})
    (output / "assets" / "public-routes.json").write_text(
        json.dumps(routes, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return len(routes)


if __name__ == "__main__":
    from argparse import ArgumentParser
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(f"Indexed {write_directory(args.output)} public routes")
