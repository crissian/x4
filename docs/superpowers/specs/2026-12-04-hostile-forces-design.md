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

## Revision 2 — generic faction forces (2026-12-04)

Decided by the user mid-build: the feature must not be tied to Xenon and Kha'ak, so any faction, or all of them,
can be added easily. This section overrides the rest of the document wherever they differ.

**User decisions.**

- The page is renamed **"Faction Forces"**, at route `/forces`. Code names become generic too.
- The reader collects a configurable set of factions: a list of faction ids, or `'all'`. It ships set to
  `['xenon', 'khaak']`. Switching to more factions is a one-line change. Measure the save size before
  switching to `'all'`.

**Builder calls** (the controller's, open to correction).

- **One setting.**
  - The file is `src/app/savegame/forces/force-factions.ts`.
  - It holds `type FactionSelection = readonly string[] | 'all'` and
    `FORCE_FACTIONS: FactionSelection = ['xenon', 'khaak']`.
  - `'all'` means every owner except `player`.
  - The extractor takes the selection as a constructor argument, defaulting to `FORCE_FACTIONS`, so tests can
    pass `'all'`.
- **Generic job faction.**
  - A job takes the most common owner of its waiting ships.
  - A job with no waiting ships takes the faction from its id: strip a leading `masstraffic_`, then take the
    text before the first `_`.
  - Either way, the job is kept only if that faction is selected.
  - A job with no waiting ships is kept only when that faction owns a read ship or station (final review: id
    prefixes like `dummy`, `hab` or `court` are not factions).
- **Renames.** None of these names has been released, so the schema stays 10.

  | Old | New |
  |---|---|
  | `HostilesExtractor`, key `hostiles` | `ForcesExtractor`, key `forces` |
  | `ActiveSave.hostiles` | `ActiveSave.forces` |
  | `SaveHostiles` / `SaveHostileShip` / `…Station` / `…Build` / `…Job` | `SaveForces` / `SaveForceShip` / … |
  | `savegame/hostiles/` | `savegame/forces/` |
  | page folder `src/app/hostiles/` | `src/app/forces/` |
  | `Hostile*` page types, builders and components | `Force*` |
  | `HostileForcesStore` | `FactionForcesStore` |
  | local-storage keys `hostiles-faction`, `hostiles-group-by` | `forces-faction`, `forces-group-by` |
  | i18n ids `@@hostiles.*` | `@@forces.*` |
- **The map stays hostile-only.**
  - `HostilePresence`, `MapHostiles` and the hostiles panel keep their names and their Xenon/Kha'ak list.
  - They read `ActiveSave.forces` and filter it to that list.
  - A test pins that the map's factions are all in `FORCE_FACTIONS` (or that it is `'all'`).
  - The panel's "Details" link goes to `/forces`.
- **Faction picker.**
  - A `<select>` replaces the Xenon | Kha'ak toggle.
  - Its options are the factions present in the `forces` data (ships, stations or jobs), named by
    `FactionService`, sorted by name.
  - The default is `xenon` when present, else the first option.
  - The choice is persisted as `forces-faction`, and `?faction=` overrides it at start.
  - A remembered faction that is absent from the save falls back to the default.
- **Nav.** "Faction Forces", still after Event Log. Icon: `LucideSwords`.
- **Faction detail link.** "Their forces in your save" shows for any faction that `FORCE_FACTIONS` selects, while
  a save is active.
- **Copy.** It replaces the page rows of "Reload texts". The map rows are unchanged.

  | Where | Text |
  |---|---|
  | page `reloadText` | "Reload this save to see the faction forces" |
  | page, no data for any read faction | "No faction ships or stations in this save." |
  | page intro | "Where each faction's ships are, what they are doing, and what their shipyards hold, as of save time." |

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
	/** job id, from the ship's `<source class="job" job="…"/>` child (ships spawned by script have none) */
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
	/** ware -> amount held, from `storage` module `cargo/ware` (same elements as player stations) */
	stock: Record<string, number>;
	/** ship builds at this shipyard or wharf (`buildtasks/inprogress` then `buildtasks/queue`), oldest first */
	builds: SaveHostileBuild[];
}
interface SaveHostileBuild {
	/** the ship macro being built: the macro of the job ship the build's `component` names */
	macro: string;
	/** `building` = under `buildtasks/inprogress`, `waiting` = under `buildtasks/queue` */
	state?: 'building' | 'waiting';
	/** ware ids under the build's `resources/insufficient`: what it waits for; empty when nothing is missing */
	missing: string[];
}
interface SaveHostileJob {
	id: string;
	/** owner of its waiting ships; for a job with none, from the id (`xenon_…`, `khaak_…`, `masstraffic_xenon_…`) */
	faction: string;
	/** ship components under `job/waiting/ship` */
	waiting: number;
	/** macro of its waiting ships (the most common one when they differ); none when nothing waits */
	ship?: string;
}
```

**Shared parsing.** Parsing of orders (default order plus first queued order) and of commander and subordinate
groups moves out of `EmpireExtractor` into a small helper. Candidates: extend `fleet-links.ts`, or add an
`order-reader.ts` next to it. Both extractors use the helper, so the logic is not duplicated.

**Wrecked ships are not forces.** Ship components with `state="wreck"` are left out of `ships` (and so out
of the map layer's counts, which today include them: 34 of 161 Xenon ships in save A). *(probe ruling)*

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

## Save layout (probe)

Probed on 2026-12-04 with a throwaway streaming probe (`TextStream` + `XmlStreamScanner`, one pass, about 7 s)
on two late-game saves from other players (game 7.x): save A (the main one) and save B (cross-check). The
layouts match; the counts differ. All five questions have answers in the save, so no model field is dropped.

### 1. The job queue

`savegame/universe/jobs/job`, the first child of `universe`, before any cluster. A job has only `id` (plus
`active="1"` or `firsttime="1"` on a few); **no faction attribute**. Ships the job still wants are full ship
components under `job/waiting/ship/component`, owned by the job's faction. A job with nothing waiting has no
`waiting` child (all Kha'ak jobs in both saves).

```xml
<job id="xenon_fighter_escort_s_patrol">
  <waiting>
    <ship>
      <component class="ship_s" macro="ship_xen_s_fighter_02_a_macro" code="…" owner="xenon" spawntime="…" id="[0xe65]">
        <source job="xenon_fighter_escort_s_patrol" seed="…" sector="[0x89316]" zone="[0x89340]" commander="[0x89a02]" class="job"/>
        <buildtasks build="[0x292b]"/>   <!-- only when a shipyard has queued it -->
        …
    </ship>
    <subordinate subordinate="[0x376d]" commander="[0x88303]" job="xenon_frigate_escort_m"/>
  </waiting>
  <requested>
    <request ship="[0x149a]" requester="[0x81851]" timeout="1302110.771" ware="ore"/>
  </requested>
</job>
```

- `waiting` = number of `waiting/ship/component` elements. Faction = their `owner`; for a job with none, the id
  prefix (`xenon_`, `khaak_`, `masstraffic_xenon_`).
- `waiting/subordinate` (existing ships to hand to a commander) and `requested/request` (a waiting ship asked
  for by a sector, with a ware for traders and miners) are not used.
- The extractor must not descend into the waiting components for anything else: they are not in a sector and
  are not counted as ships.

### 2. Job id on a ship

Not an attribute. A ship component has the child `<source class="job" job="<job id>" … commander="…"/>`.
Other `source` classes: `script` (most Kha'ak), `commandeered`, `production`; those have no `job`. Ship
component attributes seen: `class macro connection code owner spawntime thruster id knownto state` plus the
attack bookkeeping ones (`attacker attackmethod attacktime …`) and, rarely, `level variation capturable`. No
`job`/`jobid` attribute.

### 3. NPC station cargo

The same elements `EmpireExtractor` reads for player stations:
`station/connections/connection/component[class="storage"]/cargo/ware ware=… amount=…`. Xenon stations hold
only `energycells`, `ore`, `silicon`. Also present but not used: `station/supplies/wares/ware` (station
resupply), `station/trade/offers/production/trade buyer="<station id>" ware=… amount=… desired=…` (its buy
offers, already in `SaveMap`) and `station/trade/prices/reference/ware buy=… sell=…`.

```xml
<component class="storage" macro="xenon_small_station_01_storage_01_macro" connection="space" id="[0x50b44]">
  <cargo>
    <ware ware="silicon" amount="13942"/>
```

Station attributes: `class macro code owner id knownto="player" basename spawntime` and `state="construction"`
or `state="wreck"`. Xenon shipyards and wharfs share one macro, `station_xen_shipyard_base_01_macro`; the kind
comes from the build module (`buildmodule_xen_ships_xl_macro` = shipyard, `buildmodule_gen_ships_m_dockarea_01_macro`
= wharf), which `StationTypes` already gets right from `SaveMap` modules. Kha'ak stations
(`landmarks_kha_hive_01_macro`, `landmarks_kha_nest_01_macro`, `landmarks_kha_weaponplatform_01_macro`) have no
storage cargo, no build modules and no build tasks.

### 4. Orders, commanders and subordinate groups

The same elements as for player ships, so the shared helper applies unchanged:

```xml
<component class="ship_m" macro="ship_xen_m_corvette_02_a_macro" owner="xenon" id="[0x4dbea]" …>
  <source job="xenon_frigate_patrol_m_zone_everywhereelse" … class="job"/>
  <subordinates><group index="1" assignmment="defence"/></subordinates>
  <orders><order id="[0x27ca]" default="1" order="Patrol" state="started">…</order></orders>
  <connections>
    <connection connection="subordinates" id="[0x4dbf5]"><connected connection="[0x4dc00]"/></connection>
…
<component class="ship_s" macro="ship_xen_s_fighter_01_a_macro" owner="xenon" id="[0x4dbfe]" …>
  <subordinate group="1"/>
  <orders><order id="[0x27cb]" default="1" order="Escort" state="started">…</order></orders>
  <connections>
    <connection connection="commander" id="[0x4dc00]"><connected connection="[0x4dbf5]"/></connection>
```

Xenon default orders in save A: Escort 61, Patrol 17, ProtectPosition 4, MiningRoutine 3, TradeRoutine 3, Wait 1;
queued: DockAt, DockAndWait, TradePerform, TradeRoutine, MiningRoutine, Attack, Undock. Kha'ak: Patrol, Escort,
ProtectStation, with queued Attack. Ship components in sectors include **wrecks** (`state="wreck"`, no orders,
no source); today's `EmpireExtractor` hostile counts include them.

### 5. Shipyard and wharf build queues

Inside the station component: `station/buildtasks`, with `queue/build` (waiting) and `inprogress/build`
(building); `removed/build deleting="1"` also exists on other factions' stations and is ignored. A build has
**no macro**: its `component` is the id of a ship component waiting in a job (every Xenon build in both saves
matched one), whose `buildtasks build` points back at the build id. Missing wares are listed under
`resources/insufficient/ware` (its `amount` holds a game time, not a quantity).

```xml
<buildtasks>
  <queue>
    <build id="[0x292b]" type="buildship" preexisting="1" builder="[0x50a7c]" component="[0xe65]" faction="xenon" time="1300244.34" flags="nothing">
      <resources><insufficient><ware ware="energycells" amount="1300244"/></insufficient></resources>
    </build>
```

- Only `type="buildship"` is a ship build (others: `restock`, `recycleship`, `expand`). Station construction
  is `type="expand"` under a separate `buildstorage` component's `buildtasks/inprogress`; it is not a ship build.
- A `<buildtasks build="…"/>` with no children on a station is its own construction link, not a queue.
- The macro is resolved after the pass: build `component` → job waiting ship `id` → its `macro`. Jobs come
  first in the file, so the extractor can map waiting ship ids to macros before it reaches the stations.
- The running build itself sits in the build module: `buildmodule/…/component[class="buildprocessor"]/build
  state="building" order="<build id>" start end`. Not needed: `inprogress` already says it.
- No Xenon build was in progress in either save; every queued one was waiting, and all but two in
  save A listed missing wares (all 27 in save B). So `state` is in the save, and "waiting for wares" can be told apart too (not
  in the model; the page can say "waiting").

### Counts (sanity numbers for later tasks)

| | Save A | Save B |
|---|---|---|
| Xenon ship components in sectors (S/M/L/XL) | 161 (107/32/1/21), of which 34 wrecks | 11 (6/2/1/2), no wrecks |
| Xenon ships with a `source` job | 81 | 5 |
| Xenon jobs / with waiting ships / waiting ship components | 37 / 29 / 395 | 37 / 29 / 414 |
| Xenon stations (all in sectors) | 68: 13 shipyard-base macro, 11 factory, 14 defence, 29 asteroid turrets, 1 asteroid base | 86: 15, 13, 13, 41, 3, plus 1 small station |
| Xenon stations with ship build modules (shipyards / wharfs) | 7 (3 / 4); the other 6 shipyard-base ones are under construction | 6 (3 / 3) |
| Xenon stations with storage cargo | 11 | 12 |
| Xenon queued builds (`queue` / `inprogress`) | 26 / 0, at 5 yards (8, 8, 8, 1, 1) | 27 / 0 |
| Kha'ak ship components in sectors (S/M) | 201 (113/88), of which 69 wrecks | 201 (92/109), of which 51 wrecks |
| Kha'ak jobs / waiting ships | 3 / 0 | 3 / 0 |
| Kha'ak stations (hive / nest / weapon platform) | 61 (7 / 6 / 48) | 40 (4 / 5 / 31) |
