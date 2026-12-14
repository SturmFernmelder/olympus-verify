"""Resolve the guide's hunter pet abilities to usable client spell ranks.

Run guide-spelldata366.py first. Then pass the same --wow, --dll and
--out paths. This reads the installed enUS SkillLine table, the spell
export with SkillLineAbility joins, and the hunter guide. The output,
pets.json, uses exact guide labels and arrays ordered by spell rank.
"""
import argparse
import json
import runpy
from collections import defaultdict
from pathlib import Path


shared = runpy.run_path(str(Path(__file__).with_name("guide-itemdata366.py")))
Archive, BUILD, require, HEADER, SECTION, COLUMN, U32 = (
    shared[k] for k in ("Archive", "BUILD", "require", "HEADER", "SECTION", "COLUMN", "U32")
)
GUIDE = Path(__file__).resolve().parents[1] / "public/static/university/volumes/class-hunter.json"


def skill_names(read):
    head = read(0, 204)
    h = HEADER.unpack_from(head, 136)
    require(head[:8] == b"WDC5\x05\0\0\0" and h[4:6] == (0xB53DC9D6, 0x6763217C)
            and h[-1] == 1 and h[10] == 5 and h[8] == 1, "unexpected enUS SkillLine layout")
    key, offset, n, strings, _, ids, rel, sparse, copies = SECTION.unpack(read(204, SECTION.size))
    require(n == h[0] and not any((key, ids, rel, sparse, copies)), "SkillLine section changed")
    columns = list(COLUMN.iter_unpack(read(204 + SECTION.size + h[1] * 4, h[14])))
    require(columns[0][:4] == (0, 32, 0, 0) and columns[5][:4] == (160, 13, 0, 5),
            "SkillLine packing changed")
    stride = h[2]
    data = read(offset, n * stride + strings)
    result = {}
    for row in range(0, n * stride, stride):
        identity = U32.unpack_from(data, row + 20)[0] & 0x1FFF
        delta, = U32.unpack_from(data, row)
        require(h[6] <= identity <= h[7] and identity not in result, "invalid SkillLine ID")
        if delta:
            start = row + delta
            require(n * stride <= start < len(data), "invalid SkillLine display name")
            result[identity] = data[start:data.index(0, start)].decode("utf8")
    return result


def resolve(rows, spells, skills):
    # Bind to the pet family, excluding Beast Training copies, player
    # abilities and enemy spells even when all display names are identical.
    index = defaultdict(list)
    for number, card in spells.items():
        index[card["name"].replace("’", "'")].append((int(number), card))
    result = {}
    for family, ability, _ in rows:
        # In 71346 the client spells this family's skill line "Crocilisk".
        label = "Pet - " + ("Crocilisk" if family == "Crocolisk" else family)
        family_ids = {k for k, name in skills.items() if name == label}
        if family == "Crocolisk":
            require(family_ids == {212}, "check Crocolisk family spelling")
        ranks = {}
        for number, card in index[ability.replace("’", "'")]:
            if not family_ids.intersection(card.get("skill", ())):
                continue
            title = card.get("rank", "")
            require(title.startswith("Rank ") and card.get("icon") and card.get("raw"),
                    f"incomplete {family} {ability} spell {number}")
            rank = int(title.removeprefix("Rank "))
            require(rank not in ranks, f"ambiguous {family} {ability} rank {rank}")
            ranks[rank] = number
        require(ranks and set(ranks) == set(range(1, len(ranks) + 1)), f"missing {family} {ability} rank")
        require(ability not in result, f"shared ability {ability} needs a family key")
        result[ability] = [ranks[n] for n in sorted(ranks)]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wow", type=Path, required=True)
    parser.add_argument("--dll", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    builds = {line.split("|")[-3] for line in (args.wow / ".build.info").read_text(encoding="utf8").splitlines()
              if line.endswith("|wowf") and line.split("|")[1] == "1"}
    require(builds == {BUILD}, "wrong wowf build")
    archive = Archive(args.dll)
    with archive.storage(args.wow) as storage, archive.file(storage, 1240935) as read:
        skills = skill_names(read)
    guide = json.loads(GUIDE.read_text(encoding="utf8"))
    rows = [row for section in guide["sections"] if section.get("columns") == ["Family", "Ability", "Practice"]
            for row in section["rows"]]
    require(rows, "hunter pet table missing")
    spells = json.loads((args.out / "spells.json").read_text(encoding="utf8"))
    result = resolve(rows, spells, skills)
    (args.out / "pets.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf8")
    print(f"Hunter pets: {len(result)} abilities, {sum(map(len, result.values()))} ranked spells")


if __name__ == "__main__":
    main()
