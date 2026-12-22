"""Render a public radar exclusively from editorially approved records."""
import json
from html import escape


def render(records):
    from .sitegen import BASE, page
    rows = [{
        "title": r["title"], "summary": r["summary"], "published": r["published_at"],
        "slug": r["slug"], "category": r["category"],
    } for r in records if r["content_status"] in {"approved", "published", "updated"}]
    data = json.dumps({"articles": rows}, ensure_ascii=False, indent=2) + "\n"
    cards = "\n".join(
        '<article class="card"><h2><a href="/observatorio/' + escape(r["slug"], quote=True) + '/">'
        + escape(r["title"]) + '</a></h2><p>' + escape(r["summary"]) + '</p><small>'
        + escape(r["category"]) + ' · ' + escape(r["published"][:10]) + '</small></article>'
        for r in rows
    )
    body = '<section><h1>Radar Vértice</h1><p>Matérias aprovadas pela redação.</p><p><a href="/observatorio/radar-ao-vivo/">Abrir coleta ao vivo</a></p>' + cards + '<p><a href="./RADAR_HOJE.md">Versão em Markdown</a></p></section>'
    schema = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Radar Vértice",
              "url": BASE + "hyper-radar/", "inLanguage": "pt-BR"}
    html = page("Radar Vértice | Observatório", "Matérias aprovadas pelo Observatório Vértice.",
                BASE + "hyper-radar/", schema, body, nested=True)
    lines = ["# Radar Vértice", "", "Matérias aprovadas pela redação.", ""]
    for r in rows:
        title = r["title"].replace("[", "").replace("]", "")
        lines.append("- [" + title + "](/observatorio/" + r["slug"] + "/) · " + r["published"][:10])
    return {"hyper-radar/index.html": html, "hyper-radar/data.json": data,
            "hyper-radar/RADAR_HOJE.md": "\n".join(lines) + "\n"}
