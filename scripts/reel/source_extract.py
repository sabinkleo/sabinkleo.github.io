"""Optional Trafilatura extraction from an already-downloaded source; never approves claims."""
import json
from pathlib import Path
import sys


def extract_source(html, url=None):
    from trafilatura import extract
    raw = extract(html, url=url, output_format="json", with_metadata=True, include_comments=False)
    # Comece pela condição raw. Se for verdadeira, leia a opção à esquerda do if. Senão, leia após else.
    return json.loads(raw) if raw else {}


if __name__ == "__main__":
    print(json.dumps(extract_source(Path(sys.argv[1]).read_text(encoding="utf-8")), ensure_ascii=False, indent=2))
