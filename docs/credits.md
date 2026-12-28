# Sources and credits

English · [简体中文](credits.zh-CN.md) · [Home](../README.md) · [Player guide](guide.md)

[RNGenius](https://github.com/taxi-exhaust/RNGenius) is an independent calculator by [taxi-exhaust](https://github.com/taxi-exhaust). Thanks to the Hypixel SkyBlock Wiki editors, artists and players who document drop tables, game mechanics and item changes. Hypixel and Mojang have no affiliation with this project.

## Prices and perks

Thanks to [SkyCofl](https://sky.coflnet.com/data) for providing Bazaar and Auction House median prices through its [public API](https://sky.coflnet.com/wiki/api). [**Recent**](guide.md#check-prices) uses the [`recent` field](https://github.com/Coflnet/SkyCrafts/blob/af81718b4c9deb38fd85c1cf30e8d0f43e283206/Services/PriceDropService.cs#L43-L99) in [`/api/prices/change`](https://sky.coflnet.com/api/prices/change).

SkyCofl’s [price estimates](https://github.com/Coflnet/SkyBackendForFrontend/blob/cf7e95aead2275a7a5b719e6b9b4b8278f8b5bff/Services/PricesService.cs#L24-L132) normally use the median of 48 hours of Bazaar bid–ask midpoints or Auction House sale prices per unit. For fewer than three qualifying auction sales, SkyCofl looks back 14 days.

The browser reads public data from the [Hypixel API](https://api.hypixel.net/). [Bazaar](https://api.hypixel.net/v2/skyblock/bazaar) supplies orders, [Auction House](https://api.hypixel.net/v2/skyblock/auctions?page=0) supplies active Buy It Now listings, and [Election](https://api.hypixel.net/v2/resources/skyblock/election) supplies mayor and minister perks. The [item catalog](https://api.hypixel.net/v2/resources/skyblock/items) provides IDs and NPC prices. The [Vincent page](https://hypixelskyblock.minecraft.wiki/w/Vincent) lists dye rotations by SkyBlock year.

## Game rules and loot tables

The following community Wiki pages explain the main inputs. The [import script](../scripts/import_wiki.py) lists the individual floor and boss tables.

- **Meter XP** — [RNG Meters](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters) · [RNG Meter Boosts](https://hypixelskyblock.minecraft.wiki/w/RNG_Meters#RNG_Meter_Boosts) · [Daemon Shard](https://hypixelskyblock.minecraft.wiki/w/Daemon_Shard) · [RNG Juice](https://hypixelskyblock.minecraft.wiki/w/RNG_Juice) · [Pity](https://hypixelskyblock.minecraft.wiki/w/Pity) · [SkyBlock Time](https://hypixelskyblock.minecraft.wiki/w/SkyBlock_Time)
- **Frozen Corpses** — [Frozen Corpse](https://hypixelskyblock.minecraft.wiki/w/Frozen_Corpse) · [Glacite Mineshafts](https://hypixelskyblock.minecraft.wiki/w/Glacite_Mineshafts) · [The Forge](https://hypixelskyblock.minecraft.wiki/w/The_Forge) · [Skeleton Key](https://hypixelskyblock.minecraft.wiki/w/Skeleton_Key) · [Umber Key](https://hypixelskyblock.minecraft.wiki/w/Umber_Key) · [Tungsten Key](https://hypixelskyblock.minecraft.wiki/w/Tungsten_Key)
- **Crystal Nucleus** — [Crystal Nucleus](https://hypixelskyblock.minecraft.wiki/w/Crystal_Nucleus) · [King Yolkar](https://hypixelskyblock.minecraft.wiki/w/King_Yolkar) · [Jungle Key](https://hypixelskyblock.minecraft.wiki/w/Jungle_Key) · [Precursor Apparatus](https://hypixelskyblock.minecraft.wiki/w/Precursor_Apparatus)
- **Catacombs** — [Kismet Feather](https://hypixelskyblock.minecraft.wiki/w/Kismet_Feather) · [Dungeon Reward Chest](https://hypixelskyblock.minecraft.wiki/w/Dungeon_Reward_Chest) · [F7](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_VII/Loot) · [M4](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_IV/Master_Mode_Loot) · [M5](https://hypixelskyblock.minecraft.wiki/w/The_Catacombs_-_Floor_V/Master_Mode_Loot)
- **Slayer** — [Slayer](https://hypixelskyblock.minecraft.wiki/w/Slayer) · [Magic Find](https://hypixelskyblock.minecraft.wiki/w/Magic_Find) · [Aatrox](https://hypixelskyblock.minecraft.wiki/w/Aatrox)
- **Superpairs** — [Experiments](https://hypixelskyblock.minecraft.wiki/w/Experiments) · [Ananke Feather](https://hypixelskyblock.minecraft.wiki/w/Ananke_Feather) · [Guardian Pet](https://hypixelskyblock.minecraft.wiki/w/Guardian_Pet) · [Enchanting Wisdom](https://hypixelskyblock.minecraft.wiki/w/Enchanting_Wisdom) · [Experience](https://hypixelskyblock.minecraft.wiki/w/Experience)
- **Trading** — [Bazaar](https://hypixelskyblock.minecraft.wiki/w/Bazaar) · [Auction House](https://hypixelskyblock.minecraft.wiki/w/Auction_House) · [Derpy](https://hypixelskyblock.minecraft.wiki/w/Derpy)

[Hypixel’s Magic Find update](https://hypixel.net/threads/hypixel-skyblock-0-27-3-magic-find-rework-accessory-bag-revamp-and-more.6169127/) describes multiple drops. Its interaction with a full Slayer meter is still uncertain. [NotEnoughUpdates #2351](https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO/pull/2351) records an earlier M4 Spirit Mask entry. RNGenius uses the in-game requirement of 87,900 Dungeon Score. The Frozen Corpses [test prices](../tests/fixtures/corpse-prices.json) come from a comparison with [Glacite Lab](https://github.com/exhaust-pipe/Glacite_Lab/tree/126d3b87c631164492c57e91f4b782ce7c7aefdb).

## Artwork, fonts and software

- **Game art** — The [asset manifest](../public/art/sources.txt) links the Wiki file histories, authors and terms for each scene, character and item render, including [Village](https://hypixelskyblock.minecraft.wiki/w/File:Village_%280.24.2%29.png) and [Glacite Mineshafts](https://hypixelskyblock.minecraft.wiki/w/File:Glacite_Mineshafts.png). Images are resized, converted to WebP or combined into an icon sheet. The [die logo](../public/art/die.svg) is drawn on a 16 × 16 grid.
- **Rights** — Game imagery belongs to Hypixel Inc., Mojang Studios and the respective rights holders. [Wiki contributions](https://hypixelskyblock.minecraft.wiki/w/Hypixel_SkyBlock_Wiki:Copyrights) are covered by [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) unless a file states otherwise.
- **Fonts** — English body text uses [Inter](../public/licenses/inter.txt). RNG Grid is a renamed, grid-aligned derivative of [Jersey 10](../public/licenses/jersey-10.txt). Chinese uses system fonts. The repository also retains RNG Han, a renamed subset of [GNU Unifont 16.0.04](../public/licenses/unifont.txt). The three bundled fonts use the SIL Open Font License 1.1.
- **Code** — RNGenius source code uses [AGPL-3.0-only](../LICENSE). The [third-party notices](../public/licenses/vendor.txt) cover React, React DOM, Scheduler, fflate and Tabler Icons. Artwork and fonts retain their own licenses.
