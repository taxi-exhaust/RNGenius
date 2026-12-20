"""Import numerical loot data and the item artwork manifest. Requires Python 3.10+ and lxml.

Cached source HTML is never shipped to users. Remove individual cached pages to refresh.
The application has no runtime dependency on the wiki or its HTML layout.
"""
from pathlib import Path
import json
import re
import subprocess
from urllib.parse import unquote
from functools import lru_cache
from statistics import mean

from lxml import html

BASE = Path(__file__).resolve().parents[1]
CACHE = BASE / ".cache"
OUTPUT = BASE / "src/data"
WIKI = "https://hypixelskyblock.minecraft.wiki"
ROMAN = "I II III IV V VI VII VIII IX X".split()


def read(url, filename):
    file = CACHE / filename
    if not file.exists():
        file.parent.mkdir(parents=True, exist_ok=True)
        data = subprocess.check_output(["curl", "-fsSL", "--compressed", "--retry", "2", "--max-time", "50", url])
        file.write_bytes(data)
    return file.read_text()


@lru_cache(None)
def tables(page):
    doc = html.fromstring(read(WIKI + "/w/" + page, "wiki/" + page.replace("/", "_") + ".html"))
    return doc.xpath('//div[contains(@class,"mw-parser-output")]//table[contains(@class,"wikitable")]')


def text(node):
    return " ".join(node.text_content().split())


def rows(table):
    for row in table.xpath("./tbody/tr[td]"):
        cells = row.xpath("./td")
        yield cells[0], [text(c) for c in cells]


def num(value):
    return int(re.search(r"[\d,]+", value)[0].replace(",", ""))


def chance(value):
    return float(value.split("%")[0]) / 100


def key(name):
    return re.sub("[^A-Z0-9]+", "_", name.upper().replace("'", "")).strip("_")


def raw_image(src):
    return re.sub(r"/thumb/([^/]+)/\d+px-[^?]+", r"/\1", src)


api = "https://api.hypixel.net/v2/"
mob = json.loads(read(api + "resources/skyblock/items", "api/items.json"))["items"]
products = json.loads(read(api + "skyblock/bazaar", "api/bazaar.json"))["products"]
by_name = {}
for entry in mob:
    if name := entry.get("name"):
        if name not in by_name or len(entry["id"]) < len(by_name[name]["id"]):
            by_name[name] = entry
catalog = {v["id"]: v for v in mob}
assets = {}
items = {}

# The public API often keeps the names used before a SkyBlock update.
BOOK_IDS = {"Woodsplitter": "ARCANE", "Drain": "SYPHON", "Gravity": "DRAGON_HUNTER",
            "Duplex": "ULTIMATE_REITERATE"}
IDS = {
    "Spirit Pet": "PET_SPIRIT_LEGENDARY", "Guardian Pet": "PET_GUARDIAN_LEGENDARY",
    "EPIC Spirit Pet": "PET_SPIRIT_EPIC", "Auto Recombobulator": "AUTO_RECOMBOBULATOR",
    "Undead Essence": "ESSENCE_UNDEAD", "Wither Essence": "ESSENCE_WITHER",
    "Diamond Essence": "ESSENCE_DIAMOND", "Gold Essence": "ESSENCE_GOLD",
    "Inferno Demonlord Shard": "SHARD_BURNINGSOUL",
    "Dead Man's Chestplate": "DEAD_MANS_CHESTPLATE",
    "Wisp's Ice-Flavored Water I Splash Potion": "WISP_POTION",
    "Void Conqueror Enderman Skin": "PET_SKIN_ENDERMAN_SLAYER",
}
ALIASES = {
    "Auto Recombobulator": "Auto Recombobulator 3000", "LEGENDARY Spirit Pet": "Spirit Pet",
    "LEGENDARY Guardian Pet": "Guardian Pet", "The One": "The One IV",
}
CRYSTALS = {"Jasper", "Ruby", "Onyx", "Peridot", "Citrine", "Aquamarine", "Opal"}
MANUAL = {gem + " Crystal" for gem in CRYSTALS} | {"Coven Seal", "Unfanged Vampire Part", "McGrubber's Burger"}


def identifier(name):
    if name in IDS:
        return IDS[name]
    if name.endswith(" Dye"):
        return "DYE_" + key(name[:-4])
    if name.endswith(" Shard") and "SHARD_" + key(name[:-6]) in products:
        return "SHARD_" + key(name[:-6])
    if name.endswith(" Rune"):
        return "RUNE_" + key(name[:-5]) + "_1"
    if name in by_name:
        return by_name[name]["id"]
    if m := re.fullmatch(r"(.+) ([IVX]+)", name):
        level = ROMAN.index(m[2]) + 1
        stem = BOOK_IDS.get(m[1], key(m[1]))
        normal = f"ENCHANTMENT_{stem}_{level}"
        ultimate = f"ENCHANTMENT_ULTIMATE_{stem}_{level}"
        if normal in products:
            return normal
        if ultimate in products:
            return ultimate
        raise ValueError(f"Unknown book {name}")
    return key(name)


def item(name, cell=None):
    name = re.sub(r"\[\d+\]", "", name).strip()
    name = re.sub(r"^Enchanted Book(?: Bundle)? \((.+)\)$", r"\1", name)
    name = ALIASES.get(name, name)
    uid = identifier(name)
    if uid not in items:
        source = "manual" if name in MANUAL else ("bazaar" if uid in products else "auction")
        npc = catalog.get(uid, {}).get("npc_sell_price", 0)
        if uid == "DEAD_MANS_CHESTPLATE":
            npc = 100000
        if uid == "PET_SKIN_ENDERMAN_SLAYER":
            npc = 100000
        items[uid] = {"name": name, "source": source, "npc": npc}
    assert items[uid]["name"] == name, (name, uid, items[uid])
    if cell is not None:
        images = cell.xpath(".//img/@src")
        if images:
            assets[uid] = raw_image(images[0])
        links = cell.xpath('.//a[starts-with(@href,"/w/") and not(starts-with(@href,"/w/File:"))]/@href')
        if links:
            items[uid]["wiki"] = unquote(links[0][3:])
    return uid


def meter(table):
    entries = [(item(r[0], cell), num(r[-1])) for cell, r in rows(table)]
    assert len(dict(entries)) == len(entries), "Duplicate RNG Meter target"
    return dict(entries)


def pool(table):
    result = []
    for cell, row in rows(table):
        count, name = row[0].split(" ", 1)
        result.append([item(name, cell), int(count), num(row[1]) if row[1] != "?" else None])
    return result


def import_slayer(boss):
    drops = [t for t in tables(boss) if text(t).startswith("Drops - ")]
    vampire = boss == "Riftstalker_Bloodfiend"
    costs = [num(row[1 if vampire else 2]) for _, row in rows(tables(boss)[0]) if row[2] != "0 Coins"]  # skip the second phase of Tarantula V
    tiers = []
    for index, table in enumerate(drops):
        loot = []
        for cell, row in rows(table):
            if len(row) < 3 or "%" not in row[2]:
                continue  # coins, combat and player XP
            amount = mean(map(int, row[1].split("-")))
            level = num(row[3]) if len(row) > 3 and row[3] else 0
            loot.append([item(row[0], cell), amount, chance(row[2]), level])
        assert loot[0][2] == 1
        xp = ([10, 25, 60, 120, 150] if vampire else [5, 25, 100, 500, 1500])[index]
        tiers.append({"fee": costs[index], "xp": xp, "loot": loot})
    assert len(tiers) == len(costs) >= 4
    return {"name": boss.replace("_", " "), "tiers": tiers}


def chest(table, base_quality):
    base = num(re.search(r"\(Base (.+?) Coins\)", text(table))[1])
    loot = []
    for cell, row in rows(table):
        name = row[0]
        qty = 1
        if m := re.match(r"(\d+)x (.+)", name):
            qty, name = int(m[1]), m[2]
        price, cost, weight = map(num, row[1:4])
        # Fixed entries, independent dyes, and mutually exclusive shard drops.
        fixed = chance(row[5]) if not weight and not cost else 0
        loot.append([item(name, cell), qty, price, cost, weight, fixed])
    assert len(loot) >= 7 and any(r[3:5] == [1, 0] for r in loot)
    return {"price": base, "quality": base_quality, "loot": loot}


reference_chances = []


def dungeon_targets(name, table, top):
    """Reconcile both directions. A new weighted reward needs review even
    when the separate list of RNG Meter targets has not caught up yet."""
    goals = meter(table)
    weights = {r[0]: r[4] for r in top["loot"] if r[4]}
    dyes = {r[0] for r in top["loot"] if r[0].startswith("DYE_")}
    candidates = (weights.keys() - {"ESSENCE_WITHER"}) | dyes
    assert not goals.keys() - candidates, (name, "No roll for target", goals.keys() - candidates)
    # M4 eligibility was observed in game and recorded by NEU #2351.
    # NEU's Feb 25 score predates the Feb 26 Spirit Mask rate correction.
    confirmed = {("M4", "SPIRIT_MASK"): 87900}  # /rngmeter, 20 Dec 2026
    # Wither Shard is rolled with weight 350, but does not appear in the F7
    # meter menu. Keep the weight in the denominator and show its natural odds.
    drop_only = {("F7", "SHARD_WITHER")}  # /rngmeter, 20 Dec 2026
    assert not any((name, uid) in drop_only for uid in goals), (name, "Review drop-only items")
    # Giant Killer VII was added to M6 on Dec 7, after the published menu
    # table. Offer an opt-in simulation until eligibility is confirmed.
    unconfirmed = {("M6", "ENCHANTMENT_GIANT_KILLER_7")}
    manual = {}
    for uid in sorted(candidates - goals.keys()):
        key = (name, uid)
        if key in drop_only:
            continue
        if key not in confirmed.keys() | unconfirmed:
            raise ValueError(f"{name}: check whether {uid} is in the in-game RNG Meter")
        score = 300 * sum(weights.values()) // weights[uid]
        if key in confirmed:
            assert score == confirmed[key], (key, "Review in-game score", score)
            goals[uid] = confirmed[key]
        else:
            manual[uid] = score
    # Some M4 rows still reflect the former 292-weight pool. Spirit Mask
    # (87,900) and Second Master Star (10,987) both confirm 293 today.
    if name == "M4":
        total = sum(weights.values())
        assert goals["SPIRIT_MASK"] == total * 300 == 87900
        assert goals["SECOND_MASTER_STAR"] == total * 300 // weights["SECOND_MASTER_STAR"]
        for uid in goals.keys() & weights.keys():
            if goals[uid] == 300 * 292 // weights[uid]:
                goals[uid] = 300 * total // weights[uid]
    result = {"targets": goals}
    if manual:
        result["manualTargets"] = manual
    return result


def floors():
    targets = [t for t in tables("RNG_Meters") if "RNG Meter Target" in text(t)[:80]]
    qualities = [r[1:] for _, r in rows(tables("Dungeon_Reward_Chest")[2])]
    assert len(targets) == len(qualities) == 14
    result = {}
    for i, t in enumerate(targets):
        master = i >= 7
        floor = i % 7 + 1
        name = ("M" if master else "F") + str(floor)
        page = "The_Catacombs_-_Floor_" + ROMAN[floor - 1] + "/" + ("Master_Mode_" if master else "") + "Loot"
        chests = []
        for j, tab in enumerate(tables(page)):
            # M5's floor-specific wood table specifies 135 → 196. The generic
            # overview says 140, which would produce 202. Allow either in the UI.
            base_quality = 135 if name == "M5" and j == 0 else num(qualities[i][j])
            chests.append(chest(tab, base_quality))
            # Keep both published control columns outside the production bundle.
            for col in [-2, -1]:
                label = text(tab.xpath('.//th')[col])
                q = int(re.search(r"(\d+) Quality", label)[1])
                reference_chances.append({
                    "floor": name, "chest": j, "quality": q,
                    "maxed": col == -1, "plus": "S+" in label,
                    "values": [chance(r[col]) for _, r in rows(tab)]
                })
        assert len(chests) == (6 if floor >= 5 else 5)
        result[name] = {**dungeon_targets(name, t, chests[-1]), "chests": chests}
    return result


bosses = ["Revenant_Horror", "Tarantula_Broodfather", "Sven_Packmaster",
          "Voidgloom_Seraph", "Riftstalker_Bloodfiend", "Inferno_Demonlord"]
data = {
    "experiments": meter(tables("Experiments")[5]),
    "corpses": {"targets": meter(tables("Frozen_Corpse")[10]),
                "pools": [pool(tables("Frozen_Corpse")[n]) for n in [5, 6, 7]]},
    "nucleus": {"targets": meter(tables("Crystal_Nucleus")[3]),
                "pool": pool(tables("Crystal_Nucleus")[1])},
    "slayers": [import_slayer(boss) for boss in bosses],
    "floors": floors()
}
for activity, heading, dye in [
    ("corpses", "Frozen Corpses RNG Meter XP Values", "DYE_FROSTBITTEN"),
    ("nucleus", "Crystal Nucleus RNG Meter XP Values", "DYE_JADE"),
]:
    entry = data[activity]
    reference = next(t for t in tables("RNG_Meters") if text(t).startswith(heading))
    assert entry["targets"] == meter(reference), (activity, "Conflicting target tables")
    pools = entry["pools"] if activity == "corpses" else [entry["pool"]]
    ids = {r[0] for pool in pools for r in pool} | {dye}
    assert not entry["targets"].keys() - ids, (activity, "Target absent from loot pool")
for boss in data["slayers"]:
    for tier in boss["tiers"][2:]:
        assert [r[0] for r in tier["loot"] if r[2] == 1] == [tier["loot"][0][0]], boss["name"]
for extra in ["Kismet Feather", "Dungeon Chest Key", "Ananke Feather", "Precursor Apparatus", "Jungle Key", "Experience Bottle",
              "Goblin Egg", "Grand Experience Bottle", "Wishing Compass", "Colossal Experience Bottle",
              "Perfect Plate", "Sludge Juice",
              "Control Switch", "Superlite Motor", "Synthetic Heart", "Electron Transmitter",
              "FTX 3070", "Robotron Reflector"]:
    uid = item(extra)
    items[uid].setdefault("wiki", extra.replace(" ", "_"))
for uid in ["CONTROL_SWITCH", "SUPERLITE_MOTOR", "SYNTHETIC_HEART", "ELECTRON_TRANSMITTER", "FTX_3070", "ROBOTRON_REFLECTOR"]:
    assets[uid] = "/images/" + items[uid]["name"].replace(" ", "_") + ".png"
assert len(data["experiments"]) == 58
assert len(data["corpses"]["targets"]) == 26 and len(data["nucleus"]["targets"]) == 17
assert [sum(d[2] or 0 for d in pool) for pool in data["corpses"]["pools"]] == [16750, 6640, 3515]
assert sum(d[2] for d in data["nucleus"]["pool"]) == 307212
for uid in sorted(items):
    if items[uid]["source"] == "auction" and uid not in catalog:
        print("Check auction only", uid, items[uid]["name"])


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


save(OUTPUT / "items.json", dict(sorted(items.items())))
save(OUTPUT / "loot.json", data)
save(CACHE / "artwork.json", assets)
save(CACHE / "wiki-odds.json", reference_chances)
print(len(items), "items,", len(assets), "item images")
