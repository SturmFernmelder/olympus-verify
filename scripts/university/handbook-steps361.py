"""Join independent ID observations for quest routing. Reads no account or add-on state."""
import json
from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
repo = Path("worker/public/static/university")
quests = json.loads((repo / "handbook-world360.json").read_text("utf-8"))["quests"]


def records(path):
    section = None
    for line in (root / path).read_text(encoding="utf-8-sig").splitlines():
        if line.startswith('t=db["'):
            section = line.split('"')[1]
        rec = re.fullmatch(r't\[(\d+)\]="([^\t]*)\t(.*)"', line)
        if rec:
            yield section, rec[1], rec[2].replace('\\"', '"'), rec[3]


# Only display a count if both indexes agree on the quest name, type
# and the target ID. Never infer a kill count from an item's drop source.
index = {}
for kind, key, name, fields in records("AtlasQuestIndex.lua"):
    index[kind, key] = (name, fields)


def objects(fields):
    result = set()
    match = re.search(r':objectives(.+?)\d+:parentQuest', fields)
    if match:
        for group in re.finditer(r'(?:^(\()|([123]);)(\(\{.*?\}\))', match[1]):
            kind = {'1': 'Npc', '2': 'Object', '3': 'Item'}[group[2] or '1']
            for target in re.findall(r'{1;(\d+);', group[3]):
                result.add((kind, target))
    return result


def quantities(fields, candidates):
    values = []
    for block in re.findall(r'{3:cnt(\d+);2:id(\d+);[^{}]*?1:t\d+:(item|kill|object)\d*[:}]', fields):
        amount, ident, action = block
        kind = {"kill": "Npc", "item": "Item", "object": "Object"}[action]
        key = (kind, ident)
        if not 0 < int(amount) <= 10000 or key not in candidates or key not in index:
            continue
        title = index[key][0]
        if title:
            values.append([action, title, int(amount)])
    return values


def reward_ids(quest, fields, field):
    # Check both the quest offer and the item's reverse relationship.
    match = re.search(r':'+field+r'\(((?:\(\d+;\d+;\))+)\)', fields)
    if not match:
        return []
    values = []
    for ident, count in re.findall(r'\((\d+);(\d+);\)', match[1]):
        name, details = index.get(("Item", ident), ("", ""))
        links = re.search(r':questRewards\(([\d;]+)\)', details)
        if name and links and quest in links[1].split(';') and int(count) > 0:
            values.append([name, int(ident), int(count)])
    return values


data = {}
for kind, key, name, fields in records("AtlasNomadIndex.lua"):
    if kind != "quests" or key not in quests or quests[key]["name"] != name:
        continue
    source = index.get(("Quest", key))
    if not source or source[0] != name:
        continue
    objective = quantities(fields, objects(source[1]))
    rewards = re.search(r'6:reward{([^}]+)}', fields)
    choice = reward_ids(key, rewards[1], 'choice') if rewards else []
    items = reward_ids(key, rewards[1], 'items') if rewards else []
    if objective or choice or items:
        data[key] = [objective, choice, items]

assert ["kill", "Kobold Vermin", 10] in data["7"][0]
assert len(data["14"][0]) == 3
assert any(row[1] == 279826 for row in data["96381"][1])
assert all(e[0] != "kill" for e in data["176"][0])
out = repo / "handbook-steps361-data.js"
content = "// Factual cross-checks from Forever Atlas. Run scripts/university/handbook-steps361.py to refresh.\n"
content += "// Each quest ID maps to objectives, choice rewards and other rewards. A partial list is possible.\n"
content += "export const stops = {\n" + ",\n".join(
    '  "' + k + '":' + json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    for k, v in sorted(data.items(), key=lambda pair: int(pair[0]))) + "\n};\n"
if '--check' in sys.argv:
    if out.read_text(encoding="utf8") != content:
        raise ValueError("The shipped quest quantities differ from this installed edition.")
else:
    out.write_text(content, encoding="utf8", newline="\n")
print(len(data), "quests", sum(len(v[0]) for v in data.values()), "targets",
      sum(len(v[1])+len(v[2]) for v in data.values()), "reward links")
