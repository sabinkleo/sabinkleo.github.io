"""Index the assembled public website for the bilingual command palette."""

import json
from xml.etree import ElementTree as ET
from pathlib import Path

from tools.site_smoke import Document, ORIGIN


class PublicPage(Document):
    language = ""

    def handle_starttag(self, tag, attrs):
        if tag == "title" and self.title:  # Ignore subsequent SVG labels.
            return
        super().handle_starttag(tag, attrs)
        if tag == "html":
            self.language = dict(attrs).get("lang", "")


def write_directory(output):
    # routes começa como uma lista vazia. Procure onde entra o primeiro item.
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
    # The two editorial feeds own their own canonical URLs and lastmod dates.
    namespace = "http://www.sitemaps.org/schemas/sitemap/0.9"
    sitemap = ET.Element("urlset", xmlns=namespace)
    # A cada volta, route recebe o próximo item de routes. O bloco recuado usa esse valor.
    for route in routes:
        if not route["path"].startswith(("/observatorio/", "/en/observatory/")):
            ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = ORIGIN + route["path"]
    ET.indent(sitemap)
    ET.ElementTree(sitemap).write(output / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    robots = output / "robots.txt"
    lines = robots.read_text(encoding="utf-8").splitlines()
    entry = f"Sitemap: {ORIGIN}/sitemap.xml"
    if entry not in lines:
        robots.write_text("\n".join([*lines, entry, ""]), encoding="utf-8")
    return len(routes)


if __name__ == "__main__":
    from argparse import ArgumentParser
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(f"Indexed {write_directory(args.output)} public routes")
