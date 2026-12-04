# Hostile Forces page — design

Date: 2026-12-04 · Status: draft · Source: GitHub suggestion ("savegame analyser: show the Xenon forces")

## Intent

Players often find the Xenon passive. The usual explanations are that their ships are depleted, or that
their jobs keep them busy elsewhere (mining, patrolling home sectors). Today the analyser shows only how many
Xenon and Kha'ak ships of each size sit in each sector. That count can't answer the question. This page shows
the raw state of the hostile factions in a save so a player can see for themselves:

- where the ships are and what they are doing
- which fleets they belong to
- what their shipyards and wharfs hold
- how many ships are still waiting to be built

**Data first.** The page shows facts and plain counts, never verdicts like "Xenon are starved". Diagnosis would
mean guessing at thresholds the game's AI actually uses.

## Goals / non-goals / anti-goals

- **Goals**
  - A page under **My Save** listing every Xenon (default) or Kha'ak ship with its sector, order and
    commander/fleet.
  - Their stations, with what the production ones hold.
  - Their waiting jobs.
  - A summary strip of plain counts.
  - The map's hostile layer and this page read the same data.
- **Non-goals**
  - Loss history: the save's logbook only records the player's own losses, and no other source is known.
  - Other factions.
  - Positions finer than the sector.
  - Ship loadouts.
  - Live updates: the page shows the state at save time.
- **Anti-goals**
  - Any wording that tells the player why the Xenon behave as they do.
  - Showing undiscovered sectors or stations when the player has chosen "Discovered only" (spoilers).
  - Slowing down save reading noticeably for players who never open the page.

## Approaches

Picked: **A**.

- **A. A new `HostilesExtractor` in the single streaming pass.**
  - It sits next to the 13 existing extractors in `read-savegame.ts`.
  - Its data is stored with the save; the page opens instantly and the map layer reads the same data.
  - Cost: a little more time and storage for every save that is read.
- **B. Extend `EmpireExtractor`.** It already parses orders, commanders and fleets for player ships. Rejected:
  it mixes "your empire" with "the enemy" in an already large file.
- **C. Re-scan the kept save file when the page opens.** No cost for players who never visit the page.
  Rejected: tens of seconds on every visit for a late-game save, and no page at all when the file wasn't kept.

## Data: `HostilesExtractor` → `SaveHostiles`

**Files.**

- New extractor: `savegame/extractors/hostiles-extractor.ts`. It is registered in `read-savegame.ts`, exposed
  as `ActiveSave.hostiles`, and its key is `hostiles`.
- New model: `savegame/hostiles/save-hostiles-model.ts`.
- Factions: `HostilesExtractor.FACTIONS = ['xenon', 'khaak']`. This replaces `EmpireExtractor.HOSTILES`.

```ts
interface SaveHostiles {
	ships: SaveHostileShip[];
	stations: SaveHostileStation[];
	jobs: SaveHostileJob[];
}
interface SaveHostileShip {
	id: string;
	code: string;
	faction: string;
	macro: string;
	/** 0..3 = s, m, l, xl */
	size: number;
	sector: string;
	defaultOrder?: string;
	order?: string;
	/** component id of its commander (a ship or a station), if it has one */
	commander?: string;
	/** subordinate group assignment, e.g. `attack`, `defence`, `mining` */
	assignment?: string;
	/** job id, if the save records one on the ship (to confirm) */
	job?: string;
}
interface SaveHostileStation {
	/** component id, which ships name as their commander */
	id: string;
	/** joins to `SaveMap.stations` (by `code`) for modules, kind and trade offers */
	code: string;
	faction: string;
	macro: string;
	sector: string;
	known: boolean;
	wreck: boolean;
	/** ware -> amount held, from the station's cargo (to confirm) */
	stock: Record<string, number>;
	/** ship builds queued at this shipyard or wharf, oldest first (to confirm) */
	builds: SaveHostileBuild[];
}
interface SaveHostileBuild {
	/** the ship macro being built */
	macro: string;
	/** whether the build is running or still waiting (e.g. for wares), if the save says */
	state?: 'building' | 'waiting';
}
interface SaveHostileJob {
	id: string;
	faction: string;
	/** ships of this job waiting to spawn (to confirm) */
	waiting: number;
	/** ship size or macro the job builds, if the save gives it */
	ship?: string;
}
```

**Shared parsing.** Parsing of orders (default order plus first queued order) and of commander and subordinate
groups moves out of `EmpireExtractor` into a small helper. Candidates: extend `fleet-links.ts`, or add an
`order-reader.ts` next to it. Both extractors use the helper, so the logic is not duplicated.

**Only ships inside a sector count.** This matches today's rule: drones, and ships held in `jobs`, are not
counted as ships.

**The empire extractor stops counting hostile ships.**

- `SaveEmpire.hostileShips` is removed.
- `MapHostiles` and `HostilePresence.build` derive the per-sector size counts from `SaveHostiles.ships`.
- They take hostile stations from `SaveHostiles.stations` or keep using `SaveMap.stations`; the builder picks
  whichever is simpler.
- `MapHostiles` keeps taking hostile stations from `SaveMap.stations`, as today. `SaveHostiles.stations`
  adds only what the map data lacks: the component id and the stock. The page joins the two by `code`, and
  takes the station's kind (`StationTypes`), its modules and its trade offers from `SaveMap`.
- The map layer's behaviour does not change.

**Schema version.** `SAVEGAME_SCHEMA_VERSION` goes from 9 to 10. Saves whose file was kept are re-read
automatically by the existing updater (`savegame-store.ts`). Saves whose file wasn't kept show "Reload needed".

**Save probe (first plan step).** No late-game save has been inspected yet. Before writing the extractor, run
`scripts/check-savegame.mts` (or a throwaway probe) on a Xenon-heavy save and confirm:

1. where the job queue lives (`<jobs>`?) and how it records waiting ships and their faction;
2. whether a ship component carries its job id;
3. how NPC station cargo is stored: the same `ware` entries `EmpireExtractor` reads for player stations, or
   something else;
4. that orders, commanders and subordinate groups use the same elements as for player ships;
5. how a shipyard or wharf records its queued ship builds, and whether a build that waits for wares can be
   told apart from one in progress.

Fields the save doesn't provide are dropped from the model and the page. The spec is updated with what the
probe found.

## Page: `/hostiles` — "Hostile Forces"

**Navigation and shell.**

- A link in the **My Save** nav group (`header.component.ts`), after Event Log. Icon: a skull or swords from
  Lucide (builder's choice).
- The page is wrapped in the shared `app-save-page` shell, as the Empire page is. That shell handles the
  none / loading / reload-needed states.

**Layout**, top to bottom:

1. **Intro and save line.**
   - "Where the Xenon and Kha'ak ships are, what they are doing, and what their shipyards hold, as of save time."
   - Then the save name and game time, and a link to the galaxy map.
2. **Faction toggle.** Xenon | Kha'ak, Xenon by default, remembered in local storage.
3. **Summary strip** (`app-stat-tile`), plain counts only:
   - Ships (total, with the S/M/L/XL split)
   - Fleets: commanders (ships or stations) with at least one subordinate in the list
   - Ships by order: the top 3–4 default orders by count, e.g. "Patrol 42 · Mining 31 · Attack 12"
   - Stations (by kind: shipyard, wharf, defence platform, other)
   - Jobs waiting (number of ships waiting to spawn)
   - Builds queued at shipyards and wharfs (with how many are waiting, if the save says)
4. **Tabs:**
   - **Ships.**
     - A table: ship name (from the macro), size, sector (a link that focuses the map), order, commander or
       fleet, and job if known.
     - Group by: sector (default) | order | fleet. Fleets list the commander first with its subordinates
       indented, as on the Empire page. When the commander is a station, the group heading is that station
       (name and sector). When the commander isn't in the lists (for example, a ship outside any sector), the
       heading is "Unknown commander". Ships without a commander go under "No fleet". *(builder-check call)*
     - Sortable by column.
   - **Stations.**
     - One row per station: name (the game's name of its macro, as on the map layer), sector and stock.
       Stations whose kind (`StationTypes`) is shipyard or wharf come first. Kha'ak stations have no
       shipyard or wharf, so they just list by name. *(builder-check call)*
     - Shipyards and wharfs also show their build queue: the ships queued (name from the macro, count per
       kind), and which are building or waiting, if the save says.
     - Shipyards and wharfs first.
     - Stock shows the wares held, with amounts. A ware the station buys but holds none of is shown as 0, not
       hidden. "Buys" comes from its trade offers in `SaveMap`, if the probe shows cargo alone doesn't say.
   - **Jobs.** The waiting jobs: job (a readable name derived from its id), ship it builds, and waiting count.

**Discovered only.**

- The page has the same "Discovered only" checkbox as the map and shares its persisted setting
  (`map-discovered-only`).
- When it is on, ships and stations in sectors the player hasn't discovered are left out, and so are
  undiscovered stations. A ship's own `knownto` is not used: the filter works by sector for ships, as the map's
  counts do, so the page and the map show the same numbers. *(builder-check call)*
- The summary counts follow the filter, with a note that some are hidden.
- Jobs are not sector-bound and always show.

**Links from existing pages.**

- The map's hostiles panel gets a "Details" link to `/hostiles`.
- The Xenon and Kha'ak faction detail pages get "Their forces in your save", shown only when a save is active.

## Reload texts

Each text tells the player what to do, in the voice of the existing texts.

| Where | When | Text |
|---|---|---|
| Hostile Forces page (`app-save-page` `reloadText`) | the active save has no `hostiles` data and its file wasn't kept | "Reload this save to see the Xenon and Kha'ak forces" (links to /saves, like the Empire page) |
| Hostile Forces page | save active and up to date, but no hostile data at all | "No Xenon or Kha'ak ships or stations in this save." |
| Map hostiles panel | the active save has map data but no `hostiles` data | Replaces today's note "ship counts need a save loaded with this version" with "Reload this save to see Xenon and Kha'ak ships" (links to /saves) |
| Map hostiles panel footer | data present | "Stations and ships as of save time." The "this version" sentence is dropped. |

All texts go through `$localize` / `i18n` and are merged into the XLIFF files as usual.

## Testing

- **Extractor spec** with a small XML fixture (extend `testdata/map-fixture.ts` or add a new fixture) covering:
  - a Xenon fleet: commander with subordinates and orders
  - a Kha'ak ship
  - a drone (left out)
  - a Xenon shipyard with cargo and a build queue
  - a wreck
  - the job queue
- **Model and service specs** for the grouping, the summary counts and the "Discovered only" filter.
- `HostilePresence` and `MapHostiles` specs updated for the new source. The map behaviour must not change.
- **Node check:** `scripts/check-savegame.mts` prints hostile totals for a real save.

## Left to the builder

- Where the shared order and commander helper lives, and what it is called.
- The Lucide icon.
- The table and grouping components: reuse what the Empire ships table does where it fits.
- Readable job names: take them from game text if the data files have them, else derive them from the id.
