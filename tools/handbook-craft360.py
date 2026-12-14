"""Regenerate ingredient and skill facts from a local Forever Atlas 1.36.1 folder.
Read the numeric 1.60.1.71091 RecipeLedger rows and Blizzard's English game names
without executing addon code, importing other guide routes or reading player data.
"""
import collections
import json
import pathlib
import re
import sys

directory = pathlib.Path(sys.argv[1])
output = pathlib.Path(__file__).resolve().parents[1] / "worker/public/static/university/handbook-craft360-data.js"
data = (directory / "AtlasLedgerData.lua").read_text("utf8")
license_text = data.split("--[[\n")[1].split("\n]]")[0]
if "MIT License" not in license_text or "*/" in license_text or 'build = "1.60.1.71091"' not in data:
    raise ValueError("Check the license and game edition before refreshing")


def names(block):
    body = data.split(block + " = {")[1].split("\n}")[0]
    return {int(m[1]): m[2] for m in re.finditer(r'^\[(\d+)\]="(.+?)",', body, re.M)}


items = names("ns.AtlasCompanionItemNames")
spells = names("ns.AtlasCompanionSpellNames")
categories = {int(m[1]): m[2] for m in re.finditer(r'^    \[(\d+)\] = \{ "([^"]+)"', data.split('  recipes = {')[0], re.M)}
lines = {129: "first-aid", 164: "blacksmithing", 165: "leatherworking", 171: "alchemy",
         185: "cooking", 197: "tailoring", 202: "engineering", 333: "enchanting",
         356: "fishing", 186: "mining", 182: "herbalism", 393: "skinning"}
# The Atlas trade-camp survey records offers from both vendors. Omit offers where
# the price or reputation gate varies by faction. Auction prices remain out of scope.
favor = {}
for line in (directory / "RecipeFavorData.lua").read_text("utf8").split("A.RecipeFavorOffers = {")[1].splitlines():
    if m := re.match(r"    \[(\d+)\]=\{\{\d+,(\d+)(,\d+)?\},\{\d+,(\d+)(,\d+)?\}\},", line):
        if m[2] == m[4] and m[3] == m[5]:
            favor[int(m[1])] = [int(m[2]), int((m[3] or ",0")[1:])]
yields = {int(k): int(v) for k, v in re.findall(r"\[(\d+)\] = (\d+),", data.split("  yields = {")[1].split("\n  }")[0])}
outputs = {}
records = collections.defaultdict(list)
line_id = None
for line in data.split("\n  recipes = {")[1].split("\n  yields")[0].splitlines():
    if match := re.match(r"^    \[(\d+)\] = \{", line):
        line_id = int(match[1])
        continue
    if not line.startswith("      {") or line_id not in lines:
        continue
    row = json.loads(line.strip().rstrip(",").replace("{", "[").replace("}", "]"))
    spell, category, minimum, yellow, gray, _, books = row[:7]
    materials = row[15]
    if spell not in spells or len(materials) % 2 or not materials:
        raise ValueError(spell)
    if row[7] and row[7] in items:
        outputs[spell] = [row[7], yields.get(spell, 1), items[row[7]]]
    book = next((b for b in books if b in favor), books[0] if books else 0)
    bill = ", ".join(f"{qty} × {items.get(item, 'item ' + str(item))}" for item, qty in zip(materials[::2], materials[1::2]))
    records[lines[line_id]].append([spell, spells[spell], minimum, yellow, gray, book, bill,
                                    categories[category], *favor.get(book, [])])
result = ["/* " + license_text + "\n*/",
          "// Game recipes from Forever Atlas. Regenerate with tools/handbook-craft360.py.",
          "// Spell, name, skill field, yellow, gray, teaching item, ingredients, category, optional Favor and reputation.",
          "export const formulas = {"]
for key, rows in records.items():
    result.append('  "' + key + '": [')
    for row in sorted(rows, key=lambda r: (r[3], r[4], r[1])):
        result.append('    ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + ',')
    result.append("  ],")
result.append("};")
gear = []
for line in (directory / "FishingGearData.lua").read_text("utf8").splitlines():
    item = re.match(r'    \[(\d+)\] = \{name=', line)
    bonus = re.search(r'bonus=(\d+)', line)
    if item and bonus and int(item[1]) in items:
        kind = re.search(r'kind="(\w+)"', line)[1]
        params = dict(re.findall(r'(level|skill|duration)=(\d+)', line))
        gear.append([int(item[1]), items[int(item[1])].replace(chr(92) + chr(34), chr(34)), kind, int(bonus[1]),
                     *(int(params.get(field, 0)) for field in ("skill", "level", "duration"))])
if not yields or len(gear) < 20:
    raise ValueError("Check output quantities and the FishingGearData revision")
result.append("// Spell to product index. Item ID, expected count and name.")
result.append("export const products = {")
for k, row in sorted(outputs.items()):
    result.append(f"  {k}: " + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + ",")
result.append("};")
result.append("// FishingGearData. Item, name, type, bonus, skill, level and duration.")
result.append("export const gear = " + json.dumps(gear, ensure_ascii=False, separators=(',', ':')) + ";")
# Curated high-level item references. Keep missing sources empty. They cannot
# establish that an item is unavailable or that another item drops from a boss.
atlas = (directory / "AtlasQuestIndex.lua").read_text("utf8")
def refs(key):
    content = atlas.split(f't=db["{key}"]')[1].split('\nt=db[')[0]
    return {int(i): (n, row) for i, n, row in re.findall(r'^t\[(\d+)\]="([^\t\n]+)\t([^\n]+)', content, re.M)}
creatures, quests = refs("Npc"), refs("Quest")
high = []
for i, (label, fields) in refs("Item").items():
    if i < 250000 or i >= 300000 or not re.search("5:class[24];",fields):
        continue
    il = int(re.search(r"9:itemLevel(\d+);",fields)[1])
    if il < 60 or re.search(r'\[(?:DNT|PH)\]|placeholder|unused|debug|^test',label,re.I):
        continue
    level = int(re.search(r"13:requiredLevel(\d+);",fields)[1])
    leads = []
    for field, dataref, kind in (("npcDrops",creatures,"Creature"),("questRewards",quests,"Quest")):
        found = re.search(field+r"\(([\d;]+)\)", fields)
        if found:
            for target in found[1].strip(";").split(";"):
                leads.append(kind+" #"+target+" "+dataref.get(int(target),("",))[0])
    high.append([i,label,il,level,", ".join(leads)])
result.append("// High-level equipment observations. See Forever Atlas AtlasQuestIndex.")
result.append("export const highItems = [")
for row in sorted(high, key=lambda v:(v[2],v[1])):
    result.append("  "+json.dumps(row,ensure_ascii=False,separators=(',', ':'))+",")
result.append("];")
world={int(m[1]):m[2] for s in (directory/'WorldData.lua').read_text('utf8').splitlines() if (m:=re.match(r'^    \[(\d+)\] = \{name="([^"]+)", root=',s))}
world.update({1453:'Stormwind',1454:'Orgrimmar',1455:'Ironforge',1456:'Thunder Bluff',1457:'Darnassus',1458:'Undercity'})
tr=(directory/'TrainingData.lua').read_text('utf8').split('A.TrainingRanks = {')
npcs={int(m[1]):[m[2],m[3],world.get(int(m[4]),m[4]),round(float(m[5])*100,1),round(float(m[6])*100,1)] for s in tr[0].splitlines() if (m:=re.search(r'\[(\d+)\]=\{ "([^"]+)", "(\w+)", \{\{(\d+),([0-9.]+),([0-9.]+)\}',s))}
ranks=collections.defaultdict(list)
for s in tr[1].split('A.TrainingSpellRanks')[0].splitlines():
 if (m:=re.match(r'^    \[(\d+)\]=\{\s*$',s)): p=int(m[1])
 if (m:=re.search(r'^        \{(\d+),"([^"]*)","([^"]*)",(\d+),(\d+),(\d+),"([^"]*)",(\d+)',s)):
  npc=int(m[1]);ranks[p].append((npc,*npcs.get(npc,['?','X','','','']),m[2],m[3],*m.groups()[4:]))

result.append("// First coordinate per NPC from Forever Atlas TrainingData and WorldData.")
result.append("export const rankStops = [")
for key, group in sorted(ranks.items()):
    if key // 10 not in lines or key % 10 not in (1, 2, 3, 4):
        continue
    for row in group:
        npc, label, faction, zone, x, y, mode, subject, skill, level, gate, _ = row
        if not zone or (faction != gate and "AH" not in (faction,gate)):
            continue
        side=gate if faction=="AH" else faction
        values=[lines[key // 10], key % 10, npc, label, side, zone, x, y,
                mode, subject, int(skill), int(level)]
        result.append("  "+json.dumps(values, ensure_ascii=False,separators=(',', ':'))+",")
result.append("];")
output.write_text("\n".join(result) + "\n", encoding="utf8", newline="\n")
print(sum(map(len, records.values())), "recipes,", sum(len(r) > 8 for rs in records.values() for r in rs), "with matched offers")
