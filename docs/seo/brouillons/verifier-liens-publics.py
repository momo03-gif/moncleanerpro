"""Depuis la racine du projet, lancer avec Python 3 et Node 24. Lecture seule."""
import json
import re
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urljoin
from urllib.request import urlopen

ROOT = "https://moncleanerpro.fr/"
NODE = """
import {SEO_PAGES} from './src/lib/seoPages.ts';
console.log(JSON.stringify(SEO_PAGES));
"""

def clean(text):
    return " ".join(text.split())

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.href = None
        self.skip = False
        self.anchors = set()
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"):
            self.skip = True
        if tag == "a":
            self.href = dict(attrs).get("href")
            self.label = []

    def handle_data(self, data):
        if not self.skip:
            self.text.append(data)
            if self.href:
                self.label.append(data)

    def handle_endtag(self, tag):
        if tag in ("style", "script"):
            self.skip = False
        if tag == "a" and self.href:
            self.anchors.add((clean("".join(self.label)), urljoin(ROOT, self.href)))
            self.href = None

def verify(item):
    slug, expected = item
    page = Links()
    time.sleep(.3)
    try:
        with urlopen(ROOT + slug, timeout=20) as response:
            page.feed(response.read().decode("utf-8"))
        page.close()
    except Exception as exc:
        return slug, 0, [str(exc)]
    errors = [label for label, url in expected if (clean(label), urljoin(ROOT,url + ('#depuis=' + slug if url == '/devis-en-ligne' else ''))) not in page.anchors]
    if "](" in "".join(page.text):
        errors.append("syntaxe Markdown visible")
    return slug, len(expected), errors

if __name__ == "__main__":
    pages = json.loads(subprocess.check_output(["node","--no-warnings","--input-type=module","-e",NODE]))
    cases = {}
    for p in pages:
        items = re.findall(r"\[([^\[\]]+)\]\(([^)]+)\)",json.dumps(p,ensure_ascii=False))
        if items:
            cases[p["slug"]] = set(items)
    if not cases:
        raise SystemExit("Aucun lien trouvé, vérifier le format des textes")
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(verify, cases.items()))
    for slug, n, errors in results:
        print(slug,n,errors or "OK")
    print(len(results),"pages",sum(r[1] for r in results),"couples libellé et destination vérifiés")
    raise SystemExit(int(any(r[2] for r in results)))
