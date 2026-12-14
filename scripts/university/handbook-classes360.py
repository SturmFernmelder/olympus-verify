"""Build .360 • Run with the Forever Interface/AddOns directory as argument.

Read only public static data, never execute Lua. Keep Olympus course prose, build
an allocation order from our calculator and select practical gear comparisons
from the local item facts. No addon text, rankings or guide lists are imported.
"""
from collections import defaultdict
import json
from pathlib import Path
import re
import sys

UNI = Path(__file__).resolve().parents[2] / 'worker/public/static/university'
LEVELS = (10, 15, 20, 25, 30, 40, 50, 60)
BANDS = {'warrior': ('arms', 'fury', 'protection'),
         'mage': ('frost', 'fire', 'arcane'), 'rogue': ('assassination', 'subtlety', 'combat'),
         'shaman': ('restoration', 'enhancement', 'elemental', 'enhancement_tank'),
         'hunter': ('beast_mastery', 'marksmanship', 'survival'),
         'warlock': ('affliction', 'destruction', 'demonology'),
         'paladin': ('protection', 'holy', 'retribution'),
         'druid': ('balance', 'bear', 'feral', 'restoration'),
         'priest': ('discipline', 'holy', 'shadow')}


def read(file):
    return file.read_text(encoding='utf-8-sig')


def extract(lines):
    return {int(i): row for i, row in re.findall(r'^\s*\[(\d+)\]=\{(.*)\},', lines, re.M)}


def fields(row):
    return dict(re.findall(r'(?:^|,)([A-Za-z]+)="([^"\\]+)"', row))


def numbers(row):
    return {name: float(n) for name, n in re.findall(r'(?:^|,)([a-zA-Z0-9]+)=([\d.]+)(?=,|$)', row)}


def role_for(class_id, spec):
    if spec in ('bear', 'protection', 'enhancement_tank'):
        return 'tank'
    if spec in ('holy', 'discipline', 'restoration'):
        return 'heal'
    if class_id in ('rogue', 'warrior') or spec in ('feral', 'retribution', 'enhancement', 'survival'):
        return 'close'
    return 'bow' if class_id == 'hunter' else 'spell'


def crafting_index():
    """Consume the checked-in RecipeLedger projection, with its Dec 8 adjustments.

    Run tools/handbook-craft360.py first when the edition or overlay changes.
    Read only the JSON rows emitted by that generator, never execute JS or
    duplicate the change list. A recipe name or a spell ID alone cannot bind
    ingredients to an item.
    """
    text = read(UNI / 'handbook-craft360-data.js')
    notice, sep, _ = text.partition('*/')
    if not sep or not notice.startswith('/* MIT License'):
        raise ValueError('Review the RecipeLedger source notice before regenerating')
    products = text.split('export const products = {')[1].split('\n};')[0]
    output = {int(i): json.loads(v)[0] for i,v in re.findall(r'^  (\d+): (\[.*\]),$', products, re.M)}
    formulas = text.split('export const formulas = {')[1].split('\n};')[0]
    index = {}
    trade = None
    for line in formulas.splitlines():
        if line.startswith('  "'):
            trade = line.split('"')[1].title()
        elif line.startswith('    ['):
            sid, _, minimum, _, _, pattern, bill = json.loads(line.strip().removesuffix(','))[:7]
            if sid not in output:
                continue
            key = sid, output[sid]
            if key in index or not trade:
                raise ValueError(f'Ambiguous craft {key}')
            rows = []
            for entry in bill.split(', '):
                count, name = entry.split(' × ', 1)
                if int(count) < 1 or not name:
                    raise ValueError(f'Bad ingredient for {key}')
                rows.append([int(count), name])
            index[key] = trade, minimum, pattern or None, rows
    if not index:
        raise ValueError('RecipeLedger output not found')
    return index, notice+sep


def equipment(directory, ledger):
    data = directory / 'GearQuestForever/_generated'
    missing = set(map(int, re.findall(r'\b\d+\b', read(data / 'Data.Unconfirmed.generated.lua').split('local ids = {')[1].split('}')[0])))
    for name in ['QuestFaction', 'DropFaction']:
        missing.update(map(int, re.findall(r'\[(\d+)\]\s*=', read(data / f'Data.{name}.generated.lua'))))
    audit = extract(read(data / 'Data.ForeverAudit.generated.lua'))
    # A candidate must have an audited name and the same item ID. Avoid ambiguous
    # random rolls, faction-locked sources, unknown items and trader inventories.
    ok = {i: fields(row)['name'] for i, row in audit.items()
          if i not in missing and row.startswith('status="ok"') and 'name' in fields(row)}
    # itemRolls is a SECOND table keyed by the same IDs. It contains potential
    # random suffixes, not the fixed attributes on the item.
    stats = extract(read(directory / 'GearQuestForever_ItemStats/Data.ItemStats.generated.lua')
                    .split('GQ.Data.itemRolls = {')[0])
    crafts = {}
    for i, pro, n, spell in re.findall(
            r'CraftSkills\[(\d+)\] = \{ profession = "([^"]+)", skill = (\d+), spellId = (\d+)',
            read(data/'CraftSkills.generated.lua')):
        item, estimate, sid = int(i), int(n), int(spell)
        if (sid, item) not in ledger:
            continue
        trade, minimum, pattern, rows = ledger[sid, item]
        audit_note = {}
        if minimum != estimate:
            audit_note.update(gearQuestSkill=estimate, ledgerSkill=minimum)
        if pro != trade:
            audit_note.update(gearQuestTrade=pro)
        # In the profession guide "1" carries no usable unlock information.
        # Keep a class estimate only where the ledger has no explicit gate.
        crafts[item] = [trade, minimum if minimum > 1 else estimate, sid, rows, pattern]
        if audit_note:
            crafts[item].append(audit_note)
    hunts = read(data/'Data.HuntFacts.generated.lua')
    chains = {int(i): re.findall(r'\{(\d+), "([^"]+)"\}', r)
              for i,r in re.findall(r'questChain\[(\d+)\] = (.+)', hunts)}
    shops = {int(i): int(c) for i,c in re.findall(r'vendorCost\[(\d+)\] = \{ copper = (\d+) \}',hunts)}
    journal = read(directory/'ForeverDungeonJournal/Systems/UndermineReals.lua')
    assert 'local REAL_CURRENCY = 3469' in journal
    rewards = {int(i): int(c) for i,c in re.findall(r'\{ (\d+), (\d+) \}',journal.split('local REWARDS = {')[1].split('\n}')[0])}
    # Project a real cost only if both static sources agree on item, unit and amount.
    for item, cost in re.findall(r'vendorCost\[(\d+)\] = \{ tokens = \{ \{(\d+), "[^"]+", 3469\} \} \}',hunts):
        if rewards.get(int(item)) == int(cost):
            shops[int(item)] = {'reals': int(cost)}
    restricted = set(map(int, re.findall(r'\[(\d+)\] = "',read(data/'Data.VendorSide.generated.lua'))))
    menu,eligible = {},{}
    examples, items = {}, {}
    for cls, wanted in BANDS.items():
        folder = directory / ('GearQuestForever_' + cls.upper())
        version = read(folder / (folder.name + '.toc'))
        if not re.search(r'^## Version: 1\.4\.8$', version, re.M):
            raise ValueError('Review data changes before using another GearQuest version')
        raw = read(folder / f'Data.{cls.title()}.generated.lua')
        slots, specs = [re.findall(r'"([^"]+)"', re.search('^    '+k+' = .*', raw, re.M)[0])
                        for k in ('slots', 'specs')]
        gear = {}
        for item, row in extract(raw).items():
            if item not in ok or item not in stats:
                continue
            f = fields(row)
            source = f.get('sourceType')
            # Some boss records represent the pattern drop. Prefer the actual
            # recipe when we have an explicit join on the product ID.
            if item in crafts:
                source = 'profession'
                f['profession'] = crafts[item][0]
            key = {'quest_reward': 'questName', 'boss_drop': 'npc', 'profession': 'profession',
                   'rare_npc':'rare', 'vendor':'vendor', 'world_drop':'world'}.get(source)
            if key in ('rare','vendor','world'):
                if key=='vendor' and item in restricted:
                    continue
                f[key]=f.get('npc','')
            if (not key or not f.get(key) or f.get('name') != ok[item]
                    or (key != 'profession' and not f.get('zone'))):
                continue
            zone = '' if key=='profession' else f.get('zone', '')
            if re.search('Hyjal|Onyxia|Barrow Deeps|Molten Core|Blackwing|Zul.Gurub|Naxxramas|Ahn.Qiraj', zone, re.I):
                continue
            bonus = numbers(stats[item].split(',effects=')[0])
            # Always compare fixed secondary stats, not an item's total power.
            # Weapon DPS only contributes on roles that attack with that slot.
            gear[item] = (f['name'], int(numbers(row).get('reqLevel', 0)), key, f[key], zone, bonus,
                          'proc=' in row)
        extras = [''] + re.findall(r'^        (\{.*?\}),', raw, re.M)
        options = defaultdict(dict)
        for faction in ['Alliance', 'Horde']:
            rows = re.search(r'\["'+faction+r'"\] = "([^"]*)"', raw)[1]
            for line in rows.split(r'\n'):
                if not line:
                    continue
                i, slot, lo, hi, _, spec, _, extra = line.split()
                k, item, place = specs[int(spec)-1], int(i), slots[int(slot)-1]
                if k not in wanted or item not in gear or 'suffix' in extras[int(extra)]:
                    continue
                if 'hand="two"' in extras[int(extra)]:
                    if role_for(cls, k) == 'tank' and cls != 'druid':
                        continue
                    place = 'TwoHand'
                for lvl in LEVELS:
                    if max(int(lo), gear[item][1]) <= lvl <= int(hi):
                        options[k, lvl, place][item] = options[k, lvl, place].get(item, set()) | {faction}
        for spec in wanted:
            role = role_for(cls, spec)
            preferred = {'tank': 'sta defense dodge agi str armor', 'heal': 'heal mp5 int spi sta',
                         'bow': 'agi ap rap sta int', 'spell': 'damageDone int mp5 spi sta',
                         'close': 'str agi ap sta'}[role].split()
            if cls == 'rogue' or spec in ('feral', 'survival'):
                preferred = 'agi str ap sta'.split()
            for lvl in LEVELS:
                key = f'{cls}-{spec}-{lvl}'
                chosen = examples[key] = {}
                for place in [*slots, 'TwoHand']:
                    candidates = []
                    for item, sides in options[spec, lvl, place].items():
                        if len(sides) < 2:
                            continue
                        name, required, kind, origin, zone, bonus, proc = gear[item]
                        if lvl >= 20:
                            target = eligible.setdefault(key, {}).setdefault(place, [])
                            target.append(item)
                            if item not in menu:
                                tags = ('hit crit expertise dps spd sta str agi int spi armor defense blockPct blockValue '
                                        'dodge parry ap rap feralAp mp5 heal damageDone spFire spFrost spArcane '
                                        'spNature spShadow spHoly spellPen sp').split()
                                nums = {k:int(bonus[k]) if bonus[k].is_integer() else bonus[k] for k in tags if bonus.get(k)}
                                info = crafts[item] if item in crafts else (
                                    chains.get(item) if kind=='questName' else shops.get(item) if kind=='vendor' else None)
                                menu[item] = [name,required,kind,origin,zone,nums,int(proc),info]
                        if kind in ('rare','vendor','world'):
                            continue
                        active = (place in ('MainHand', 'SecondaryHand', 'TwoHand') and role in ('close', 'tank') and cls != 'druid'
                                  or place == 'Ranged' and role == 'bow')
                        keys = (['dps'] if active else []) + preferred
                        used = [s for s in keys if bonus.get(s, 0) > 0]
                        if not used:
                            continue
                        score = sum(bonus[s] * (1 - keys.index(s) * .15) * (.04 if s == 'armor' else 1)
                                    for s in used)
                        if score <= 0:
                            continue
                        candidates.append((score, item, kind))
                    # Use a different source type for the alternative where possible.
                    if not candidates:
                        continue
                    candidates.sort(reverse=True)
                    top = candidates[0]
                    pair = [top]
                    if len(candidates) > 1:
                        pair.append(next((x for x in candidates[1:] if x[2] != top[2] and x[0] >= .65 * top[0]), candidates[1]))
                    chosen[place] = [p[1] for p in pair]
                    for _, item, _ in pair:
                        name, required, kind, origin, zone, bonus, _ = gear[item]
                        summary = {k: int(v) if v.is_integer() else v for k,v in bonus.items()
                                   if k in ('dps', 'heal', 'mp5', 'spi', 'sta', 'int', 'str', 'agi', 'ap', 'armor', 'damageDone', 'rap', 'defense', 'dodge')}
                        items[item] = [name, required, kind, origin, zone, summary]
                if not chosen and lvl >= 20:
                    raise ValueError(f'Missing candidates in {key}')
    # Emit only the eligible sets, in ID order. The independent Olympus
    # comparison is calculated in the reader, never from a guide's ranking.
    for choices in eligible.values():
        for ids in choices.values():
            ids.sort()
    return examples, items, eligible, menu


def order(trees, preset):
    # Allocate the selected tree first, then the other trees, respecting lower
    # rows and same-row prerequisites. Check every intermediate budget.
    ranks = iter(map(int, preset['code'].split('.')[-1]))
    choices = []
    for tree in trees:
        rows = [(talent, next(ranks)) for talent in tree['talents']]
        for t, rank in rows:
            assert 0 <= rank <= t['maxRank']
        choices.append((tree, [(t, r) for t, r in rows if r]))
    assert next(ranks, None) is None
    result = []
    for tree, rows in sorted(choices, key=lambda p: p[0]['id'] != preset['specId']):
        purchased, used = set(), []
        while rows:
            t, rank = next((t, n) for t, n in rows if (not t['requires'] or t['requires'] in purchased)
                           and sum(n for row, n in used if row < t['row']) >= 5 * (t['row'] - 1))
            result.append([tree['name'], t['name'], rank, t['maxRank']])
            if rank == t['maxRank']:
                purchased.add(t['id'])
            used.append((t['row'], rank))
            rows.remove((t, rank))
    assert sum(r[2] for r in result) == preset['points'] == preset['level'] - 9
    return dict(spec=preset['specId'], context=preset['context'], level=preset['level'], split=preset['treePoints'], order=result)


def lessons(course):
    result = []
    for track in course['tracks'].values():
        for chapter in track['chapters']:
            if chapter.get('unavailable'):
                continue
            steps = [s['text'] for s in chapter.get('praxis', {}).get('steps', [])]
            if steps:
                result.append([chapter['section'], chapter['title'], steps])
    return result


def training():
    data = json.loads(read(UNI.parent / 'talents/data.json'))
    result = {}
    for cls in data['classes']:
        key = cls['id']
        course = json.loads(read(UNI / 'courses' / (key+'.json')))
        presets = json.loads(read(UNI / 'presets' / (key+'.json')))
        assert presets['talentRevision'] == data['revision'] == '02e1e101d1a5'
        result[key] = dict(lessons=lessons(course), specs={
            s['id']: dict(name=s['name'], lessons=lessons(s)) for s in course['specs']
        }, plans=[order(cls['trees'], p) for p in presets['presets']])
    return result


def tier_one(directory):
    # Names and IDs only. The UI flags the two tokens without encounter data.
    atlas = read(directory / 'ForeverAtlas/AtlasQuestIndex.lua')
    items = {int(i):name for i,name in re.findall(r'^t\[(\d+)\]="([^\t"]+)\t\{8:ammoType', atlas, re.M)}
    raw = read(directory / 'ForeverDungeonJournal/Systems/TierSets.lua')
    sets = raw.split('local SETS3 = {')[1].split('\n}')[0]
    tokens = raw.split('local T1_TOKENS = {')[1].split('\n}')[0]
    grid = [list(map(int, re.findall(r'\d+', row))) for row in tokens.splitlines() if '{' in row]
    groups = dict(re.findall(r'([A-Z]+) = (\d)', raw.split('local T1_GROUP = {')[1].split('}')[0]))
    result = {}
    for cls, idx in groups.items():
        names = []
        for line in sets.split(cls + ' = {')[1].split('\n    },')[0].splitlines():
            if 'name = ' not in line:
                continue
            ids = list(map(int, re.findall(r'\d{6}', line)))
            assert len(ids) == 6
            match = re.search(r'role = "(\w+)"', line)
            names.append([re.search(r'name = "([^"]+)"', line)[1], match[1].lower() if match else '',
                          [items.get(i, f'item {i}') for i in ids]])
        result[cls.lower()] = dict(sets=names, tokens=[
            [i, items[i]] for i in (row[int(idx)-1] for row in grid)])
    assert len(result) == 9
    return result


def reference(directory):
    raw = read(directory / 'ForeverDungeonJournal/Systems/Raids.lua')
    loot = raw.split('    local LOOT = {')[1].split('\n    }')[0]
    raids = {name: [[int(i),piece,slot] for i,piece,slot in re.findall(
        r'\{(\d+), "([^"]+)", "([^"]*)", \d', block)]
        for name, block in re.findall(r'        \["([^"]+)"\] = \{(.*?)\n        \},', loot, re.S)}
    assert len(raids) == 19 and all(raids.values())
    trainers = {}
    atlas = read(directory / 'ForeverAtlas/AtlasTrainingIndex.lua')
    ids = [196,197,198,199,200,201,202,227,264,266,1180,2567,5011,15590]
    for line in atlas.splitlines():
        row = re.match(r't\[(\d+)\]=\{\["classes"\]', line)
        if not row or int(row[1]) not in ids:
            continue
        classes = [c.title() for c in re.findall(r'\["([A-Z]+)"\]=true', line)]
        points = re.findall(r'\["faction"\]="(\w+)",\["name"\]="([^"]+)",\["npc"\]=(\d+),'
                            r'\["x"\]=([\d.]+),\["y"\]=([\d.]+),\["zone"\]=(\d+),', line)
        assert classes and points
        trainers[int(row[1])] = [classes,points]
    assert len(trainers) == len(ids)
    enchants = defaultdict(list)
    for slot, skill, name, effect in re.findall(r'slots = "(\w+)", skill = (\d+), name = "([^"]+)", effect = "([^"]+)"',
                                              read(directory / 'GearQuestForever/Enchant.lua')):
        if int(skill) <= 300 and len(effect) < 51:
            enchants[slot].append([int(skill), name, effect])
    suffixes = {}
    for cls in BANDS:
        raw = read(directory / ('GearQuestForever_' + cls.upper()) / f'Data.{cls.title()}.generated.lua')
        for name, example in re.findall(r'\{suffix="([^"]+)",[^{}\n]*?suffixRange="([^"]+)"',raw):
            suffixes.setdefault(name, example)
    return dict(raids=raids, trainers=trainers, enchants=enchants, suffixes=suffixes)


def teach(directory):
    """Join level, copper and prerequisite facts to the indexed spell IDs."""
    spells = {}
    for f in sorted((UNI / 'library').glob('details-*.json')):
        for detail in json.loads(read(f)).values():
            for kind, idx, label, *_ in detail.get('games', []):
                if kind == 'spell' and label:
                    spells[int(idx)] = label.title()
    raw = read(directory / 'ForeverAtlas/AtlasTrainingIndex.lua')
    source = raw.split('t=db.classes\n')[1].split('db.QuestSpells')[0]
    rows = {}
    for line in source.splitlines():
        cls = re.search(r't\["([A-Z]+)"\]', line)[1].lower()
        block = line.split('["spellsByLevel"]=')[1].split('["tomeTaughtSpells"]')[0]
        race = {1:'Human',2:'Orc',3:'Dwarf',4:'Night Elf',5:'Undead',6:'Tauren',7:'Gnome',8:'Troll'}
        readings = rows[cls] = []
        for match in re.finditer(r'\[(\d+)\]=\{\[1\]=\{\["cost"\]|(\["cost"\]=\d+)', block):
            if match[1]:
                lvl = int(match[1])
            sub = block[block.index('["cost"]', match.start()):].split('["cost"]',2)[1]
            cost = int(re.match(r'=(\d+)', sub)[1])
            sid = int(re.search(r'\["id"\]=(\d+)', sub)[1])
            gates = []
            needed = re.search(r'\["requiredIds"\]=\{([^}]+)\}',sub)
            if needed:
                gates.extend('#'+i for i in re.findall(r'=(\d+)',needed[1]))
            for key,value in re.findall(r'\["(race|faction|requiredTalentId|skill|level)"\]="?(\w+)',sub):
                if key == 'race':
                    gates.append(race.get(int(value),'race '+value))
                elif key == 'faction':
                    gates.append(value)
                elif key == 'requiredTalentId':
                    gates.append('talent #'+value)
                elif key == 'level':
                    gates.append('skill '+value)
            readings.append([lvl, sid, spells.get(sid,''), cost, ', '.join(gates)])
        assert len(readings) == block.count('["cost"]')
    return rows


def learn(directory):
    atlas = read(directory / 'ForeverAtlas/AtlasQuestIndex.lua')
    items = {int(i):name for i,name in re.findall(r'^t\[(\d+)\]="([^\t"]+)\t\{8:ammoType', atlas, re.M)}
    data = read(directory / 'RecipeLedger/Data.lua')
    assert 'build = "1.60.1.71139"' in data
    groups = {2449:'Potions',2450:'Elixirs',2451:'Flasks',2455:'Weapon oils',2460:'Weapon stones',2531:'First Aid'}
    result = defaultdict(list)
    for line in data.split('recipes = {')[1].split('yields = {')[0].splitlines():
        row = re.match(r'      \{ (\d+), (\d+), (\d+), \d+, \d+, \d+, \{[^}]*\}, (\d+), .*?, \{ ([\d, ]+) \}, \d+ \}',line)
        if not row:
            continue
        spell, cat, skill, item = map(int, row.groups()[:4])
        if cat not in groups or item not in items:
            continue
        listing = list(map(int,re.findall(r'\d+',row[5])))
        assert len(listing)%2 == 0
        mats = [[items.get(i,'item #'+str(i)),n] for i,n in zip(listing[::2],listing[1::2])]
        if mats:
            result[groups[cat]].append([items[item],spell,skill,item,mats])
    return result


def talent_map():
    # Retain numeric progressions, talent names, tree gates and links, without tooltip prose.
    data = json.loads(read(UNI.parent/'talents/data.json'))
    result = {}
    for cls in data['classes']:
        trees = result[cls['id']] = {}
        for tree in cls['trees']:
            talents = tree['talents']
            index = {t['id']: t['name'] for t in talents}
            nodes = trees[tree['name']] = []
            for t in talents:
                triggered = [name for name in index.values() if name != t['name'] and
                             re.search(r'\b'+re.escape(name)+r'\b',t['descriptions'][-1])]
                nodes.append([t['name'],t['row'],t['column'],t['maxRank'],index.get(t['requires'],''),
                              t['classic']['status'],t['passive'],t.get('cost',''),triggered])
    return result


def first_ten():
    # Resolve only numeric training milestones against the site's own game
    # index. Localized directory records point at the same English itinerary.
    directory = UNI / 'library'
    result, partitions = {}, {}
    for g in json.loads(read(directory / 'guides.json')):
        if g['language'] != 'en' or not g.get('character_class'):
            continue
        m = re.fullmatch(r'https://foreverdb.net/guide/((?!leveling-)[a-z-]+)', g['url'])
        if not m:
            continue
        code = g['id'][0]
        if code not in partitions:
            partitions[code] = json.loads(read(directory / ('details-'+code+'.json')))
        detail = partitions[code][g['id']]
        spell = {i:name.title() for kind, i, name, _ in detail['games'] if kind == 'spell'}
        levels = defaultdict(list)
        for _, label, line in detail['facts']:
            found = re.search(r'spell (\d+)', line)
            if found and label.isnumeric() and int(label) <= 10:
                sid = int(found[1])
                quest = re.search(r'quest (\d+)', line)
                # These IDs can describe a different faction or starting area.
                # They establish a quest gate, not that race's specific hand-in.
                levels[label].append(spell.get(sid, f'spell {sid}') + (' (local class quest)' if quest else ''))
        assert levels
        result[m[1]] = levels
    return result


if __name__ == '__main__':
    courses = training()
    ledger, notice = crafting_index()
    gear, facts, eligible, menu = equipment(Path(sys.argv[1]), ledger)
    sets = tier_one(Path(sys.argv[1]))
    dest = UNI / 'handbook-classes360-data.js'
    with dest.open('w', encoding='utf8', newline='\n') as output:
        output.write('// Generated by scripts/university/handbook-classes360.py. See that file for scope and selection.\n')
        output.write('// Talents Forever (https://talentsforever.com), CC BY 4.0, order adapted from Olympus presets.\n')
        output.write('// Craft bills from ForeverAtlas RecipeLedger 1.60.1.71091 with the 8 December overlay.\n')
        output.write(notice+'\n')
        license_text = read(Path(sys.argv[1])/'ForeverAtlas/WorldTrainingLicense.txt')
        output.write('// Training index source notice\n')
        for line in license_text.strip().splitlines():
            output.write(('// '+line).rstrip()+'\n')
        for key, values in [('training', courses), ('bands', gear), ('equipment', facts),
                            ('tier', sets), ('firstTen', first_ten()), ('reference', reference(Path(sys.argv[1]))),
                            ('rankIndex', teach(Path(sys.argv[1]))), ('materials', learn(Path(sys.argv[1]))),
                            ('trees',talent_map()), ('candidates',eligible), ('armory',menu)]:
            output.write('export const '+key+' = {\n')
            for k,v in values.items():
                output.write('  '+json.dumps(str(k))+': '+json.dumps(v, ensure_ascii=False, separators=(',', ':'))+',\n')
            output.write('};\n')
    print('Classes, level brackets, individual items, file size:', len(courses), len(gear), len(facts), dest.stat().st_size)
