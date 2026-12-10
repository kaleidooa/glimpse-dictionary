"""Build the additional Korean lookup shards from two upstream StarDict archives.

Run after import-dictionary.mjs, passing en-ko.zip and quick_eng-kor.tar.bz2.
Only the input dictionaries are read. Archive members are never extracted to disk.
"""
import gzip
import hashlib
import html
import json
import re
import string
import struct
import sys
import tarfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public" / "dictionary"
POS = {"n.": "noun", "v.": "verb", "adj.": "adj", "adv.": "adv",
       "prep.": "prep", "pron.": "pron", "conj.": "conj", "intj.": "intj"}


def plain(value):
    text = " ".join(html.unescape(re.sub(r"<[^>]*>", "", value)).split())
    # Preserve chemical and unit notation when spelling out dictionary punctuation.
    for before, after in (("R\u00b7CHO", "R-CHO"), ("SiO₂\u00b7nH₂O", "SiO₂ with nH₂O"),
                          ("N\u00b7m", "N m"), ("lb\u00b7ft", "lb ft"),
                          ("The punctuation mark ⟨\u00b7⟩.", "A dot used as punctuation at mid-height.")):
        text = text.replace(before, after)
    return re.sub(r" *\u00b7 *", ", ", text)


def bilingual(article):
    for group in re.findall(r"<div><i>([^<]+)</i>(.*?)</div>", article, re.S):
        pos, body = group
        for sense in re.split(r"<br\s*/?>", body):
            translation = re.search(r"<b>(.*?)</b>", sense, re.S)
            if translation:
                entry = {"gloss": plain(translation[1])}
                english = re.search(r"&mdash;\s*(.*?)</span>", sense, re.S)
                if english:
                    entry["english"] = plain(english[1])
                if pos in POS:
                    entry["pos"] = POS[pos]
                yield entry


def quick(article):
    for part in re.split(r"<span\b[^>]*>.*?</span>", article, flags=re.S):
        value = plain(part)
        value = re.sub(r"^(?:(?:a|ad|adv|n|num|v|vi|vt|int|interj|prep|pron|conj|art|aux|pl|x)\b[, .]*)+", "", value)
        if value:
            yield {"gloss": value}


def convert(index, compressed, parse):
    data = gzip.decompress(compressed)
    words = {}
    offset = 0
    while offset < len(index):
        end = index.index(0, offset)
        title = index[offset:end].decode()
        word = title.lower().replace("’", "'")
        start, size = struct.unpack_from(">II", index, end + 1)
        offset = end + 9
        if len(word) > 80 or not re.fullmatch(r"[a-z]+(?:['-][a-z]+)*", word):
            continue
        article = data[start:start + size].decode()
        for entry in parse(article):
            if not re.search("[가-힣]", entry["gloss"]):
                continue
            if parse is bilingual and title != word:
                entry["title"] = title
            entries = words.setdefault(word, [])
            if entry not in entries:
                entries.append(entry)
    return words


def main(bilingual_path, quick_path):
    with zipfile.ZipFile(bilingual_path) as archive:
        wiki = convert(archive.read("en-ko/en-ko.idx"),
                       archive.read("en-ko/en-ko.dict.dz"), bilingual)
        (ROOT / "KOREADER-ATTRIBUTION.txt").write_bytes(archive.read("en-ko/ATTRIBUTION"))
    with tarfile.open(quick_path) as archive:
        def member(suffix):
            return archive.extractfile(next(m for m in archive.getmembers()
                                            if m.name.endswith(suffix))).read()
        quick_words = convert(member(".idx"), member(".dict.dz"), quick)

    manifest_path = ROOT / "manifest.json"
    manifest = json.loads(manifest_path.read_bytes())
    unique = set()
    for source in ("wiktionary", "kengdic"):
        for shard in (ROOT / source).glob("*.json"):
            unique.update(json.loads(shard.read_bytes()))
    additions = [
        ("bilingual", wiki, bilingual_path, "English Wiktionary via KOReader Dicts",
         "CC-BY-SA-4.0", "https://github.com/DanielGregorini/koreader-dicts/releases/latest/download/en-ko.zip"),
        ("quick", quick_words, quick_path, "StarDict quick_english-korean",
         "GPL-3.0", "https://stardict.uber.space/ko/stardict-quick_eng-kor-2.4.2.tar.bz2"),
    ]
    for source, words, path, name, license_id, url in additions:
        folder = ROOT / source
        folder.mkdir(exist_ok=True)
        total = 0
        for letter in string.ascii_lowercase:
            shard = {w: words[w] for w in sorted(words) if w.startswith(letter)}
            raw = json.dumps(shard, ensure_ascii=False, separators=(",", ":")).encode()
            (folder / (letter + ".json")).write_bytes(raw)
            total += len(raw)
        manifest["sources"][source] = dict(name=name, license=license_id, url=url,
                                            sha256=hashlib.sha256(Path(path).read_bytes()).hexdigest())
        manifest["counts"][source] = dict(words=len(words), senses=sum(map(len, words.values())))
        manifest["bytes"][source] = total
        unique.update(words)
    manifest["uniqueWords"] = len(unique)
    manifest["builtAt"] = datetime.now(timezone.utc).isoformat()
    manifest_path.write_bytes((json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode())
    print(manifest["counts"], "unique:", len(unique))


if __name__ == "__main__":
    main(*sys.argv[1:])
