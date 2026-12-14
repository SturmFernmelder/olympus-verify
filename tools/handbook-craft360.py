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
# Numeric corrections reported for 8 December 2026, keyed on Atlas spell
# and reagent IDs. The reference mentions 191 but lists 185 named rows.
# Keep the previous quantities to reject stale or mismatched source data.
# https://mobalytics.gg/wow-forever/guides/crafting-cost-changes
december = {
    18405: [[249409, 2, 0], [249430, 4, 0]],
    1213622: [[12735, 2, 1], [13180, 5, 2]],
    1213626: [[12753, 2, 1]],
    1248607: [[20725, 4, 2], [248819, 4, 2]],
    1248640: [[7076, 4, 2]],
    1248805: [[249409, 4, 2]],
    1249006: [[11178, 3, 2]],
    1249015: [[11178, 4, 2]],
    1249019: [[11178, 4, 2]],
    1249057: [[11178, 3, 2], [249409, 4, 2], [249430, 4, 2]],
    1249058: [[11178, 5, 2]],
    1249059: [[11178, 8, 2], [249430, 4, 2]],
    1249060: [[249409, 4, 2], [249430, 4, 2]],
    1249061: [[11178, 6, 4], [249430, 4, 2]],
    1249064: [[11177, 4, 2], [249430, 4, 2]],
    1249069: [[11177, 1, 2]],
    1249128: [[249430, 4, 2], [249431, 8, 4]],
    1249152: [[249430, 4, 2], [249431, 8, 4]],
    1249154: [[249430, 4, 2], [249431, 8, 4]],
    1252298: [[13926, 4, 1]],
    1252303: [[13926, 4, 1]],
    1252308: [[13926, 2, 1]],
    1252310: [[12359, 20, 12]],
    1252311: [[12359, 20, 12]],
    1252312: [[7971, 6, 3], [12359, 20, 12]],
    1252313: [[13926, 6, 1], [12359, 20, 12]],
    1252314: [[7079, 6, 3], [12359, 20, 12]],
    1252317: [[7971, 4, 2]],
    1252318: [[13926, 4, 1]],
    1252319: [[7079, 4, 2]],
    1252320: [[12359, 24, 16]],
    1252321: [[12359, 24, 16]],
    1252322: [[7971, 10, 5], [12359, 24, 16]],
    1252323: [[13926, 10, 1], [12359, 24, 16]],
    1252324: [[7079, 10, 5], [12359, 24, 16]],
    1252325: [[3860, 20, 12]],
    1252326: [[3860, 20, 12]],
    1252327: [[7971, 8, 4], [3860, 20, 12]],
    1252328: [[13926, 8, 1], [3860, 20, 12]],
    1252329: [[7079, 8, 4], [3860, 20, 12]],
    1252330: [[12359, 16, 10]],
    1252331: [[12359, 16, 10]],
    1252332: [[7971, 6, 3], [12359, 16, 10]],
    1252333: [[13926, 6, 1], [12359, 16, 10]],
    1252334: [[7079, 6, 3], [12359, 16, 10]],
    1252344: [[251291, 24, 16]],
    1252345: [[251291, 20, 12]],
    1252346: [[251291, 16, 10]],
    1252362: [[12359, 30, 18]],
    1252363: [[12359, 20, 12], [251291, 8, 6]],
    1252368: [[251291, 8, 6]],
    1254984: [[7070, 8, 3]],
    1254985: [[7069, 8, 3]],
    1254988: [[7070, 4, 2]],
    1254989: [[7069, 4, 2]],
    1254996: [[7070, 6, 2]],
    1254997: [[7069, 6, 2]],
    1255002: [[7070, 4, 1]],
    1255003: [[7069, 4, 1]],
    1255006: [[7070, 3, 1]],
    1255007: [[7069, 3, 1]],
    1255032: [[7070, 8, 3]],
    1255033: [[7067, 8, 3]],
    1255037: [[7070, 4, 2]],
    1255038: [[7067, 4, 2]],
    1255044: [[7070, 6, 2]],
    1255045: [[7067, 6, 2]],
    1255051: [[7070, 4, 2]],
    1255052: [[7067, 4, 2]],
    1255056: [[7070, 3, 1]],
    1255057: [[7067, 3, 1]],
    1255066: [[7070, 2, 1]],
    1255068: [[7067, 2, 1]],
    1255069: [[7069, 2, 1]],
    1255083: [[249409, 8, 1]],
    1255084: [[249410, 8, 4]],
    1255089: [[249409, 3, 1]],
    1255098: [[249409, 6, 1]],
    1255099: [[249410, 6, 3]],
    1255105: [[249409, 4, 1]],
    1255106: [[249410, 4, 2]],
    1255111: [[249409, 2, 1]],
    1255117: [[249409, 3, 1]],
    1255118: [[249410, 3, 2]],
    1255126: [[249409, 2, 1]],
    1255127: [[249410, 2, 1]],
    1257369: [[2996, 12, 8]],
    1257376: [[249409, 2, 1]],
    1257377: [[249409, 2, 1]],
    1257378: [[249409, 2, 1]],
    1257379: [[249409, 2, 1]],
    1257380: [[249409, 2, 1]],
    1257381: [[249409, 2, 1]],
    1257382: [[249409, 3, 2]],
    1257383: [[249409, 3, 2]],
    1257384: [[249409, 3, 2]],
    1257385: [[249409, 3, 2]],
    1257386: [[249409, 3, 2]],
    1257387: [[249409, 3, 2]],
    1257388: [[4305, 8, 4], [249409, 3, 2]],
    1257389: [[4305, 8, 4], [249409, 3, 2]],
    1257390: [[4305, 8, 4], [249409, 3, 2]],
    1257391: [[4305, 8, 4], [249409, 3, 2]],
    1257392: [[4305, 8, 4], [249409, 3, 2]],
    1257393: [[4305, 8, 4], [249409, 3, 2]],
    1257394: [[249409, 2, 1]],
    1257395: [[249409, 2, 1]],
    1257396: [[249409, 2, 1]],
    1257397: [[249409, 2, 1]],
    1257398: [[249409, 2, 1]],
    1257399: [[249409, 2, 1]],
    1257400: [[4305, 10, 6], [249409, 4, 2], [11082, 2, 0]],
    1257401: [[4305, 10, 6], [249409, 4, 2], [11082, 2, 0]],
    1257402: [[4305, 10, 6], [249409, 4, 2], [11082, 2, 0]],
    1257403: [[4305, 10, 6], [249409, 4, 2], [11082, 2, 0]],
    1257404: [[4305, 10, 6], [249409, 4, 2], [11082, 2, 0]],
    1257405: [[4305, 10, 6], [249409, 4, 2], [11082, 2, 0]],
    1257406: [[4305, 12, 6], [249409, 6, 4], [11082, 2, 0]],
    1257407: [[4305, 12, 6], [249409, 6, 4], [11082, 2, 0]],
    1257408: [[4305, 12, 6], [249409, 6, 4], [11082, 2, 0]],
    1257409: [[4305, 12, 6], [249409, 6, 4], [11082, 2, 0]],
    1257410: [[4305, 12, 6], [249409, 6, 4], [11082, 2, 0]],
    1257411: [[4305, 12, 6], [249409, 6, 4], [11082, 2, 0]],
    1257413: [[249409, 2, 1]],
    1257414: [[249409, 2, 1]],
    1257415: [[249409, 2, 1]],
    1257416: [[249409, 2, 1]],
    1257417: [[249409, 2, 1]],
    1257418: [[249409, 2, 1]],
    1257419: [[4305, 14, 8], [249409, 8, 4], [11082, 3, 0]],
    1257420: [[4305, 14, 8], [249409, 8, 4], [11082, 3, 0]],
    1257421: [[4305, 14, 8], [249409, 8, 4], [11082, 3, 0]],
    1257422: [[4305, 14, 8], [249409, 8, 4], [11082, 3, 0]],
    1257423: [[4305, 14, 8], [249409, 8, 4], [11082, 3, 0]],
    1257424: [[4305, 14, 8], [249409, 8, 4], [11082, 3, 0]],
    1257426: [[3577, 2, 1], [249409, 2, 1], [249430, 2, 1]],
    1257427: [[7079, 2, 1], [249409, 2, 1], [249430, 2, 1]],
    1257428: [[249409, 2, 1]],
    1257429: [[249409, 2, 1], [249430, 2, 1]],
    1257430: [[13926, 2, 1], [249409, 2, 1], [249430, 2, 1]],
    1257436: [[4339, 12, 6]],
    1257437: [[7079, 4, 2], [4339, 12, 6]],
    1257438: [[7077, 4, 2], [4339, 12, 6]],
    1257439: [[7971, 4, 2], [4339, 12, 6]],
    1257440: [[13926, 4, 1], [4339, 12, 6]],
    1257443: [[4339, 4, 2]],
    1257444: [[3577, 12, 6], [4339, 28, 8], [249409, 4, 2], [249430, 6, 3]],
    1257445: [[7079, 12, 6], [4339, 28, 8], [249409, 4, 2], [249430, 6, 3]],
    1257446: [[7077, 12, 6], [4339, 28, 8], [249409, 4, 2], [249430, 6, 3]],
    1257447: [[7971, 12, 6], [4339, 28, 8], [249409, 4, 2], [249430, 6, 3]],
    1257448: [[13926, 12, 1], [4339, 28, 8], [249409, 4, 2], [249430, 6, 3]],
    1257450: [[3577, 8, 4], [4339, 16, 8], [249409, 3, 2], [249430, 4, 2], [11175, 2, 0]],
    1257451: [[7079, 8, 4], [4339, 16, 8], [249409, 3, 2], [249430, 4, 2], [11175, 2, 0]],
    1257452: [[7077, 8, 4], [4339, 16, 8], [249409, 3, 2], [249430, 4, 2], [11175, 2, 0]],
    1257453: [[7971, 8, 4], [4339, 16, 8], [249409, 3, 2], [249430, 4, 2], [11175, 2, 0]],
    1257454: [[13926, 8, 1], [4339, 16, 8], [249409, 3, 2], [249430, 4, 2], [11175, 2, 0]],
    1257455: [[11178, 8, 2], [4339, 16, 8], [249409, 3, 2], [249430, 4, 2], [11175, 2, 0]],
    1257456: [[3577, 10, 6], [4339, 18, 10], [249409, 4, 2], [249430, 6, 4], [11175, 4, 0]],
    1257457: [[7079, 10, 6], [4339, 18, 10], [249409, 4, 2], [249430, 6, 4], [11175, 4, 0]],
    1257458: [[7077, 10, 6], [4339, 18, 10], [249409, 4, 2], [249430, 6, 4], [11175, 4, 0]],
    1257459: [[7971, 10, 6], [4339, 18, 10], [249409, 4, 2], [249430, 6, 4], [11175, 4, 0]],
    1257460: [[13926, 10, 1], [4339, 18, 10], [249409, 4, 2], [249430, 6, 4], [11175, 4, 0]],
    1257461: [[11178, 10, 2], [4339, 18, 10], [249409, 4, 2], [249430, 6, 4], [11175, 4, 0]],
    1257465: [[14048, 5, 4]],
    1257466: [[3577, 12, 6], [14048, 8, 4], [249409, 5, 4], [249430, 8, 4]],
    1257467: [[7079, 12, 6], [14048, 8, 4], [249409, 5, 4], [249430, 8, 4]],
    1257468: [[7077, 12, 6], [14048, 8, 4], [249409, 5, 4], [249430, 8, 4]],
    1257469: [[7971, 12, 6], [14048, 8, 4], [249409, 5, 4], [249430, 8, 4]],
    1257470: [[13926, 12, 2], [14048, 8, 4], [249409, 5, 4], [249430, 8, 4]],
    1257473: [[3577, 4, 2], [249409, 4, 2], [249430, 4, 2]],
    1257474: [[7079, 4, 2], [249409, 4, 2], [249430, 4, 2]],
    1257475: [[249409, 4, 2], [249430, 4, 2]],
    1257476: [[249409, 4, 2], [249430, 4, 2]],
    1257477: [[13926, 4, 1], [249409, 4, 2], [249430, 4, 2]],
    1257479: [[3577, 14, 6], [14048, 10, 6], [249409, 6, 4], [249430, 10, 6]],
    1257480: [[7079, 14, 6], [14048, 10, 6], [249409, 6, 4], [249430, 10, 6]],
    1257481: [[7077, 14, 6], [14048, 10, 6], [249409, 6, 4], [249430, 10, 6]],
    1257482: [[7971, 14, 6], [14048, 10, 6], [249409, 6, 4], [249430, 10, 6]],
    1257483: [[13926, 14, 2], [14048, 10, 6], [249409, 6, 4], [249430, 10, 6]],
    1257495: [[14342, 12, 4]],
    1266935: [[12359, 3, 2]],
    1266938: [[12359, 8, 6]],
    1266940: [[16204, 6, 2], [7082, 6, 0], [248820, 2, 0], [248823, 4, 0], [251290, 2, 0], [15994, 0, 2], [15992, 0, 2]],
    1308183: [[4339, 4, 2]],
    1317270: [[12655, 2, 0], [12359, 0, 1]],
}
revised = {}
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
    # Both ledgers also associate Guardian Cloak with obsolete gloves #4295.
    # The current Atlas item names and Questie item index agree on pattern #5974.
    if spell == 7153:
        if row[7] != 5965 or 5974 not in books or items.get(5974) != "Pattern: Guardian Cloak":
            raise ValueError("Recheck Guardian Cloak pattern against the current item index")
        books = [5974]
    book = next((b for b in books if b in favor), books[0] if books else 0)
    costs = dict(zip(materials[::2], materials[1::2]))
    if spell in december:
        changes = []
        for item, old, new in december[spell]:
            if costs.get(item, 0) != old or item not in items or old == new:
                raise ValueError((spell,item,old,new))
            costs[item] = new
            changes.append(f"{items[item]} {old} → {new}")
        revised[spell] = ", ".join(changes)
        materials = [v for item, count in costs.items() if count for v in [item, count]]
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
if revised.keys() != december.keys():
    raise ValueError("Missing spell in the December material changes")
result.append("export const changes = {")
for spell, delta in sorted(revised.items()):
    result.append("  "+str(spell)+": "+json.dumps(delta, ensure_ascii=False)+",")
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
