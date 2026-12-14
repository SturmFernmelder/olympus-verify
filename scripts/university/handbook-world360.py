"""Project only the factual relationships used by the Olympus reader, without executing Lua.

Run from the repository root with the ForeverAtlas installation directory.
Never open SavedVariables or personal content. See docs/field-guides358.md.
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

atlas = Path(sys.argv[1])
dest = Path("worker/public/static/university")
lib = dest / "library"


def source(file):
    return (atlas / (file + ".lua")).read_text(encoding="utf-8-sig")


world = source("WorldData")
areas = {int(a): (n, int(m)) for m, n, a in re.findall(r'\[(\d+)\] = {name="([^"]+)", root=(\d+),', world)}
maps = {m: n for n, m in areas.values()}
area_names = {a: n for a, (n, _) in areas.items()}
for a, m in re.findall(r'\[(\d+)\]=(\d+),', world.split("A.WorldAreaMap = {")[1].split("}")[0]):
    if int(m) in maps:
        area_names.setdefault(int(a), maps[int(m)])
blocked = set(re.findall(r"\[(\d+)\]=true", world.split("A.WorldNonNetwork = {")[1].split("}")[0]))
flights = defaultdict(list)
for k, name, team, m, x, y in re.findall(r'\[(\d+)\] = {"([^"]+)", "([^"]+)", (\d+), ([\d.]+), ([\d.]+)}', world):
    if k not in blocked and int(m) in maps:
        flights[maps[int(m)]].append([name, team, round(100*float(x), 1), round(100*float(y), 1)])
books = []
for n, i, line in re.findall(r'name="([^"]+)",item=(\d+),.*?spots=(.*)', source('LibraryBookData')):
    locs = [[maps[int(m)], int(p[:3])/10, int(p[3:])/10]
            for m, p in re.findall(r'{(\d+),"(\d{6})"}', line) if int(m) in maps]
    if locs:
        books.append([n, int(i), locs])

# Read the packed QuestieDB fields directly. Only decode plain numeric keys
# and tuple groups used here. Unknown objective quantities remain unknown.
db = defaultdict(dict)
for line in source("AtlasQuestIndex").splitlines():
    if line.startswith('t=db['):
        group = line.split('"')[1]
    hit = re.match(r't\[(\d+)\]="([^\t]*)\t(.*)"$', line)
    if hit:
        db[group][int(hit[1])] = (hit[2].replace('\\"','"'), hit[3])


def number(field, s):
    m = re.search(':'+field+r'(-?\d+);', s)
    return int(m[1]) if m else 0


def ids(field, s):
    m = re.search(':'+field+r'\(([\d;]+)\)', s)
    return [int(i) for i in m[1].split(';') if i] if m else []


def spot(record):
    n, s = record
    # Only take genuine world coordinates, never normalize instance pins to a parent map.
    for a, x, y in re.findall(r'(\d+);\(\(([\d.]+);([\d.]+);\)', s.split(':spawns', 1)[-1] if ':spawns' in s else ''):
        if int(a) in areas and 0 < float(x) < 100 and 0 < float(y) < 100:
            return f'{n} · {areas[int(a)][0]} ({float(x):g}, {float(y):g})'
    return n


def label(kind, k):
    return spot(db[kind][k]) if k in db[kind] else ''


def endpoint(s, field):
    match = re.search(':'+field+r'(?:\{(\d+);|\()\((\d+);', s)
    if not match:
        return ''
    return label({'1':'Npc','2':'Object','3':'Item'}.get(match[1] or '1','Npc'), int(match[2]))


def targets(s,area):
    part = re.search(r':objectives(.+?)\d+:parentQuest', s)
    if not part:
        return []
    rows = []
    for match in re.finditer(r'(?:^(\()|([123]);)(\(\{.*?\}\))', part[1]):
        kind = {'1':'Npc','2':'Object','3':'Item'}[match[2] or '1']
        for i in re.findall(r'{1;(\d+);', match[3]):
            k = int(i)
            text = label(kind, k)
            if kind == "Item" and k in db[kind]:
                field = db[kind][k][1]
                for key, t in [('npcDrops','Npc'), ('objectDrops','Object'), ('vendors','Npc')]:
                    places = [label(t, p) for p in ids(key, field) if p in db[t]]
                    local = [place for place in places if area and (" · "+area+" (") in place]
                    # Prefer nearby sources to a world drop in a remote starting area.
                    # A shared early drop can also be found far across the world.
                    # Do not send a new character there when the local map is absent.
                    if area and number("questLevel",s) <= 6 and not local:
                        places = [v for v in places if " · " not in v]
                    via = (local or places)[:2]
                    if via:
                        text += ' ← '+ ' or '.join(via)
                        break
            if text:
                rows.append(text)
    return rows


completion = source('AtlasCompletionIndex')
unavailable = set(int(x) for x in re.findall(r't\[(\d+)\]',completion.split("t=db.qcUnavailableQuests\n")[1].split("db.")[0]))
factions = dict(re.findall(r't\[(\d+)\]="([^"]+)"', completion.split('t=db.qcFactions\n')[1].split("db.")[0]))
roles = {}
rares = defaultdict(list)
for k, (n, s) in db['Npc'].items():
    sub = re.search(r':subName\d+:(.+?)\d+:(?:waypoints|zoneID)',s)
    named = label('Npc',k)
    if ' · ' not in named or re.search('test|unused|placeholder|^zz',n,re.I):
        continue
    if sub and "{" not in sub[1] and re.search(r'(Trainer|Librarian|Weapon Master|Mount Vendor|Barber|Transmog|Quartermaster|Stable Master|Auctioneer|Innkeeper|Pet Trainer|Battlemaster)',sub[1]):
        roles[k] = [sub[1],named]
    if number('rank', s) in (2,4) and number('minLevel',s)>0:
        rares[named.split(' · ')[1].split(' (')[0]].append([k,named,number('minLevel',s)])

quests = {}
for k, (n, s) in db["Quest"].items():
    if not n or k in unavailable or re.search(r'\b(?:deprecated|obsolete|unused|test|internal|DEPRECATED|FLAG)\b|^zz', n, re.I):
        continue
    rep = re.search(r':reputationReward\((.+?)\)\)',s)
    gains = [factions[i] for i in re.findall(r'\((\d+);[1-9]\d*;',rep[1]) if i in factions] if rep else []
    area = area_names.get(number('zoneOrSort', s))
    race = number('requiredRaces', s)
    faction = 'A' if race and race & 4294967373 == race else 'H' if race and race & 8589934770 == race else ''
    pre = ids("preQuestGroup",s) or ids("preQuestSingle",s)
    row = {"name":n, "zone":area,"category":number("zoneOrSort",s) if number("zoneOrSort",s)<0 else 0, "min":number('requiredLevel',s), "level":number('questLevel',s),
           "start":endpoint(s,"startedBy"), "end":endpoint(s,"finishedBy"), "side":faction,
           "restricted":bool(number('requiredClasses',s) or race not in (0,4294967373,8589934770,12884902143)),
           "objectives":targets(s,area), "prior":pre, "group":bool(ids("preQuestGroup",s)),
           "classes":number("requiredClasses",s), "rep":gains, "next":number("nextQuestInChain",s)}
    skill = ids("requiredSkill", s)
    if len(skill) == 2 and skill[0] in {164,165,171,182,185,186,197,202,129,333,356,393}:
        row['trade'] = skill
    quests[k]={key:v for key,v in row.items() if v}

refs = defaultdict(set)
rows = json.loads((lib/'guides.json').read_text(encoding='utf8'))
guide_ids = {g['id'] for g in rows}
for path in lib.glob('details-*.json'):
    for ident, row in json.loads(path.read_text(encoding='utf8')).items():
        if ident in guide_ids:
            for tag, i, *_ in row.get('games',[]):
                refs[tag].add(int(i))
refs['item'].update([211527,211779,226404,278030,279471,280612])
for k, (n, s) in db["Item"].items():
    if (number('class',s)==1 and number('subClass',s)==0) or re.search('Library Scrip|Coldflame|Kroldok|Dawn Waker|Eluvi|Ancient Heirloom|Fractured Insignia|Ancient Hilt|Booty Bay Bruiser|Scarlet Banner',n):
        refs['item'].add(k)
# The mount table associates one or more acquisition items with the same
# appearance. A DB2 entry alone says nothing about availability on a realm.
mounts = []
for mount, body in re.findall(r'\[(\d+)\] = ({.*}),', source("MountData").split("A.MountConditions")[0]):
    for i, title in re.findall(r'{(\d+),"([^"]+)"', body):
        if re.search(r"\b(test|unused|placeholder|deprecated)\b", title, re.I):
            continue
        refs["item"].add(int(i))
        mounts.append([int(mount), int(i), title])
assert len(mounts) > 50 and [6,5656,"Brown Horse Bridle"] in mounts
# Recipe item source leads, joined only by teaching-item ID.
recipe_data = (dest / "handbook-craft360-data.js").read_text(encoding="utf8").split("export const products")[0]
refs['item'].update(int(i) for i in re.findall(r'^    \[\d+,"[^"]+",\d+,\d+,\d+,(\d+),', recipe_data, re.M) if i != '0')
items = {}
for k in sorted(refs['item']):
    if k not in db["Item"] or not db["Item"][k][0]:
        continue
    n, s = db["Item"][k]
    row={"bag":number("class",s)==1 and number("subClass",s)==0,"name": n,"min":number('requiredLevel',s),"level":number('itemLevel',s)}
    for action, kind, field in [("drop","Npc","npcDrops"),("vendor","Npc","vendors"),("find","Object","objectDrops"),("reward","Quest","questRewards")]:
        via = [label(kind,p) for p in ids(field,s)[:5] if p in db[kind]]
        if via:
            row[action]=via
    items[k]={tag:v for tag,v in row.items() if v}
npcs = {k: label('Npc',k) for k in sorted(refs['npc']) if k in db['Npc']}
legacy=[]
for line in source("LegacyData").split("A.LegacyDungeons")[0].splitlines():
    m = re.match(r'\s*\{(\d+), (\d+), "([^"]+)", "[^"]*", "([^"]+)"(.*)\}',line)
    if m:
        a,b,name,group,rest=m.groups()
        step=re.search(r', "(class|skill)", [^,]+, (\d+)',rest)
        legacy.append([name,group,int(step[2]) if step else None,int(a),int(b)])
assert len(legacy) == 65 and sum(bool(x[2]) for x in legacy) == 45
data={'mounts':mounts,'legacy':legacy, 'roles':roles, 'rares':rares, 'flights':flights, 'books':books, 'quests':quests, 'items':items,'npcs':npcs}
assert len(areas)==50 and len(quests)>3000 and quests[6]['start'].startswith('Deputy Willem')
assert quests[79976]['end'].startswith('Hastily Rolled-Up Satchel') and 'Garrick' in quests[6]['objectives'][0]
assert len(books)>10 and items[211527]['reward']==['This Must Be The Place']
for key, value in data.items():
    print(key, len(value))
output = dest / 'handbook-world360.json'
text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n'
if '--check' in sys.argv:
    assert text == output.read_text(encoding="utf8")
else:
    output.write_text(text, encoding="utf8", newline="\n")
