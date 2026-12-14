#!/usr/bin/env python3
"""Build member-only, searchable Forever reference data from the reviewed offline directory.

Run python scripts/university/build-library.py <Forever-Guide-Library> [--check].
No network, game clients, or account data. Data files are sparse JSON objects,
one per line, with local details fetched only for an opened record. Never ingest
the rendered HTML, body texts, original response logs, or arbitrary CSV columns.
"""
import argparse
import csv
import hashlib
import html
import json
import re
import sqlite3
from collections import Counter, defaultdict
from contextlib import closing
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

DEST = Path(__file__).resolve().parents[2] / "worker/public/static/university/library"
HOSTS = {
    "www.wowhead.com", "maxroll.gg", "www.icy-veins.com", "www.method.gg",
    "mobalytics.gg", "www.warcrafttavern.com", "www.wow-professions.com",
    "theforeverera.com", "forever.warcraftdb.com", "foreverdb.net", "wowforever.wclbox.com",
}
GROUPS = {
    "guides": ["Guide candidate"],
    "extras": ["World reference", "Dungeon journal", "Alternate view", "Hub"],
    "languages": ["Locale link"],
    "articles": ["Articles & updates", "Companion reference", "Other pages", "Tools & support"],
    "database": ["Database"],
}
FIELDS = """
    id url title index_label source language category character_class specialization content_type
    author version_mentions author_tested_content updated level_ranges point_splits title_evidence
    byline_date published english_url view_url related_url listing_title listing_author listing_date
    availability previous_category former_title_or_heading
""".split()
# Only known, public navigation controls. Reject unknown tracking, auth or member-specific parameters.
QUERY = {
    "foreverdb.net": r"(ht=(guides|talents)|gs=(pve|pvp|changes))",
    "wowforever.wclbox.com": r"st=[nu]",
    "mobalytics.gg": r"ws-ngf5-\d+=activeVariantId,(\d+|[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12})",
}


def require(ok, why):
    if not ok:
        raise ValueError(why)


def address(url):
    u = urlsplit(url)
    require(u.scheme == "https" and u.netloc in HOSTS and not u.fragment
            and not re.search(r'[\\<>"@\x00-\x20]', url), "Unreviewed publisher address")
    if u.query:
        values = parse_qsl(u.query, strict_parsing=True, keep_blank_values=True, max_num_fields=4)
        require(u.netloc in QUERY and values and all(
            re.fullmatch(QUERY[u.netloc], f"{key}={value}") for key, value in values
        ), "Unreviewed URL parameter")
    return url


def rows(folder, table):
    with (folder / f"{table}.csv").open(encoding="utf-8-sig", newline="") as handle:
        yield from csv.DictReader(handle)


def packed(row):
    return json.dumps(row, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def emit(dest, name, data, check):
    filename = dest / (name + ".json")
    if isinstance(data, list):
        text = "[\n" + ",\n".join(map(packed, data)) + "\n]\n"
    elif name.startswith("details-"):
        text = "{\n" + ",\n".join(f"{packed(k)}:{packed(data[k])}" for k in sorted(data)) + "\n}\n"
    else:
        text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    raw = text.encode("utf-8")
    require(len(raw) < (5_000_000 if name == "guides" else 10_000_000), f"Split {name} before publication")
    if not check:
        filename.write_bytes(raw)
    require(filename.read_bytes() == raw and json.loads(raw) == data, f"Check {filename.name}")
    print(f"{filename.name:20} {len(raw):10,} bytes")


def load_pages(folder, sources):
    by_id, by_url = {}, {}
    publishers = {p["source"]: urlsplit(p["root"]).netloc for p in sources}
    for row in rows(folder, "All-pages"):
        obj = {k: row[k] for k in FIELDS if row[k]}
        url, key = obj["url"], obj["id"]
        require(url not in by_url and key not in by_id and re.fullmatch("[0-9a-f]{12}", key),
                "Missing or duplicate address or key")
        require(urlsplit(url).netloc == publishers[obj["source"]], "Mismatched publisher")
        require(obj.get("title") or obj.get("listing_title") or obj.get("index_label"), "Unlabeled page")
        for k, value in obj.items():
            if k.endswith("url"):
                address(value)
            else:
                require(not re.search(r"[@\x00-\x1f]|https?://", value), f"Check text field {k}")
        links = int(row["section_links"])
        if links:
            obj["section_links"] = links
        by_id[key] = by_url[url] = obj
    for row in rows(folder, "Checks-194"):
        obj = by_id[row["id"]]
        require(row["url"] == obj["url"], "Reference check mismatch")
        for field in ("method", "outcome", "details", "content_type"):
            if row[field]:
                require(not re.search(r"[@\x00-\x1f]|https?://", row[field]), "Check observation")
                obj["check_" + field] = row[field]
    for row in rows(folder, "Section-links"):
        obj = by_id[row["guide_id"]]
        frag = row["fragment"]
        require(row["guide_url"] == obj["url"] and row["url"] == obj["url"] + "#" + frag
                and re.fullmatch(r"[-\w.:]+", frag), "Section target mismatch")
        obj.setdefault("sections", []).append([row["topic"], frag])
    for obj in by_id.values():
        sections = obj.get("sections", [])
        require(len(sections) == len({s[1] for s in sections}) == obj.get("section_links", 0),
                "Incomplete section index")
    for row in rows(folder, "Class-comparisons"):
        obj = by_url[row["url"]]
        obj.setdefault("comparisons", []).append([
            row["tree"], int(row["displayed_count"]), row["version"], row["comparison"], row["selector_date"]
        ])
    for row in rows(folder, "Name-matches"):
        obj = by_id[row["id"]]
        require(row["url"] == obj["url"], "Name-match reference mismatch")
        obj.setdefault("matches", []).append([
            row["normalized_label"], row["possible_record_type"], row["possible_id"],
            address(row["possible_record_url"])
        ])
    return by_id


def check_retention(folder, pages):
    # The offline JSON contains the complete guide fields, including dates,
    # testing conditions, locale aliases and listing-only records. The directory
    # has additional pages without individual Markdown entries.
    required = set()
    with (folder / "Records.jsonl").open(encoding="utf-8-sig") as handle:
        count = 0
        for line in handle:
            row = json.loads(line)
            published = pages[row["id"]]
            require(all(published.get(k, "") == v for k, v in row.items() if v),
                    f"Missing original field on {row['id']}")
            required.add(row["url"])
            count += 1
        print(f"Retained all nonempty fields on {count:,} reference records.")

    # Test independently against the readable guide exports too. Their link
    # notation and HTML escapes are presentation, not part of the field values.
    by_url = {obj["url"]: obj for obj in pages.values()}
    checked = set()
    for name in ("Guides", "Journal", "Languages", "References", "Variants", "Original-checks"):
        blocks = (folder / (name + ".md")).read_text(encoding="utf-8-sig").split("\n\n---\n\n")
        for block in blocks:
            first, *lines = block.splitlines()
            url = first.removeprefix("<").removesuffix(">")
            require(url in required and (url not in checked or name == "Original-checks"), f"Check {name} source inventory")
            checked.add(url)
            for line in lines:
                if not line.strip():
                    continue
                require(line.startswith("**"), f"Unexpected {name} field")
                value = line.split("**", 2)[2].strip()
                if value.startswith("<https://"):
                    value = value[1:-1]
                require(value in by_url[url].values() or html.unescape(value) in by_url[url].values(),
                        f"Missing {name} field")
        print(f"{name}: verified all {len(blocks):,} Markdown records.")


def load_details(folder, pages):
    shards = defaultdict(dict)
    # This is the local library export, never the application database.
    with closing(sqlite3.connect((folder / "Guide-index.sqlite").as_uri() + "?mode=ro", uri=True)) as db:
        db.execute("PRAGMA trusted_schema=OFF")
        for key, url in db.execute("SELECT guide_id, alternative_url FROM variants ORDER BY rowid"):
            pages[key].setdefault("aliases", []).append(address(url))
        for key, kind, game_id, label, url in db.execute(
            "SELECT guide_id, record_type, game_id, url_label, database_url FROM game_links ORDER BY rowid"
        ):
            row = shards[key[0]].setdefault(key, {})
            row.setdefault("games", []).append([kind, game_id, label, address(url) if url else ""])
        for key, index, numbers, nearby in db.execute(
            "SELECT guide_id, row_index, numeric_or_slot_cells, cooccurring_records FROM facts ORDER BY rowid"
        ):
            row = shards[key[0]].setdefault(key, {})
            row.setdefault("facts", []).append([index, numbers, nearby])
    for shard in shards.values():
        for key, row in shard.items():
            if "games" in row:
                pages[key]["game_count"] = len(row["games"])
            if "facts" in row:
                pages[key]["fact_count"] = len(row["facts"])
    return shards

def warcraft_pages(folder, sitemaps):
    result, urls = [], set()
    for row in rows(folder / "Warcraft-DB", "Record-index"):
        url = address(row["url"])
        require(url not in urls, "Duplicate Warcraft DB address")
        urls.add(url)
        kind = row["record_type"]
        sitemap = address(row["sitemap_url"])
        require(sitemaps.setdefault(kind, sitemap) == sitemap, "Inconsistent same-type sitemap")
        # Namespace keys separately. An index page can also be listed in the sitemap.
        key = hashlib.sha256(("warcraft:" + url).encode()).hexdigest()[:12]
        label = row["display_name"] or row["url_label"] or (
            f"{kind} {row['id']}" if row["id"] else "Warcraft DB"
        )
        obj = {
            "id": key, "url": url, "index_label": label, "source": "Warcraft DB", "language": "en",
            "category": "Warcraft DB", "content_type": kind, "title_evidence": "Index only",
            "url_kind": row["url_kind"], "body_evidence": row["body_evidence"],
        }
        if row["id"]:
            obj["record_id"] = row["id"]
        if row["display_name"] and row["url_label"]:
            obj["url_label"] = row["url_label"]
        for field in ("parent_list_url", "label_source_url"):
            if row[field]:
                obj[field] = address(row[field])
        result.append(obj)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("library", type=Path)
    parser.add_argument("--check", action="store_true", help="Verify existing files without writing")
    args = parser.parse_args()
    folder = args.library.resolve()
    tables = folder / "Tables"
    sources = [{"source": row["source"], "root": address(row["root"])} for row in rows(tables, "Sources")]
    pages = load_pages(tables, sources)
    check_retention(folder, pages)
    details = load_details(folder, pages)
    sitemaps = {}
    wc = warcraft_pages(folder, sitemaps)
    require(len(set(pages).union(x["id"] for x in wc)) == len(pages) + len(wc), "Duplicate resource key")

    files = {k: [p for p in pages.values() if p["category"] in cats] for k, cats in GROUPS.items()}
    covered = [record["id"] for group in files.values() for record in group]
    require(len(covered) == len(pages) and set(covered) == set(pages), "Review category assignments")
    # Keep the reviewed source order. Route keys also contain the URL digest,
    # so a reordered sitemap cannot silently substitute a different URL.
    size = 20618
    for offset in range(0, len(wc), size):
        files[f"warcraft-{offset // size + 1}"] = wc[offset:offset + size]

    def total(k):
        return sum(x.get(k, 0) for x in pages.values())

    manifest = {
        "schema": 1, "pages": len(pages), "warcraft": len(wc), "sources": sources,
        "sections": total("section_links"), "games": total("game_count"), "facts": total("fact_count"),
        "files": [{"name": name, "count": len(data), "categories": dict(Counter(x["category"] for x in data))}
                  for name, data in files.items()],
        "sitemaps": sitemaps,
    }
    if not args.check:
        DEST.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        emit(DEST, name, data, args.check)
    for key, data in sorted(details.items()):
        emit(DEST, f"details-{key}", data, args.check)
    emit(DEST, "manifest", manifest, args.check)
    expected = set(files) | {"manifest"} | {f"details-{key}" for key in details}
    require({p.stem for p in DEST.glob("*.json")} == expected, "Unexpected or missing JSON asset")


if __name__ == "__main__":
    main()
