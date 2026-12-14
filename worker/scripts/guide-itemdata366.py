"""Offline guide evidence for enUS WoW Forever 1.60.1.71346.

Run with 64-bit Python 3.10+ on Windows and a matching, trusted CascLib.dll
(x64 Release build of https://github.com/ladislav-zezula/CascLib). Point
--wow at the installed game root containing .build.info. Example:

    python guide-itemdata366.py --wow "D:/World of Warcraft" --dll "D:/tools/CascLib.dll" --out D:/guide-evidence

Add --hotfixes to also process this build's enUS DBCache.bin if available.
Its supplemental coverage varies with which items this client has fetched.
Conflicting tooltips are reported separately and never overwrite base data.
Add --gearquest to include the installed GearQuest Forever static stat
index. Numeric fields only. Random suffixes and potential bonuses excluded.

Reads the active wowf CASC storage. Input file IDs, WDC5 layouts and
physical field positions below refer to this exact build. Check against
WoWDBDefs (https://github.com/wowdev/WoWDBDefs) before changing them.
Unopenable encrypted sections are counted, never inferred. No player
records, SavedVariables, web requests, database access or runtime imports.
"""
import argparse
import ctypes as c
import json
import os
import re
import struct
from collections import defaultdict
from contextlib import contextmanager
from pathlib import Path


BUILD = "1.60.1.71346"
U32 = struct.Struct("<I")
PAIR = struct.Struct("<II")
HEADER = struct.Struct("<9I2H7I")
SECTION = struct.Struct("<Q8I")
COLUMN = struct.Struct("<HHIIIII")
OFFSET = struct.Struct("<IH")
# FileDataID, layout, projected physical column indexes.
TABLES = {
    "Item": (841626, 0x9A2A4834, (7, 0, 1, 3)),  # Icon, class, subclass, inventory type
    "ItemAppearance": (982462, 0x481C4281, (2,)),  # DefaultIconFileDataID
    "ItemModifiedAppearance": (982457, 0x03A6C979, (1, 2, 3)),  # item, modifier, appearance
    "ItemSparse": (1572924, 0x6FCC3191, ()),
    "QuestV2": (1139443, 0x1854BDB9, ()),  # ID only, no title or objective text
}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def integers(data):
    return [n for (n,) in U32.iter_unpack(data)]


class Archive:
    def __init__(self, dll):
        self.api = c.WinDLL(str(dll.resolve(strict=True)), use_last_error=True)
        ptr, uint = c.c_void_p, c.c_uint32
        signatures = {
            "CascOpenStorage": (c.c_char_p, uint, c.POINTER(ptr)),
            "CascCloseStorage": (ptr,),
            "CascOpenFile": (ptr, ptr, uint, uint, c.POINTER(ptr)),
            "CascCloseFile": (ptr,),
            "CascReadFile": (ptr, ptr, uint, c.POINTER(uint)),
            "CascSetFilePointer64": (ptr, c.c_int64, c.POINTER(c.c_uint64), uint),
        }
        for name, args in signatures.items():
            getattr(self.api, name).argtypes = args

    @contextmanager
    def storage(self, root):
        storage = c.c_void_p()
        product = os.fsencode(str(root.resolve(strict=True)) + "*wowf")
        if not self.api.CascOpenStorage(product, 2, c.byref(storage)):
            raise c.WinError(c.get_last_error())
        try:
            yield storage
        finally:
            self.api.CascCloseStorage(storage)

    @contextmanager
    def file(self, storage, number):
        handle = c.c_void_p()
        if not self.api.CascOpenFile(storage, number, 2, 3, c.byref(handle)):
            raise c.WinError(c.get_last_error())

        def read(start, length):
            if not length:
                return b""
            if not self.api.CascSetFilePointer64(handle, start, None, 0):
                raise c.WinError(c.get_last_error())
            buf, size = c.create_string_buffer(length), c.c_uint32()
            if not self.api.CascReadFile(handle, buf, length, c.byref(size)):
                raise c.WinError(c.get_last_error())
            require(size.value == length, "short CASC read")
            return buf.raw

        try:
            yield read
        finally:
            self.api.CascCloseFile(handle)


def sparse_item(row):
    # Five NUL-terminated localized strings precede 302 fixed bytes and
    # up to three alignment bytes. The display name is string five.
    *strings, fields = row.split(b"\0", 5)
    require(len(strings) == 5 and 302 <= len(fields) <= 305 and not any(fields[302:]),
            "unexpected ItemSparse record shape")
    name = strings[4].decode("utf-8")
    level, = struct.unpack_from("<H", fields, 280)
    minimum, _, quality = struct.unpack_from("<bBB", fields, 298)
    require(name and minimum >= 0 and quality <= 7, "invalid sparse fields")
    delay, = struct.unpack_from("<H", fields, 272)
    rank, skill = struct.unpack_from("<HH", fields, 276)
    classes, = struct.unpack_from("<h", fields, 282)
    return {"name": name, "level": level, "min": minimum, "quality": quality,
            "bind": fields[293], "slot": fields[299], "delay": delay,
            "classes": classes, "bag": fields[295], "rank": rank, "skill": skill}


def gearquest(wow):
    # StatPercentEditor holds budget percentages, not player-facing points.
    # Use the installed static GearQuest stat records instead of displaying
    # those raw values or selecting one of an item's possible random suffixes.
    path = wow / "_forever_/Interface/AddOns/GearQuestForever_ItemStats/Data.ItemStats.generated.lua"
    source = path.read_text(encoding="utf-8").split("GQ.Data.itemStats = {", 1)[1].split("\n}", 1)[0]
    rows = {}
    for line in source.splitlines():
        if not line.strip():
            continue
        m = re.fullmatch(r"\s*\[(\d+)\]=\{([^{}]+)\},\s*", line)
        require(m, "unknown GearQuest format")
        rid, body = int(m[1]), m[2]
        stats = {}
        for pair in body.split(","):
            key, value = pair.split("=", 1)
            if key == "kind":
                continue
            require(re.fullmatch(r"-?\d+(?:\.\d+)?", value) and key not in stats, "invalid stat value")
            stats[key] = float(value) if "." in value else int(value)
        require(rid not in rows and stats.get("ilvl"), "duplicate item or missing level")
        rows[rid] = stats
    require(len(rows) > 0, "missing GearQuest stats")
    return rows


def decode(read, table):
    _, layout, projection = TABLES[table]
    head = read(0, 204)
    h = HEADER.unpack_from(head, 136)
    require(head[:8] == b"WDC5\x05\0\0\0" and h[5] == layout, f"{table} layout changed")
    sections = list(SECTION.iter_unpack(read(204, SECTION.size * h[-1])))
    require(sum(s[2] for s in sections) == h[0], "row count mismatch")
    stride = h[2]
    pos = 204 + SECTION.size * len(sections) + 4 * h[1]
    cols = list(COLUMN.iter_unpack(read(pos, h[14])))
    pos += h[14]
    common, pallets = {}, {}
    for kind in (3, 4, 2):  # pallet data, then common data
        for i, col in enumerate(cols):
            if col[3] == kind:
                if kind == 2:
                    common[i] = dict(PAIR.iter_unpack(read(pos, col[2])))
                if kind == 3 and i in projection:
                    pallets[i] = integers(read(pos, col[2]))
                pos += col[2]

    def field(row, col, rid=None):
        bit, width, _, kind, default, *_ = cols[col]
        if kind == 2:
            return common[col].get(rid, default)
        require(kind in (1, 3, 5) and width, "unexpected packing of projected field")
        raw = (row >> bit) & ((1 << width) - 1)
        if kind == 3:
            return pallets[col][raw]
        if kind == 5 and raw & (1 << (width - 1)):
            raw -= 1 << width
        return raw

    directories = {}
    for key, start, *_ in sections:
        if key:
            size, = U32.unpack(read(pos, 4))
            directories[start] = set(integers(read(pos + 4, 4 * size)))
            pos += 4 + 4 * size
    require(pos == sections[0][1], "invalid WDC5 data boundary")
    found, aliases, skipped = {}, {}, set()
    for key, start, count, strings, end, id_size, rel, sparse, copies in sections:
        require((table == "ItemSparse") == bool(sparse), "unexpected offset map")
        require(sparse in (0, count) and id_size in (0, 4 * count), "unsupported ID table")
        require(rel == (12 + count * 8 if table == "ItemModifiedAppearance" else 0),
                "unexpected relationship table")
        ids_at = (end - start if sparse else stride * count) + strings
        aliases_at = ids_at + id_size
        offsets_at = aliases_at + 8 * copies
        try:
            block = read(start, offsets_at + rel + 10 * sparse)
        except OSError as error:
            if not key or error.winerror != 6002:
                raise
            require(len(directories[start]) == count + copies, "invalid encrypted section")
            skipped.update(directories[start])
            continue
        ids = integers(block[ids_at:aliases_at])
        if sparse:
            ids2_at = offsets_at + OFFSET.size * sparse
            require(ids == integers(block[ids2_at:]), "offset IDs disagree")
            offsets = list(OFFSET.iter_unpack(block[offsets_at:ids2_at]))
        current = []
        for j in range(count):
            if sparse:
                offset, size = offsets[j]
                require(start <= offset < offset + size <= end, "invalid sparse interval")
                rid = ids[j]
                facts = sparse_item(block[offset - start:offset - start + size])
            else:
                row = int.from_bytes(block[j * stride:(j + 1) * stride], "little")
                rid = ids[j] if ids else field(row, h[10])
                facts = tuple(field(row, col, rid) for col in projection)
            require(h[6] <= rid <= h[7] and rid not in found, "invalid record ID")
            found[rid] = facts
            current.append(rid)
        for dst, src in PAIR.iter_unpack(block[aliases_at:offsets_at]):
            require(h[6] <= dst <= h[7] and dst not in aliases, "invalid copy ID")
            aliases[dst] = src
            current.append(dst)
        if key:
            require(set(current) == directories[start], "section does not match ID inventory")
        if rel:
            pairs = list(PAIR.iter_unpack(block[-rel + 12:]))
            require({j for _, j in pairs} == set(range(count)), "incomplete item relationships")
            for parent, j in pairs:
                require(found[current[j]][0] == parent, "modified appearance parent mismatch")
    for dst, src in aliases.items():
        require(dst not in found and src in found, "unresolved copy source")
        found[dst] = found[src]
    expected = sum(s[2] + s[-1] for s in sections)
    require(len(found.keys() | skipped) == expected, "inconsistent record inventory")
    print(f"{table}: {len(found)} readable, {len(aliases)} of these copies, {len(skipped)} encrypted")
    return found


# DBCache.bin contains client hotfixes for many tables. Read the two
# item tables only. No characters, chat, account data or login state.
HOTFIX = struct.Struct("<4s7I")
ITEM_HASH, SPARSE_HASH = 0x50238EC2, 0x919BE54E


def cache_supplements(blob, items, base):
    require(struct.unpack_from("<4sII", blob) == (b"XFTH", 9, 71346), "unexpected hotfix build")
    pos = 44
    rows = {ITEM_HASH: defaultdict(list), SPARSE_HASH: defaultdict(list)}
    while pos < len(blob):
        tag, product, patch, group, table, rid, size, status = HOTFIX.unpack_from(blob, pos)
        pos += HOTFIX.size
        require(tag == b"XFTH" and pos + size <= len(blob), "truncated hotfix cache")
        if table in rows and rid in items and product == 91:
            rows[table][rid].append((patch, group, status, blob[pos:pos + size]))
        pos += size

    def active(records):
        # Zero-length misses may precede a successful fetch. Require
        # positive final data. A deletion or unknown state is not a miss.
        return (records and records[-1][2] == 1 and
                all((s == 1 and data) or (s == 3 and not data) for _, _, s, data in records))

    additional, corroborated, conflicts = {}, {}, {}
    for rid, sparse in rows[SPARSE_HASH].items():
        direct = rows[ITEM_HASH].get(rid)
        if not (active(sparse) and active(direct) and sparse[-1][:2] == direct[-1][:2]):
            continue
        # Cross-check Item identity and inventory fields in both formats.
        if any(len(r) != 43 or (U32.unpack_from(r, 13)[0], U32.unpack_from(r, 0)[0],
                                r[4], r[6]) != items[rid]
               for _, _, status, r in direct if status == 1):
            continue
        facts = [sparse_item(r) for _, _, status, r in sparse if status == 1]
        if any(record != facts[-1] for record in facts):
            continue
        if rid in base:
            if base[rid] != facts[-1]:
                conflicts[rid] = facts[-1]
        elif any(p == 0xFFFFFFFF and s == 3 for p, _, s, _ in sparse + direct):
            # Keep the subset with an unversioned miss distinct.
            corroborated[rid] = facts[-1]
        else:
            additional[rid] = facts[-1]
    return {"item-hotfix": additional, "item-corroborated": corroborated, "item-conflicts": conflicts}


def icon_map(items, appearances, modified):
    # A base item icon wins. Only use an unambiguous default (modifier 0)
    # appearance when the item explicitly lacks a base icon.
    defaults = defaultdict(set)
    for item, mod, appearance in modified.values():
        if mod == 0:
            defaults[item].add(appearances.get(appearance, (0,))[0])
    icons = {}
    for item, (icon, *_) in items.items():
        if icon == 0 and len(defaults.get(item, ())) == 1:
            icon, = defaults[item]
        if icon > 0:
            icons[item] = icon
    return icons


# QuestV2 records prove ID presence only. Separate editorial facts were
# cross-checked against installed ForeverAtlas AtlasQuestIndex, QuestEvidenceData,
# QuestReviewData, QuestCompletist Forever qcQuestData and ForeverDungeonJournal
# QuestChains, QuestUpdates and Raids. A test in the title can be a real quest.
# Keep obsolete and anonymous rows explicit. Never assign them a similar name.
QUESTS = {
    1149: ("Test of Faith",
        "Horde · Quest level 26 · Requires level 25",
        "Leap from the planks above Thousand Needles. Return to Dorn Plainstalker.",
        "Next · #1150"),
    1150: ("Test of Endurance",
        "Horde · Quest level 30 · Requires level 25",
        "Deliver Grenka's Claw to Dorn Plainstalker in Thousand Needles.",
        "Previous · #1149",
        "Next · #1151"),
    1151: ("Test of Strength",
        "Horde · Quest level 30 · Requires level 25",
        "Take the Fragments of Rok'Alim to Dorn Plainstalker in Thousand Needles.",
        "Previous · #1150",
        "Next · #1152"),
    1152: ("Test of Lore",
        "Horde · Quest level 30 · Requires level 25",
        "From Dorn Plainstalker, head to Braug Dimspirit at Talondeep Path in Stonetalon Mountains.",
        "Previous · #1151",
        "Next · #1154"),
    1154: ("Test of Lore",
        "Horde · Quest level 30 · Requires level 25",
        "Retrieve Legacy of the Aspects for Braug Dimspirit at Talondeep Path.",
        "Previous · #1152",
        "Next · #6627"),
    1156: ("Quest #1156",
        "Quest record present in the client. No confirmed title or route."),
    1159: ("Test of Lore",
        "Horde · Quest level 30 · Requires level 25",
        "Leave Braug Dimspirit and speak to Parqual Fintallas in Undercity.",
        "Previous · #6627",
        "Next · #1160"),
    1160: ("Test of Lore",
        "Horde · Quest level 36 · Requires level 25",
        "Retrieve The Beginnings of the Undead Threat from the Scarlet Monastery Library for Parqual Fintallas in Undercity.",
        "Previous · #1159",
        "Next · #6628"),
    1654: ("The Test of Righteousness",
        "Alliance · Paladin · Quest level 22 · Requires level 20",
        "Jordan Stilwell needs Whitestone Oak Lumber, Bailor's Refined Ore Shipment, Jordan's Smithing Hammer and a Kor Gem.",
        "Previous · #1653",
        "Next · #1806"),
    1806: ("The Test of Righteousness",
        "Alliance · Paladin · Quest level 22 · Requires level 20",
        "Stay at the Ironforge gates while Jordan Stilwell forges Verigan's Fist.",
        "Previous · #1654"),
    2868: ("Quest #2868",
        "Quest record present in the client. No confirmed title or route."),
    2971: ("Quest #2971",
        "Quest record present in the client. No confirmed title or route."),
    3366: ("The Glowing Shard",
        "Quest level 25 · Requires level 15"),
    3911: ("The Last Element",
        "Quest level 54 · Requires level 48"),
    4299: ("Quest #4299",
        "Quest record present in the client. No confirmed title or route."),
    5383: ("Krastinov's Bag of Horrors",
        "Quest level 60 · Requires level 55"),
    5528: ("The Gordok Taste Test",
        "Quest level 60",
        "Starts and ends with Stomper Kreeg in Dire Maul."),
    5669: ("<NYI> A Blessing of Light",
        "Priest · Quest level 15 · Requires level 15",
        "Marked NYI in the quest index. No playable route confirmed."),
    5670: ("<NYI> A Blessing of Light",
        "Priest · Quest level 15 · Requires level 15",
        "Marked NYI in the quest index. No playable route confirmed."),
    5671: ("<NYI> A Blessing of Light",
        "Priest · Quest level 15 · Requires level 15",
        "Marked NYI in the quest index. No playable route confirmed."),
    5686: ("<NYI> The Light Protects You",
        "Priest · Quest level 25 · Requires level 25",
        "Marked NYI in the quest index. No playable route confirmed."),
    5687: ("<NYI> The Light Protects You",
        "Priest · Quest level 25 · Requires level 25",
        "Marked NYI in the quest index. No playable route confirmed."),
    5691: ("<NYI> <TXT> In the Dark it was Created",
        "Priest · Quest level 15 · Requires level 15",
        "Marked NYI in the quest index. No playable route confirmed."),
    5692: ("<NYI> In the Dark It was Created",
        "Priest · Quest level 15 · Requires level 15",
        "Marked NYI in the quest index. No playable route confirmed."),
    5693: ("<NYI> In the Dark It was Created",
        "Priest · Quest level 15 · Requires level 15",
        "Marked NYI in the quest index. No playable route confirmed."),
    5704: ("<NYI> <TXT> Undead Priest Robe",
        "Priest · Quest level 25 · Requires level 25",
        "Marked NYI in the quest index. No playable route confirmed."),
    5705: ("<NYI> No Longer a Shadow",
        "Priest · Quest level 25 · Requires level 25",
        "Marked NYI in the quest index. No playable route confirmed."),
    5706: ("<NYI> No Longer a Shadow",
        "Priest · Quest level 25 · Requires level 25",
        "Marked NYI in the quest index. No playable route confirmed."),
    5707: ("<NYI> <TXT> Flirting With Darkness",
        "Priest · Quest level 35 · Requires level 35",
        "Marked NYI in the quest index. No playable route confirmed."),
    5708: ("<NYI> Flirting With Darkness",
        "Priest · Quest level 35 · Requires level 35",
        "Marked NYI in the quest index. No playable route confirmed."),
    5709: ("<NYI> Flirting With Darkness",
        "Priest · Quest level 35 · Requires level 35",
        "Marked NYI in the quest index. No playable route confirmed."),
    6201: ("Quest #6201",
        "Quest record present in the client. No confirmed title or route."),
    6582: ("The Test of Skulls, Scryer",
        "Horde · Quest level 60 · Requires level 55",
        "Hunt Scryer in Winterspring. Return the skull to Emberstrife in Dustwallow Marsh.",
        "Previous · #6570"),
    6583: ("The Test of Skulls, Somnus",
        "Horde · Quest level 60 · Requires level 55",
        "Bring Somnus's skull to Emberstrife in Dustwallow Marsh.",
        "Previous · #6570"),
    6584: ("The Test of Skulls, Chronalis",
        "Horde · Quest level 60 · Requires level 55",
        "Defeat Chronalis at the Caverns of Time in Tanaris. Take the skull to Emberstrife.",
        "Previous · #6570"),
    6585: ("The Test of Skulls, Axtroz",
        "Horde · Quest level 60 · Requires level 55",
        "Find Axtroz at Grim Batol. Return the skull to Emberstrife in Dustwallow Marsh.",
        "Previous · #6582, #6583, #6584",
        "Next · #6601"),
    6627: ("Test of Lore",
        "Horde · Quest level 30 · Requires level 25",
        "Answer Braug Dimspirit's question, then talk to him again at Talondeep Path.",
        "Previous · #1154",
        "Next · #1159"),
    6628: ("Test of Lore",
        "Horde · Quest level 30 · Requires level 25",
        "Answer Parqual Fintallas's question, then talk to him again in Undercity.",
        "Previous · #1160",
        "Next · #1394"),
    9030: ("Anthion's Parting Words",
        "Alliance · Quest level 60"),
    9051: ("Toxic Test",
        "Druid · Quest level 52 · Requires level 50",
        "Use the Devilsaur Barb on a Devilsaur and report back to Torwa Pathfinder in Un'Goro Crater.",
        "Previous · #9052",
        "Next · #9053"),
    80131: ("Quest #80131",
        "Quest record present in the client. No confirmed title or route."),
    82081: ("A Broken Ritual",
        "Sunken Temple quest entry. No level or turn-in confirmed."),
    84548: ("Garona: A Study on Stealth and Treachery",
        "Requires level 54"),
    84549: ("The Arcanist's Cookbook",
        "Quest level 60"),
    84550: ("Codex of Defense",
        "Requires level 54"),
    84551: ("The Light and How To Swing It",
        "Quest level 60"),
    93314: ("The Gods of the Summit",
        "Quest level 60 · Requires level 60",
        "Find Jereman after Bandalar. Explore the Verdant Labyrinth, the Undergrove and the Southern Peaks."),
    97267: ("Unsullied Owl Statuette",
        "Quest level 60 · Requires level 60",
        "Start with the Unsullied Owl Statuette in Barrow Deeps. Deliver it to Thera Duskwhisper in Winterspring (52.9, 40.4)."),
    98830: ("The Broken Glaive",
        "Quest level 60 · Requires level 52"),
    98910: ("Darkspear's Basic Care Package",
        "Horde · Quest level 39 · Levels 30-39"),
    98911: ("Darkspear's Standard Care Package",
        "Horde · Quest level 49 · Levels 40-49"),
    98912: ("Darkspear's Advanced Care Package",
        "Horde · Quest level 60 · Requires level 50"),
    98913: ("Theramore Basic Care Package",
        "Alliance · Quest level 39 · Levels 30-39"),
    98914: ("Theramore Standard Care Package",
        "Alliance · Quest level 49 · Levels 40-49",
        "Alternate label in the quest index: Darkspear's Standard Care Package. Check the faction and quest number."),
    98915: ("Theramore Advanced Care Package",
        "Alliance · Quest level 60 · Requires level 50",
        "Alternate label in the quest index: Darkspear's Advanced Care Package. Check the faction and quest number."),
}


def quest_cards(quest_ids):
    require(set(QUESTS) <= quest_ids, "recheck supplemental quest facts against this build")
    cards = {key: {"name": name, "lines": lines} for key, (name, *lines) in QUESTS.items()}
    # AtlasQuestIndex Quest[4604].preQuestSingle lists this alternative but
    # there is no independent QuestV2 title to display for it.
    require(2955 not in quest_ids, "review the Sparklematic alternative")
    cards[2955] = {
        "name": "Quest #2955",
        "lines": ["Listed as an alternative prerequisite for More Sparklematic Action (#4604), alongside #4605 and #4606.",
                  "No standalone record in this client."],
    }
    return cards


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--wow", type=Path, required=True)
    parser.add_argument("--dll", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--hotfixes", action="store_true", help="Read only matching enUS item hotfixes")
    parser.add_argument("--gearquest", action="store_true", help="Include installed GearQuest static equipment data")
    args = parser.parse_args()
    builds = {line.split("|")[-3] for line in (args.wow / ".build.info").read_text(encoding="utf-8").splitlines()
              if line.endswith("|wowf") and line.split("|")[1] == "1"}
    require(builds == {BUILD}, f"expected active wowf build {BUILD}, got {builds}")
    archive, tables = Archive(args.dll), {}
    with archive.storage(args.wow) as storage:
        for name, (file_id, _, _) in TABLES.items():
            with archive.file(storage, file_id) as read:
                tables[name] = decode(read, name)
    icons = icon_map(tables["Item"], tables["ItemAppearance"], tables["ItemModifiedAppearance"])
    output = {
        "item-icons": icons,
        "item-types": {rid: details[1:] for rid, details in tables["Item"].items()},
        "item-ids": sorted(set(icons.values())),
        "item-data": tables["ItemSparse"],
        "quest-ids": sorted(tables["QuestV2"]),
        "quests": quest_cards(tables["QuestV2"].keys()),
    }
    if args.hotfixes:
        cache = args.wow / "_forever_" / "Cache" / "ADB" / "enUS" / "DBCache.bin"
        output.update(cache_supplements(cache.read_bytes(), tables["Item"], tables["ItemSparse"]))
    if args.gearquest:
        output["gearquest"] = gearquest(args.wow)
    args.out.mkdir(parents=True, exist_ok=True)
    for name, data in output.items():
        print(f"{name}: {len(data)}")
        (args.out / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, sort_keys=True) + "\n",
                                               encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
