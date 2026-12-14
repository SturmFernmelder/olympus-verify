"""Offline Forever guide spell, ability and talent evidence (enUS, 1.60.1.71346).

    python guide-spelldata366.py --wow "D:/World of Warcraft" --dll "D:/tools/CascLib.dll" --out "D:/guide-evidence/spells"

Use the same local Windows x64 CascLib build as guide-itemdata366.py.
Only public game tables and the game-data hotfix cache are read. A fresh
installation with different cached updates can yield different records.
The exports are private build inputs. Raw spell strings contain client
variables and are not directly renderable tooltips.
"""
import argparse
import json
import runpy
import struct
from collections import defaultdict
from pathlib import Path


# Use the same local read-only archive adapter as the item exporter.
shared = runpy.run_path(str(Path(__file__).with_name("guide-itemdata366.py")))
Archive, BUILD, require = (shared[key] for key in ("Archive", "BUILD", "require"))
HEADER, SECTION, COLUMN, OFFSET, PAIR, integers = (
    shared[key] for key in ("HEADER", "SECTION", "COLUMN", "OFFSET", "PAIR", "integers")
)

# FileDataID, table hash, layout hash, physical fields. Spell is sparse.
TABLES = {
    "SpellName": (1990283, 0x46C66698, 0x782EE721, (0,)),
    "Spell": (1140089, 0xE111669E, 0xE3D134FB, ()),
    "SpellMisc": (1003144, 0xC603EE28, 0x434B3607, (1, 2, 3, 4, 5, 9, 10)),
    "SpellCastTimes": (1134089, 0xFDBA5A66, 0x75B6BD3A, (0, 1)),
    "SpellRange": (1146820, 0xE051A69C, 0xADA13705, (2, 3, 4)),
    "SpellDuration": (1137828, 0xB423FA7A, 0x4FDF0951, (0, 1, 2, 3)),
    "SpellCooldowns": (1139924, 0xF9F37C57, 0xDC945B8C, (0, 1, 2, 4)),
    "SkillLineAbility": (1266278, 0xFF4446F6, 0x224F7EA0, (3, 4, 6, 8)),
    "TraitDefinition": (4420327, 0xB292AC80, 0x060A9F4C, (4,)),  # spell
    "TraitNode": (4420297, 0xE1432D63, 0xA01A518A, (1, 2, 3)),  # tree, x, y
    "TraitNodeEntry": (4420298, 0x82E8D5D6, 0x733B015D, (1, 2)),  # definition, max ranks
    "TraitNodeXTraitNodeEntry": (4420304, 0xA4379E4E, 0x802ED455, (1, 2)),
}
TREE = {"warrior": 1117, "paladin": 1100, "hunter": 1091, "rogue": 1111, "priest": 1114,
        "shaman": 1082, "mage": 1112, "warlock": 1116, "druid": 1089}
# Abilities with no numeric ID in the older hand-authored class tables.
START = {
    "warrior": (1, [2458, 2457, 71, 355]),
    "hunter": (4, [2973, 75, 883, 2641, 6991, 982, 1515]),
    "warlock": (256, [688, 697]),
    "druid": (1024, [768, 5487, 6795]),
}
# These particular raid spells have updated SpellMisc records but no
# readable SpellName row. The consumer can use the guide's numbered title.
RAID = (1250494, 1302131, 1302770, 1308207)


def cstrings(row):
    *values, padding = row.split(b"\0", 3)
    require(len(values) == 3 and len(padding) <= 3 and not any(padding), "unexpected Spell record")
    return tuple(value.decode("utf8") for value in values)


def decode(read, table):
    _, table_hash, layout, projection = TABLES[table]
    header = read(0, 204)
    h = HEADER.unpack_from(header, 136)
    require(header[:8] == b"WDC5\x05\0\0\0" and h[4:6] == (table_hash, layout), f"{table} layout changed")
    sections = list(SECTION.iter_unpack(read(204, SECTION.size * h[-1])))
    require(len(sections) and sum(s[2] for s in sections) == h[0], "invalid section counts")
    # Only the unencrypted section participates. Record offsets in a
    # string column account for every later section's packed row area.
    key, off, count, strings, end, idsize, relsize, sparse, copies = sections[0]
    require(key == 0 and all(s[0] != 0 for s in sections[1:]), f"{table} section order changed")
    pos = end if sparse else off + count * h[2] + strings
    ids = integers(read(pos, idsize))
    pos += idsize
    copy_ids = list(PAIR.iter_unpack(read(pos, copies * 8)))
    pos += copies * 8
    require(not ids or len(ids) == count, f"{table} ID count changed")
    result = {}
    if sparse:
        require(table == "Spell" and sparse == count and not relsize, "unexpected sparse data")
        offsets = list(OFFSET.iter_unpack(read(pos, sparse * OFFSET.size)))
        row_ids = integers(read(pos + sparse * OFFSET.size, sparse * 4))
        require(set(ids) == set(row_ids), "Spell offsets mismatch")
        data = read(off, end - off)
        for rid, (start, size) in zip(row_ids, offsets):
            require(off <= start and start + size <= end, "invalid Spell offset")
            result[rid] = cstrings(data[start-off:start-off+size])
    else:
        links = {}
        if relsize:
            require(relsize >= 12, "bad relationship header")
            links = {index: parent for parent, index in PAIR.iter_unpack(read(pos + 12, relsize - 12))}
        pos = 204 + SECTION.size * len(sections) + 4 * h[1]
        cols = list(COLUMN.iter_unpack(read(pos, h[14])))
        pos += h[14]
        palettes, common = {}, {}
        for kind in (3, 4, 2):
            for index, col in enumerate(cols):
                if col[3] == kind:
                    if kind == 2:
                        common[index] = dict(PAIR.iter_unpack(read(pos, col[2])))
                    elif kind in (3, 4):
                        palettes[index] = integers(read(pos, col[2]))
                    pos += col[2]

        def field(row, index, rid=None):
            bit, width, _, kind, default, *_ = cols[index]
            require(kind in (0, 1, 2, 3, 4, 5), f"unsupported {table} column packing")
            if kind == 2:
                return common[index].get(rid, default)
            value = (row >> bit) & ((1 << width) - 1)
            if kind == 3:
                return palettes[index][value]
            if kind == 4:
                require(table == "SpellRange" and cols[index][6] == 2, "unexpected range layout")
                return palettes[index][2*value:2*value+2]
            if kind == 5 and value & (1 << (width - 1)):
                value -= 1 << width
            return value

        stride, packed = h[2], count * h[2]
        data = read(off, packed + strings)
        for index in range(count):
            start = index * stride
            row = int.from_bytes(data[start:start+stride], "little")
            rid = ids[index] if ids else field(row, h[10])
            values = tuple(field(row, col, rid) for col in projection)
            if table == "SpellName":
                name = ""
                if values[0]:
                    loc = start + values[0] - (h[0] - count) * stride
                    require(packed <= loc < len(data), "invalid SpellName offset")
                    name = data[loc:data.index(0, loc)].decode("utf8")
                values = name
            elif table in ("SpellMisc", "SpellCooldowns"):
                values = (*values, links[index])
            result[rid] = values
    for dest, src in copy_ids:
        result[dest] = result[src]
    require(len(result) == count + copies, f"duplicate {table} ID")
    print(f"{table}: {len(result)} readable, {sum(s[2]+s[8] for s in sections[1:])} protected rows omitted")
    return result


def unpack_update(table, rid, payload):
    if table == "Spell":
        return cstrings(payload)
    if table == "SpellName":
        require(payload.endswith(b"\0") and payload.count(b"\0") == 1, "bad SpellName hotfix")
        return payload[:-1].decode("utf8")
    if table == "SpellMisc":
        require(len(payload) == 119, "bad SpellMisc hotfix")
        return struct.unpack_from("<5H9xII20xI", payload, 68)
    if table == "SpellCooldowns":
        return struct.unpack("<HII4xII", payload)
    if table == "SpellDuration":
        return struct.unpack("<4i", payload)
    if table in ("SpellRange", "SpellCastTimes"):
        raise ValueError(f"unexpected {table} update")
    if table == "SkillLineAbility":
        require(len(payload) == 57 and payload[:2] == b"\0\0", "bad SkillLineAbility hotfix")
        record, *fields = struct.unpack_from("<IHI2xI4xI", payload, 2)
    elif table == "TraitDefinition":
        require(len(payload) == 23 and payload[:3] == b"\0\0\0", "unsupported talent override")
        record, *fields = struct.unpack_from("<II", payload, 3)
    elif table == "TraitNode":
        require(len(payload) == 25, "bad TraitNode hotfix")
        record, *fields = struct.unpack_from("<4i", payload)
    else:
        require(len(payload) == (17 if table == "TraitNodeEntry" else 16), "bad talent entry update")
        record, *fields = struct.unpack_from("<3i", payload)
    require(record == rid, f"{table} hotfix ID mismatch")
    return tuple(fields)


def apply_hotfixes(tables, data):
    require(struct.unpack_from("<4sII", data) == (b"XFTH", 9, 71346), "expected 71346 hotfix cache")
    by_hash = {spec[1]: name for name, spec in TABLES.items()}
    pos = 44
    while pos < len(data):
        magic, _, _, _, key, rid, size, status = struct.unpack_from("<4s7I", data, pos)
        pos += 32
        require(magic == b"XFTH" and pos + size <= len(data), "bad hotfix record")
        name = by_hash.get(key)
        if name and status == 1:
            tables[name][rid] = unpack_update(name, rid, data[pos:pos+size])
        elif name and status == 2:
            tables[name].pop(rid, None)
        pos += size


def extract_spells(tables):
    names = tables["SpellName"]
    icons = {}
    for difficulty, *_, icon, spell in tables["SpellMisc"].values():
        if difficulty == 0:
            require(spell not in icons or icons[spell] == icon, f"conflicting base icon for {spell}")
            icons[spell] = icon
    skills, class_masks, acquire = defaultdict(set), defaultdict(set), defaultdict(set)
    for skill, spell, mask, method in tables["SkillLineAbility"].values():
        skills[spell].add(skill)
        class_masks[spell].add(mask)
        acquire[spell].add(method)
    spells = {}
    for spell, name in sorted(names.items()):
        if not name:
            continue
        card = spells[spell] = {"name": name, "icon": icons.get(spell) or None}
        for field, value in zip(("rank", "raw", "aura"), tables["Spell"].get(spell, ())):
            if value:
                card[field] = value
        if spell in skills:
            card["skill"] = sorted(skills[spell])
    for spell in RAID:
        if spell not in spells and icons.get(spell):
            spells[spell] = {"name": "", "icon": icons[spell]}
    start = {}
    for cls, (mask, spell_ids) in START.items():
        for spell in spell_ids:
            card = spells[spell]
            require(mask in class_masks[spell] and card.get("raw") and card["icon"],
                    f"missing {cls} ability evidence for {spell}")
            require(card.get("rank") in (None, "Summon", "Shapeshift", "Rank 1"), "later rank")
            start.setdefault(cls, {})[card["name"]] = spell
    # Raptor Strike has two additional rank-one variants with acquisition
    # method 3. Only #2973 is the level-one hunter ability on skill 51.
    require(acquire[2973] == {2} and skills[2973] == {51}, "Raptor Strike changed")
    return spells, start


def canonical(text):
    return text.lower().replace("’", "'")


def extract_talents(tables, spells, source):
    by_tree = defaultdict(list)
    for node, entry in tables["TraitNodeXTraitNodeEntry"].values():
        tree, x, y = tables["TraitNode"][node]
        if tree not in TREE.values():
            continue
        definition, max_rank = tables["TraitNodeEntry"][entry]
        spell, = tables["TraitDefinition"][definition]
        card = spells[spell]
        require(card["icon"], f"missing talent icon {spell}")
        record = dict(id=spell, icon=card["icon"], name=card["name"], definition=definition,
                      tree=tree, node=node, entry=entry, maxRank=max_rank)
        by_tree[tree, canonical(card["name"])].append((record, x, y))

    # The website's talent snapshot predates three Balance slot changes.
    # Match these by both current name and the client's actual grid position.
    balance = {"Improved Wrath": "Starlight Wrath", "Improved Moonfire": "Moon and Stars",
               "Moonfury": "Dreamstate"}
    result = {}
    for cls in source["classes"]:
        key = cls["id"]
        for tree in cls["trees"]:
            for t in tree["talents"]:
                label = t["name"]
                current = balance.get(label, label) if key == "druid" else label
                options = by_tree.pop((TREE[key], canonical(current)), [])
                require(len(options) == 1, f"{key} / {label}: {len(options)} matching talents")
                record, x, y = options[0]
                if current != label:
                    require((x, y) == (420 + 600*t["column"], 1530 + 600*t["row"]),
                            f"Balance slot changed for {label}")
                require(t["id"] not in result, "duplicate guide slug")
                result[t["id"]] = dict(record, guideName=label, scope=f"class/{key}")
    require(len(result) == 467 and not by_tree, "unexpected talent coverage")
    return result


def extract_racials(tables, spells):
    races = {754: "human", 125: "orc", 101: "dwarf", 126: "night-elf", 220: "undead",
             124: "tauren", 753: "gnome", 733: "troll", 2980: "skyborne"}
    classes = {1: "Warrior", 2: "Paladin", 4: "Hunter", 8: "Rogue", 16: "Priest",
               64: "Shaman", 128: "Mage", 256: "Warlock", 1024: "Druid"}
    out = {name: {} for name in races.values()}
    for _, (skill, spell, mask, _) in sorted(tables["SkillLineAbility"].items()):
        # Quickness Passive (#21009) is a hidden trigger. #20582 is the
        # actual named racial in the Night Elf spellbook.
        if skill not in races or spell == 21009:
            continue
        card = spells[spell]
        require(card["icon"] and card.get("raw"), f"incomplete racial {spell}")
        # Empty means there is no class restriction on the ability record.
        allowed = [] if mask in (0, 0xFFFFFFFF) else [
            cls for bit, cls in classes.items() if mask & bit
        ]
        group = out[races[skill]].setdefault(card["name"], [])
        group.append(dict(id=spell, icon=card["icon"], mask=mask, classes=allowed, name=card["name"]))
    for race, abilities in out.items():
        require(len(abilities) == (5 if race == "skyborne" else 4), f"unexpected {race} ability count")
        for variants in abilities.values():
            require(len({v["icon"] for v in variants}) == 1, "racial class variants have differing icons")
    return out


def base_time(value):
    if value % 3600000 == 0:
        return f"{value//3600000} hr"
    if value % 60000 == 0:
        return f"{value//60000} min"
    return f"{value/1000:g} sec"


def unfloat(word):
    return struct.unpack("<f", struct.pack("<I", word))[0]


def extract_facts(tables, spells):
    # These are the unmodified default-difficulty client values. Never
    # project character level, resource spending, buffs, or PvP overrides.
    cooldowns = {}
    for difficulty, category, recovery, aura, spell in tables["SpellCooldowns"].values():
        if difficulty == 0 and not aura and not category and 0 < recovery <= 86400000:
            cooldowns[spell] = recovery
    result = {}
    for difficulty, cast, duration, pvp, distance, minimum, _, spell in tables["SpellMisc"].values():
        card = spells.get(spell)
        if difficulty or not card or "Passive" in card.get("rank", ""):
            continue
        parts = []
        if cast in tables["SpellCastTimes"]:
            base, floor = tables["SpellCastTimes"][cast]
            if base == floor and 0 < base <= 600000:
                parts.append(f"{base_time(base)} cast")
        if distance in tables["SpellRange"]:
            flags, mins, maxs = tables["SpellRange"][distance]
            low, high = unfloat(mins[0]), unfloat(maxs[0])
            if (not flags and mins[0] == mins[1] and maxs[0] == maxs[1]
                    and 0 <= low < high <= 100 and low.is_integer() and high.is_integer()):
                parts.append((f"{int(low)}–" if low else "") + f"{int(high)} yd range")
            elif distance == 2 and flags == 1:
                parts.append("melee range")
        if (duration in tables["SpellDuration"] and not minimum and pvp in (0, duration)
                and "$d" in card.get("raw", "")):
            value, per_level, maximum, per_resource = tables["SpellDuration"][duration]
            if not per_level and not per_resource and 0 < value == maximum <= 86400000:
                parts.append(f"{base_time(value)} duration")
        if spell in cooldowns:
            parts.append(f"{base_time(cooldowns[spell])} cooldown")
        if parts:
            result[spell] = {"lines": ["Base · " + " · ".join(parts)]}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--wow", type=Path, required=True)
    parser.add_argument("--dll", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    builds = {row.split("|")[-3] for row in (args.wow / ".build.info").read_text(encoding="utf8").splitlines()
              if row.endswith("|wowf") and row.split("|")[1] == "1"}
    require(builds == {BUILD}, f"expected active wowf build {BUILD}, got {builds}")
    archive, tables = Archive(args.dll), {}
    with archive.storage(args.wow) as storage:
        for table, (number, *_) in TABLES.items():
            with archive.file(storage, number) as read:
                tables[table] = decode(read, table)
    apply_hotfixes(tables, (args.wow / "_forever_/Cache/ADB/enUS/DBCache.bin").read_bytes())
    spells, start = extract_spells(tables)
    source = Path(__file__).resolve().parents[1] / "public/static/talents/data.json"
    talents = extract_talents(tables, spells, json.loads(source.read_bytes()))
    racials = extract_racials(tables, spells)
    facts = extract_facts(tables, spells)
    args.out.mkdir(parents=True, exist_ok=True)
    for name, rows in (("spells", spells), ("talents", talents), ("starting", start), ("racials", racials),
                       ("spell-facts", facts)):
        print(f"{name}: {len(rows)}")
        (args.out / f"{name}.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf8")


if __name__ == "__main__":
    main()
