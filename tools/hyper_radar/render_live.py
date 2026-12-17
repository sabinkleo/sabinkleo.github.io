"""Render only allowlisted public feed candidates into a separate live surface."""
import argparse
import json
import re
from html import escape
from pathlib import Path
from collect import SOURCES, clean_url

HOSTS = {name: host for name, _, host in SOURCES}


def re_search_unsafe(text):
    return bool(re.search(r"[<>@]|https?://", text, re.I))


def head():
    url = "https://verticelabs.me/observatorio/radar-ao-vivo/"
    title = "Radar ao vivo | Vértice Labs"
    description = "Coleta automática de fontes públicas sobre tecnologia e engenharia."
    return ('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>' + title + '</title><meta name="description" content="' + description + '">'
            '<link rel="canonical" href="' + url + '">'
            '<meta property="og:title" content="' + title + '">'
            '<meta property="og:description" content="' + description + '">'
            '<meta property="og:url" content="' + url + '">'
            '<meta property="og:type" content="website">'
            '<meta property="og:image" content="https://verticelabs.me/observatorio/assets/compartilhar.png">')


def render(data):
    if data == {"date": None, "candidates": []}:
        html = (head() + '</head><body><main><h1>Radar ao vivo</h1>'
                '<p>Aguardando a primeira coleta automática.</p>'
                '<a href="/observatorio/hyper-radar/">Matérias editoriais</a></main></body></html>\n')
        return html, "# Radar ao vivo\n\nAguardando a primeira coleta automática.\n", data
    date = str(data.get("date", ""))[:10]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
        raise ValueError("Data inválida")
    cards, public, lines = [], [], ["# Radar ao vivo · " + date, "", "Títulos coletados automaticamente. Consulte a fonte.", ""]
    for row in data.get("candidates", [])[:20]:
        source = row.get("source", "")
        url = clean_url(row.get("url", ""), HOSTS.get(source, "")) if source in HOSTS else None
        if not url:
            continue
        title = str(row.get("title", ""))[:180].strip()
        if not title:
            continue
        summary = str(row.get("summary", "")).strip()[:240]
        if summary == title or re_search_unsafe(summary):
            summary = ""
        score = row.get("score", 0)
        if type(score) is not int or not 0 <= score <= 10:
            continue
        cards.append('<article><h2><a rel="noopener noreferrer" href="' + escape(url, quote=True)
                     + '">' + escape(title) + '</a></h2><p>' + escape(source)
                     + ' · relevância ' + str(score) + '/10</p>'
                     + ('<p>' + escape(summary) + '</p>' if summary else '') + '</article>')
        public.append({"title": title, "summary": summary, "url": url, "source": source, "score": score})
        safe_title = title.replace("[", "").replace("]", "").replace("\n", " ")
        lines.append("- [" + safe_title + "](" + url + ") · " + source)
    if not cards:
        raise ValueError("Nenhum item público válido")
    html = (head() + '<style>'
            'body{background:#10131b;color:#e9edf6;font:16px/1.5 system-ui;margin:0}'
            'main{max-width:850px;margin:auto;padding:24px}article{border-top:1px solid #41485b;padding:12px 0}'
            'a{color:#a9c8ff}h2{font-size:1.25rem}p{color:#c3c9d6}</style></head><body><main>'
            '<a href="/observatorio/hyper-radar/">Matérias editoriais</a><h1>Radar ao vivo</h1>'
            '<p>Coleta automática de fontes públicas · ' + escape(date)
            + '. Confira cada fonte antes de usar a informação.</p>' + "".join(cards)
            + '<p><a href="./RADAR_HOJE.md">Versão Markdown</a></p></main></body></html>\n')
    return html, "\n".join(lines) + "\n", {"date": date, "candidates": public}


def validate_directory(directory):
    data = json.loads((directory / "data.json").read_text(encoding="utf-8"))
    html, markdown, public = render(data)
    expected = {"index.html": html, "RADAR_HOJE.md": markdown,
                "data.json": json.dumps(public, ensure_ascii=False, indent=2) + "\n"}
    for name, content in expected.items():
        if (directory / name).read_text(encoding="utf-8") != content:
            raise ValueError("Radar ao vivo divergente: " + name)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    data = json.loads(args.input.read_text(encoding="utf-8"))
    html, markdown, public = render(data)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "data.json").write_text(json.dumps(public, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (args.output / "index.html").write_text(html, encoding="utf-8")
    (args.output / "RADAR_HOJE.md").write_text(markdown, encoding="utf-8")


if __name__ == "__main__":
    main()
