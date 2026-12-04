# Hostile Forces Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Hostile Forces" page under My Save. It shows the Xenon and Kha'ak ships, stations, station stock, shipyard build queues and waiting jobs of the active save. The map's hostile layer reads the same data.

**Architecture:**
- A new `HostilesExtractor` runs in the single streaming pass next to the 13 existing extractors and produces `SaveHostiles`, stored with the save (schema 9 → 10).
- The order parsing and the fleet-link parsing move out of `EmpireExtractor` into shared helpers.
- `EmpireExtractor` stops counting hostile ships; the map layer derives its counts from `SaveHostiles.ships`.
- The page is a store plus pure row builders (`src/app/hostiles/`) inside the shared `app-save-page` shell.

**Tech Stack:** Angular (signals, signal forms, standalone components), TypeScript, Vitest (`ng test`), Tailwind, `@lucide/angular`, `$localize` with JSON message files.

**Spec:** `docs/superpowers/specs/2026-12-04-hostile-forces-design.md`

> **Revision 2 (after Task 6).** The user made the feature generic, as "Faction Forces" at `/forces`, with a configurable faction selection. See the spec's "Revision 2" section. Tasks 6b and 6c rename and generalize what Tasks 3–6 built. Where Revision 2 differs from the Global Constraints below, Revision 2 wins: the names, the route, the page copy, and the `FACTIONS` constant, which becomes `FORCE_FACTIONS`.

## Global Constraints

- **Data first.** No text on the page may say why the hostiles behave as they do; only facts and plain counts.
- **Factions.** `HostilesExtractor.FACTIONS = ['xenon', 'khaak']`. Xenon is the default faction on the page.
- **Counted ships.**
  - Only ships inside a sector count as ships. Drones (classes other than `ship_s|m|l|xl`) never count.
  - Ships held under `universe/jobs` count only toward jobs.
- **Schema.** `SAVEGAME_SCHEMA_VERSION` = `10`.
- **Route and naming.**
  - Route `/hostiles`, nav label "Hostile Forces", in the My Save nav group, after Event Log.
  - Extractor key `hostiles`, exposed as `ActiveSave.hostiles`.
- **Discovered only.**
  - Shares the persisted setting `map-discovered-only` with the map.
  - When it is on, ships and stations in undiscovered sectors are left out, and so are undiscovered stations.
  - A ship's own `knownto` is not used.
  - Jobs always show.
- **Copy, verbatim from the spec.** All copy goes through `$localize` / `i18n`.

  | Where | Text |
  |---|---|
  | page `reloadText` | "Reload this save to see the Xenon and Kha'ak forces" |
  | page, no hostiles at all | "No Xenon or Kha'ak ships or stations in this save." |
  | map hostiles panel, `hostiles` data missing and the save must be reloaded | "Reload this save to see Xenon and Kha'ak ships" (link to `/saves`) |
  | map hostiles panel footer | "Stations and ships as of save time." |
  | page intro | "Where the Xenon and Kha'ak ships are, what they are doing, and what their shipyards hold, as of save time." |

- **Fleet grouping** (from the builder check):
  - A station commander heads its group (station name and sector).
  - A commander id not found among the faction's ships or stations heads a group "Unknown commander".
  - Ships without a commander go under "No fleet".
  - The Fleets count is the number of commanders (ships or stations) with at least one subordinate in the list.
- **Losses are out of scope.**

## Review Focus

1. **A save read before this change, file not kept.**
   - The page shows the reload link.
   - The map panel still lists stations and shows the reload link instead of ship counts.
   - Nothing throws on `hostiles()` being undefined.
2. **A save with no Xenon at all** (e.g. a custom start that wiped them). The page shows the "No Xenon or Kha'ak…" text, not empty tables with zero tiles.
3. **A subordinate whose commander is outside a sector**, e.g. a commander still waiting under `jobs`. It goes under "Unknown commander", is never dropped, and never loops.
4. **A station with an empty cargo, or none.**
   - Stock shows the wares it buys with 0.
   - A station that neither holds nor buys anything shows "—", not a blank cell.
5. **"Discovered only" on, every Xenon sector undiscovered.**
   - The ship and station tables are empty, with a note that the filter hides them.
   - The tiles count only what is shown.
   - Jobs still show.

Each line's test is in the task that owns that code (Tasks 4, 5, 6).

---

## File Structure

**Savegame layer**

| File | Change | Responsibility |
|---|---|---|
| `src/app/savegame/extractors/ship-order-reader.ts` | create | `OrderReader.add`: a ship's default order and first queued order |
| `src/app/savegame/extractors/fleet-links.ts` | modify | generic over `FleetMember`, so hostile ships can use it |
| `src/app/savegame/hostiles/save-hostiles-model.ts` | create | `SaveHostiles` and its row types |
| `src/app/savegame/extractors/hostiles-extractor.ts` | create | the streaming extractor |
| `src/app/savegame/extractors/hostiles-nodes.ts` | create | its element-stack node types |
| `src/app/savegame/read-savegame.ts` | modify | registration |
| `src/app/savegame/active-save.ts` | modify | registration |
| `src/app/savegame/savegame-model.ts` | modify | registration and schema 10 |
| `src/app/savegame/extractors/empire-extractor.ts` | modify | drop hostile counting |
| `src/app/savegame/empire/save-empire-model.ts` | modify | drop hostile counting |

**Map layer**

| File | Change | Responsibility |
|---|---|---|
| `src/app/map/save/hostile-presence.ts` | modify | counts from `SaveHostileShip[]` |
| `src/app/map/save/map-hostiles.ts` | modify | reads `ActiveSave.hostiles`, exposes its status |
| `src/app/map/panels/map-hostiles-panel.component.{ts,html}` | modify | reload text, "Details" link, footer |

**The page** (`src/app/hostiles/`)

| File | Change | Responsibility |
|---|---|---|
| `hostile-forces-model.ts` | create | page row and summary types |
| `hostile-ships.ts` | create | ship rows and the three groupings |
| `hostile-stations.ts` | create | station rows with stock and build queue |
| `hostile-summary.ts` | create | summary tiles and the Discovered-only filter |
| `hostile-forces-store.ts` | create | signals: faction, group-by, filter, rows |
| `components/hostile-forces-page.component.{ts,html}` | create | the page |
| `components/hostile-ships.component.{ts,html}` | create | Ships tab |
| `components/hostile-stations.component.{ts,html}` | create | Stations tab |
| `components/hostile-jobs.component.{ts,html}` | create | Jobs tab |

**Wiring and other**

| File | Change | Responsibility |
|---|---|---|
| `src/app/app.routes.ts` | modify | the `/hostiles` route |
| `src/app/header.component.ts` | modify | the nav link |
| `src/app/faction/components/faction-detail.component.{ts,html}` | modify | "Their forces in your save" link |
| `src/locale/messages*.json` | modify | extracted and translated copy |
| `scripts/check-savegame.mts` | modify | prints hostile totals |

---

### Task 1: Probe a real save and record its layout

No product code. The output is a "Save layout (probe)" section added to the spec. Tasks 3–4 build their fixtures from it.

**Files:**
- Create (throwaway, not committed): `<scratchpad>/probe-hostiles.mts`
- Modify: `docs/superpowers/specs/2026-12-04-hostile-forces-design.md` (append a section)

- [ ] **Step 1: Get the save.** Ask the user for the path to a late-game, Xenon-heavy `.xml.gz`. Do not continue without it.
- [ ] **Step 2: Write the probe.**
  - It streams the save with `TextStream.open` and `XmlStreamScanner`, the way `read-savegame.ts` does.
  - It is run with `npx -y tsx <scratchpad>/probe-hostiles.mts <save>` from the repo root.
  - It prints, for owner `xenon`:
    - (a) the distinct element paths and their attributes under `universe/jobs`, down to the first `component class="ship_*"`, with counts;
    - (b) the distinct element paths and attribute names inside one `class="station"` component whose modules include `buildmodule_xen_ships_*`, excluding its `connections/connection/component` children other than `class="buildmodule"` and `class="storage"`;
    - (c) for 3 Xenon ships in sectors, the full attribute set of the component, its `orders/order` elements, and its `connections/connection` elements with `connected` children;
    - (d) whether any `component class="ship_*"` carries a job attribute (`job`, `jobid` or similar).
- [ ] **Step 3: Run it** and save the output to `<scratchpad>/probe-output.txt`.
- [ ] **Step 4: Answer the five questions** in the spec's "Save probe" list in a new `## Save layout (probe)` section. For each, give the XML path and the attributes, with a short XML excerpt. For any model field the save does not provide (`job`, `SaveHostileBuild.state`, `SaveHostileJob.ship`), write "not in save — dropped" and remove it from the spec's model.
- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/specs/2026-12-04-hostile-forces-design.md
git commit -m "Record the save layout of hostile jobs, cargo and build queues"
```

---

### Task 2: Share the order and fleet-link parsing

**Files:**
- Create: `src/app/savegame/extractors/ship-order-reader.ts`
- Modify: `src/app/savegame/extractors/fleet-links.ts`
- Modify: `src/app/savegame/extractors/empire-extractor.ts:229-240` (`addOrder` moves out)
- Test: `src/app/savegame/extractors/ship-order-reader.spec.ts`, plus the existing `empire-extractor.spec.ts`

**Interfaces:**
- Produces:
  - `interface OrderedShip { defaultOrder?: string; order?: string }`
  - `OrderReader.add(ship: OrderedShip, a: XmlAttributes): void`
    - `default="1"` sets `defaultOrder` once.
    - Any other order sets `order` once.
    - An element without an `order` attribute is ignored.
  - `interface FleetMember { commander?: string; assignment?: string }`
  - `FleetLinks<T extends FleetMember = SaveFleetShip>`, with the same methods; `setCommander` and `setGroup` take `T`.

- [ ] **Step 1: Write the failing test** `OrderReader keeps the default order and the first queued order`:
  - Feed `{order:'Patrol',default:'1'}`, `{order:'Attack'}`, `{order:'MoveWait'}` and `{}`.
  - Expect `{ defaultOrder: 'Patrol', order: 'Attack' }`.
- [ ] **Step 2: Run** `npx ng test --include src/app/savegame/extractors/ship-order-reader.spec.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement**
  - `OrderReader.add` in `ship-order-reader.ts`.
  - Make `FleetLinks` generic.
  - `EmpireExtractor` calls `OrderReader.add` and uses `FleetLinks<SaveFleetShip>`.
- [ ] **Step 4: Run** `npx ng test --include src/app/savegame/extractors/`. Expected: all pass, the empire specs unchanged.
- [ ] **Step 5: Commit** with the message "Share the order and fleet-link parsing of save ships".

---

### Task 3: `HostilesExtractor` and `SaveHostiles`

**Files:**
- Create: `src/app/savegame/hostiles/save-hostiles-model.ts`
- Create: `src/app/savegame/extractors/hostiles-nodes.ts`
- Create: `src/app/savegame/extractors/hostiles-extractor.ts`
- Modify: `src/app/savegame/read-savegame.ts:60-72` (add `new HostilesExtractor()`)
- Modify: `src/app/savegame/active-save.ts` (add `readonly hostiles = this.data<SaveHostiles>(HostilesExtractor.KEY)`)
- Modify: `src/app/savegame/savegame-model.ts:1` (`SAVEGAME_SCHEMA_VERSION = 10`)
- Test: `src/app/savegame/extractors/hostiles-extractor.spec.ts`

**Interfaces:**
- Consumes: `OrderReader`, `FleetLinks<SaveHostileShip>` (Task 2), `ElementStack`, `MacroId.of`, `XmlExtractor`.
- Produces: the model below, exactly as in the spec, minus any field Task 1 marked "dropped".
  - Ship macros and station macros go through `MacroId.of` (lowercased, without `_macro`).
  - `size` is `0..3` for `ship_s|m|l|xl`.

```ts
export interface SaveHostileShip { id: string; code: string; faction: string; macro: string; size: number; sector: string; defaultOrder?: string; order?: string; commander?: string; assignment?: string; job?: string }
export interface SaveHostileBuild { macro: string; state?: 'building' | 'waiting'; missing: string[] }
export interface SaveHostileStation { id: string; code: string; faction: string; macro: string; sector: string; known: boolean; wreck: boolean; stock: Record<string, number>; builds: SaveHostileBuild[] }
export interface SaveHostileJob { id: string; faction: string; waiting: number; ship?: string }
export interface SaveHostiles { ships: SaveHostileShip[]; stations: SaveHostileStation[]; jobs: SaveHostileJob[] }
```

**Extractor rules:**
- `static readonly KEY = 'hostiles'`, `static readonly FACTIONS = ['xenon', 'khaak']`.
- `done()` turns true when `universe` closes at `path.length === 2`, as in `EmpireExtractor`.
- `known` is `knownto="player"`. `wreck` is `state="wreck"`.
- Ships with `state="wreck"` are left out of `ships` entirely.
- Layout comes from the spec's "Save layout (probe)" section: job faction = waiting ships' `owner`, else the id prefix; ship `job` = child `<source class="job" job>`; builds = `station/buildtasks/inprogress/build` (`building`) then `queue/build` (`waiting`), `type="buildship"` only, `macro` resolved from the job waiting ship whose id is the build's `component` (jobs precede stations in the file), `missing` = `resources/insufficient/ware@ware`.
- Stock sums the `cargo/ware` amounts over all storage components of the station (same shape as `EmpireExtractor.addWare`).
- Build queue and jobs use the paths recorded in Task 1.
- Jobs aggregate by job id and faction. `waiting` is the number of hostile ship components under that job.

- [ ] **Step 1: Write the failing tests.** Build the XML with the same helper shape as `EmpireRunner` in `empire-extractor.spec.ts` (copy `component`/`sector`/`save` into a local `HostilesRunner`). Use the probe's layout for jobs, cargo and builds. Tests:
  1. `reads a Xenon fleet with orders, commander and group assignment`
     - Setup:
       - Xenon K `ship_xen_xl_destroyer_01_a_macro` (id `[0x1]`) with a subordinates group `index="1" assignmment="attack"` and default order `Patrol`.
       - Xenon PE `ship_xen_s_fighter_01_a_macro` (id `[0x4]`) as its subordinate in group 1, with default order `Escort` and a queued order `Attack`.
     - Expected `ships`:
       - `{ id:'[0x1]', faction:'xenon', macro:'ship_xen_xl_destroyer_01_a', size:3, sector:'cluster_01_sector001', defaultOrder:'Patrol', … }`
       - `{ id:'[0x4]', size:0, commander:'[0x1]', assignment:'attack', defaultOrder:'Escort', order:'Attack', … }`
  2. `links a ship commanded by a Xenon station`. Expected: `commander` equals the station id.
  3. `leaves out drones, wrecks, other factions, player ships and ships waiting in jobs`. Add a Xenon `ship_s` with `state="wreck"` to the sector. Uses an `xs` drone, an `argon` ship and a `player` ship in the sector, and a Xenon ship under `jobs`. Expected: `ships` holds only the one Xenon `ship_m`.
  4. `counts the Kha'ak too`. Expected: one `khaak` ship with `size: 1`.
  5. `reads a Xenon shipyard's stock over all its storage modules and its build queue`. Expected:
     - `stock: { ore: 1500, silicon: 200 }` (ore in two storages: 1000 + 500);
     - `builds`: one `inprogress` build then two `queue` builds, each `component` naming a job waiting ship → `[{macro:'ship_xen_xl_destroyer_01_a', state:'building', missing:[]}, {macro:…, state:'waiting', missing:['energycells']}, …]`; a `type="restock"` build is ignored.
  6. `marks wrecked and undiscovered stations`. Expected:
     - `{ wreck: true }` for `state="wreck"`;
     - `{ known: false }` without `knownto`.
  7. `counts the ships waiting in each hostile job`.
     - Setup: two Xenon ship components under job A, one under job B, and one Argon ship under job C.
     - Expected: `jobs` equals `[{ id:A, faction:'xenon', waiting:2, … }, { id:B, faction:'xenon', waiting:1, … }]`.
  8. `keeps the stock of a station without cargo empty`. Expected: `stock: {}`, `builds: []`.
- [ ] **Step 2: Run** `npx ng test --include src/app/savegame/extractors/hostiles-extractor.spec.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the model, the nodes and the extractor.
  - Register the extractor in `read-savegame.ts` and `ActiveSave`.
  - Bump the schema to 10.
  - Node kinds: `sector | ship | station | storage | buildmodule | other`, in the same depth-tracking style as `empire-nodes.ts`.
- [ ] **Step 4: Run** `npx ng test --include src/app/savegame/`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Read the Xenon and Kha'ak ships, stations, build queues and jobs from the save".

---

### Task 4: The map layer reads `SaveHostiles`; `EmpireExtractor` stops counting

**Files:**
- Modify: `src/app/savegame/extractors/empire-extractor.ts`
  - Remove `HOSTILES`, `hostileShips` and lines 210-213.
  - Update the class doc comment.
- Modify: `src/app/savegame/empire/save-empire-model.ts`. Remove `hostileShips` and `SectorShipCounts`; move `SectorShipCounts` to `hostile-presence.ts` if still used.
- Modify: `src/app/savegame/extractors/empire-extractor.spec.ts:180-183` (drop the `hostileShips` expectation)
- Modify: `src/app/map/save/hostile-presence.ts` and its spec
- Modify: `src/app/map/save/map-hostiles.ts`
- Modify: `src/app/map/panels/map-hostiles-panel.component.{ts,html}`
- Test: `src/app/map/save/hostile-presence.spec.ts`, plus a new `src/app/map/panels/map-hostiles-panel.component.spec.ts`

**Interfaces:**
- Consumes: `SaveHostileShip` and `ActiveSave.hostiles` (Task 3).
- Produces:
  - `HostilePresence.build(stations: readonly SaveStation[], ships: readonly SaveHostileShip[], name, include)`. The output is unchanged; ship counts are derived per `faction|sector` from `size`.
  - `MapHostiles.shipStatus: Signal<ActiveSaveStatus>`, which is `activeSave.statusOf(activeSave.hostiles)`.

- [ ] **Step 1: Update the `HostilePresence` spec** to pass ships as `SaveHostileShip[]`. Expected output is the same as today:
  - 4 ships in `s1`, of sizes `[0,0,0,1]` → `[3,1,0,0]`;
  - `s4`: `[0,0,1,1]`.
- [ ] **Step 2: Write the failing panel spec.** Use `map-save-testing.ts` helpers, as `map-save-legend.spec.ts` does.
  - `shows the reload link instead of ship counts when the save has no hostile data`
    - Setup: map data with one Xenon station; `hostiles` undefined; save status `reload-needed`.
    - Expected: the panel text contains "Reload this save to see Xenon and Kha'ak ships", a link to `/saves`, and the station summary.
  - `links to the Hostile Forces page`. Expected: an anchor with `href` ending `/hostiles` and the text "Details".
- [ ] **Step 3: Run** `npx ng test --include src/app/map/`. Expected: FAIL.
- [ ] **Step 4: Implement**
  - `HostilePresence.build` counts from the ship list.
  - `MapHostiles.sectors` passes `activeSave.hostiles()?.ships ?? []`.
  - Remove the hostile counting from the empire extractor and model.
  - Panel changes:
    - when `shipStatus() === 'reload-needed'`, show the reload link below the table;
    - add a "Details" link to `/hostiles` next to the toggles;
    - the footer reads "Stations and ships as of save time."
- [ ] **Step 5: Run** `npx ng test --include src/app/map/ --include src/app/savegame/`. Expected: PASS.
- [ ] **Step 6: Commit** with the message "Draw the map's hostile layer from the hostiles data, with a reload hint".

---

### Task 5: Page rows: ships, stations, jobs, summary

All of this is pure TypeScript with no Angular; it is tested directly.

**Files:**
- Create: `src/app/hostiles/hostile-forces-model.ts`
- Create: `src/app/hostiles/hostile-ships.ts`
- Create: `src/app/hostiles/hostile-stations.ts`
- Create: `src/app/hostiles/hostile-summary.ts`
- Test: `src/app/hostiles/hostile-ships.spec.ts`, `src/app/hostiles/hostile-stations.spec.ts`, `src/app/hostiles/hostile-summary.spec.ts`

**Interfaces:**
- Consumes: `SaveHostiles` (Task 3), `SaveStation` / `SaveSector` from `save-map-model.ts`, `StationTypeId`.
- Produces:

```ts
export type HostileFaction = 'xenon' | 'khaak'; // re-export from map/save/hostile-presence
export type HostileGroupBy = 'sector' | 'order' | 'fleet';
export interface HostileShipRow { id: string; name: string; macro: string; size: number; sector: string; sectorName: string; order: string; defaultOrder: string; commanderId?: string; assignment?: string; job?: string; depth: number }
export interface HostileShipGroup { key: string; label: string; sector?: string; rows: HostileShipRow[] }
export interface HostileStationRow { id: string; code: string; name: string; type: StationTypeId; sector: string; sectorName: string; stock: { ware: string; name: string; amount: number }[]; builds: { name: string; count: number; waiting: number; missing: string[] }[] }
export interface HostileJobRow { id: string; name: string; ship?: string; waiting: number }
export interface HostileSummary { ships: number; bySize: [number, number, number, number]; fleets: number; topOrders: { name: string; count: number }[]; stations: { type: StationTypeId; count: number }[]; jobsWaiting: number; builds: number; buildsWaiting: number; hidden: number }
export interface HostileLookups { shipName(macro: string): string; sectorName(id: string): string; orderName(id: string): string; assignmentName(id: string): string; stationName(station: SaveStation): string; stationType(station: SaveStation): StationTypeId; wareName(id: string): string; jobName(id: string): string }
```

**Signatures:**
- `HostileShips.rows(ships: readonly SaveHostileShip[], lookups): HostileShipRow[]`
  - `order` is the queued order's name, else the default order's name, else `''`.
- `HostileShips.group(rows, by: HostileGroupBy, stations: readonly HostileStationRow[]): HostileShipGroup[]`
- `HostileStations.rows(own: readonly SaveHostileStation[], map: readonly SaveStation[], lookups): HostileStationRow[]`
  - Joins `own` to `map` by `code`.
  - Wrecks are left out.
  - Rows with type `shipyard` come first, then `wharf`; each group is sorted by sector name, then name.
- `HostileStations.jobs(jobs: readonly SaveHostileJob[], lookups): HostileJobRow[]`
  - Sorted by `waiting`, most first.
- `HostileSummary.filter(hostiles: SaveHostiles, faction: HostileFaction, sectors: readonly SaveSector[], discoveredOnly: boolean): { hostiles: SaveHostiles; hidden: number }`
  - Keeps only `faction`.
  - When `discoveredOnly` is on, it drops ships in unknown sectors, and stations that are unknown or in unknown sectors.
  - `hidden` counts the ships plus stations dropped.
  - Jobs are never dropped.
- `HostileSummary.build(filtered: SaveHostiles, ships: HostileShipRow[], stations: HostileStationRow[], hidden: number, lookups): HostileSummary`
  - `topOrders` is the 4 most common `defaultOrder` names.

**Algorithms the signatures don't settle:**
- **`group(…, 'fleet')`.** Roots are ships with no commander, or whose commander isn't in `rows`.
  - Each root with subordinates becomes a group headed by that ship (its row first, `depth 0`), with its subordinates after it, depth first, at `depth + 1`. A visited set guards against cycles.
  - Ships whose commander is a station in `stations` form one group per station, `label` = station name, `sector` = station sector.
  - Ships whose commander is neither a ship nor a station form one group, label "Unknown commander".
  - Lone roots (no commander, no subordinates) form one group, label "No fleet", placed last.
  - The groups are ordered: ship-headed groups by the commander's name, then station groups, then "Unknown commander", then "No fleet".
- **`group(…, 'sector')`** sorts by sector name, then by size (largest first), then by name.
- **`group(…, 'order')`** keys by the `order` text and sorts by group size, largest first.
- **Stock.**
  - It holds every ware in `stock`, plus every ware the map station buys (an `offers` entry with `sell: false`) that is missing, with amount 0.
  - It is sorted by name.
  - An empty list is rendered by the component as "—".
- **Builds** are grouped by `macro` into `{ name, count, waiting, missing }`; `missing` is the union of ware names the group's builds lack, sorted.

- [ ] **Step 1: Write the failing tests.** Use plain fixture objects. Lookups return `name:<id>`; `stationType` returns `'shipyard'` for a code starting `SY`, else `'defence'`.
  - **`hostile-ships.spec.ts`**
    - `names the order: the queued one, else the default one`
    - `groups a fleet: the commander first, then its subordinates by depth`. A K with 2 PEs, one PE commanding an S: depths `0,1,1,2`.
    - `puts station-commanded ships under the station`
    - `puts ships whose commander is missing under "Unknown commander", never dropping them`. Review Focus 3: the commander id `[0x99]` is not in the list.
    - `puts lone ships under "No fleet", last`
    - `groups by sector by sector name, largest ships first`
    - `groups by order, the largest group first`
  - **`hostile-stations.spec.ts`**
    - `joins stock to the map station and lists the bought wares it lacks with 0`. Review Focus 4: stock `{ ore: 10 }`, map offers buy `ore` and `silicon` → `[{ore,10},{silicon,0}]`.
    - `gives an empty stock for a station that holds and buys nothing`
    - `lists shipyards first and leaves wrecks out`
    - `counts queued builds by ship with how many wait and which wares they lack`
    - `sorts jobs by waiting ships, most first`
  - **`hostile-summary.spec.ts`**
    - `keeps only the chosen faction`
    - `leaves out ships and stations in undiscovered sectors and undiscovered stations, counting them as hidden`. Review Focus 5: all sectors unknown → no ships, no stations, `hidden` = their sum, jobs kept.
    - `counts fleets as commanders with at least one listed subordinate, stations included`
    - `gives the four most common default orders`
    - `is all zero for a save without hostiles`. Review Focus 2.
- [ ] **Step 2: Run** `npx ng test --include src/app/hostiles/`. Expected: FAIL.
- [ ] **Step 3: Implement** the four files to the signatures above.
- [ ] **Step 4: Run** `npx ng test --include src/app/hostiles/`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Build the rows and summary of the Hostile Forces page".

---

### Task 6: Store, page, route, nav and links

**Files:**
- Create: `src/app/hostiles/hostile-forces-store.ts`
- Create: `src/app/hostiles/components/hostile-forces-page.component.{ts,html}`
- Create: `src/app/hostiles/components/hostile-ships.component.{ts,html}`
- Create: `src/app/hostiles/components/hostile-stations.component.{ts,html}`
- Create: `src/app/hostiles/components/hostile-jobs.component.{ts,html}`
- Modify: `src/app/app.routes.ts`. Add after `empire`, with:
  - `path: 'hostiles'`;
  - `loadComponent` via `GameText.withTexts([...TEXTS.base, ...TEXTS.universe, 'modules', 'ship-list', 'game-texts', 'ship-orders', 'fleet-assignments'], …)`;
  - title `${BASE_TITLE} - ${$localize`Hostile Forces`}`.
- Modify: `src/app/header.component.ts`. Add `{ path: '/hostiles', label: $localize`Hostile Forces`, icon: LucideSkull }` after Event Log.
- Modify: `src/app/faction/components/faction-detail.component.{ts,html}`. For entity ids `xenon` and `khaak`, while `ActiveSave.save()` is set, show the link `/hostiles?faction=<id>` with the text "Their forces in your save".
- Test: `src/app/hostiles/hostile-forces-store.spec.ts`, `src/app/hostiles/components/hostile-forces-page.component.spec.ts`

**Interfaces:**
- Consumes:
  - `HostileShips`, `HostileStations`, `HostileSummary` (Task 5)
  - `ActiveSave.hostiles` / `map` / `statusOf`
  - `SaveStationNames.namer()`, `ShipListService`, `ShipOrders`, `FleetAssignments`, `WareService`, `StationTypes`, `SectorService`, as `EmpireStore` uses them
- Produces: `HostileForcesStore` (provided by the page)

| Member | Type | Notes |
|---|---|---|
| `status` | `Signal<ActiveSaveStatus>` | ready when both `map` and `hostiles` exist |
| `faction` | `WritableSignal<HostileFaction>` | persisted `hostiles-faction`, default `'xenon'`; a `?faction=` query param overrides it at start |
| `groupBy` | `WritableSignal<HostileGroupBy>` | persisted `hostiles-group-by`, default `'sector'` |
| `discoveredOnly` | `WritableSignal<boolean>` | `LocalStorage.persistedSignal('map-discovered-only', false, …)`, same parse as `MapSaveLayer` |
| `tab` | `WritableSignal<'ships' \| 'stations' \| 'jobs'>` | |
| `ships`, `groups`, `stations`, `jobs`, `summary` | computed | |
| `empty` | `Signal<boolean>` | the save has no ships, stations or jobs of either faction |

**Page layout:**
1. `app-save-page` with heading "Hostile Forces" and the reload text from Global Constraints.
2. Intro, then the save name and game time line with a map link (as `empire-page.component.html:14-17`).
3. The faction toggle (two radio buttons, Xenon | Kha'ak), then the Discovered-only checkbox.
4. `app-stat-tile`s:
   - Ships, with the size split as the detail;
   - Fleets;
   - Orders: `topOrders` as "Patrol 42 · Mining 31";
   - Stations: by type, as "Shipyard 2 · Wharf 3 · Defence 11";
   - Jobs waiting;
   - Builds queued: detail "N waiting".
5. When `summary.hidden > 0`, a muted note: "{{hidden}} hidden by Discovered only".
6. `app-tabs` with Ships, Stations and Jobs:
   - **Ships:** a group-by select, then one table per group: name, size, sector (`app-sector-map-link`), order, assignment, job if present. The `depth` gives the indent. Within a group, the columns sort like the Empire ships table: reuse `app-data-grid` and its column definitions pattern (`empire-columns.ts`). For the fleet grouping, keep the fleet order and turn sorting off.
   - **Stations:** name, sector (`app-sector-map-link`), stock as "Ore 1,500 · Silicon 0" or "—", builds as "Xenon K ×2 (1 waiting · lacks Energy Cells)" — the lacks part only when `missing` is non-empty.
   - **Jobs:** job, ship, waiting.
7. When `store.empty()`, the empty text replaces items 3–6.

- [ ] **Step 1: Write the failing store spec**
  - `starts on Xenon, or on the faction in the query param`
  - `remembers the faction and the grouping`. Write them, create a new store, and read them back.
  - `shares Discovered only with the map`. Set the `map-discovered-only` local-storage key to `true` and expect `discoveredOnly()` to be true.
  - `is reload-needed for a save without hostiles data whose file was not kept`. Review Focus 1.
- [ ] **Step 2: Write the failing page spec**
  - `shows the empty text for a save without Xenon or Kha'ak`. Review Focus 2: expect "No Xenon or Kha'ak ships or stations in this save." and no `app-stat-tile`.
  - `shows the hidden note and the jobs when Discovered only hides everything`. Review Focus 5.
- [ ] **Step 3: Run** `npx ng test --include src/app/hostiles/`. Expected: FAIL.
- [ ] **Step 4: Implement** the store, the four components, the route, the nav link and the faction-detail link.
- [ ] **Step 5: Run** `npx ng test` and `npx ng lint`. Expected: all pass, no lint errors.
- [ ] **Step 6: Run the app** (`npx ng serve`), load the probe save on `/saves`, and open `/hostiles`. Check by eye:
  - the tiles, the three tabs and the faction toggle;
  - the map panel's "Details" link;
  - the Xenon faction page link.
- [ ] **Step 7: Commit** with the message "Add the Hostile Forces page: Xenon and Kha'ak ships, stations and jobs in the save".

---

### Task 6b: Generic forces data: `ForcesExtractor` and a configurable faction selection

Spec: "Revision 2". This task is mostly a rename, plus the selection setting and the generic job faction.

**Files:**
- Create: `src/app/savegame/forces/force-factions.ts`, which holds `FactionSelection` and `FORCE_FACTIONS`.
- Move with `git mv`:
  - `savegame/hostiles/save-hostiles-model.ts` → `savegame/forces/save-forces-model.ts`;
  - `extractors/hostiles-extractor.ts` → `extractors/forces-extractor.ts`, and its `-nodes` and `.spec` files with it.
- Modify: `read-savegame.ts`, `active-save.ts`, `savegame-model.ts` (key `forces`; the schema stays 10).
- Modify:
  - the map consumers `map/save/hostile-presence.ts`, `map/save/map-hostiles.ts` and their specs, plus `map/map-save-testing.ts`;
  - the Task 5/6 page code, only to follow the renamed data types and `ActiveSave.forces`. Task 6c renames the page itself.

**Interfaces:**
- Produces:
  - `ForcesExtractor`, with `KEY = 'forces'` and `constructor(selection: FactionSelection = FORCE_FACTIONS)`;
  - `SaveForces { ships: SaveForceShip[]; stations: SaveForceStation[]; jobs: SaveForceJob[] }`, plus `SaveForceBuild`, with the same fields as before;
  - `ActiveSave.forces`.
- The map keeps `HostilePresence.FACTIONS = ['xenon', 'khaak']` and filters `forces().ships` to it.

- [ ] **Step 1: Tests first** (in the moved extractor spec and in the map specs):
  - `reads only the selected factions`: the default selection keeps the Xenon and Kha'ak ships of the fixture and drops an Argon ship.
  - `reads every faction but the player with 'all'`: `new ForcesExtractor('all')` keeps the Argon ship and still drops player ships.
  - `takes a waiting-less job's faction from its id`: `argon_patrol_x` → `argon` under `'all'`; `masstraffic_xenon_y` → `xenon`; and an `argon_…` job is dropped under the default selection.
  - `keeps the map's factions inside the read selection`: every `HostilePresence.FACTIONS` id is in `FORCE_FACTIONS`, unless `FORCE_FACTIONS` is `'all'`.
  - Capture the RED run.
- [ ] **Step 2: Implement.** Do the renames, add the selection, and implement the generic job faction rule from the spec. All the existing tests must pass under the new names.
- [ ] **Step 3: Run** `npx ng test`, `npx ng lint`, both `tsc --noEmit` runs, and `prettier --check` on the changed files.
- [ ] **Step 4: Commit** "Read the forces of a configurable faction selection, not just Xenon and Kha'ak".

### Task 6c: "Faction Forces" page at `/forces` with a faction picker

Spec: "Revision 2".

**Files:**
- Move `src/app/hostiles/` → `src/app/forces/`, renaming files and symbols from `Hostile*` to `Force*` and `HostileForcesStore` to `FactionForcesStore`. The page component becomes `faction-forces-page.component.*`.
- Modify: `app.routes.ts` (path `forces`, title "Faction Forces"), `header.component.ts` ("Faction Forces", `LucideSwords`), and `faction/components/faction-detail.component.{ts,html}`.
- Modify: `map/panels/map-hostiles-panel.component.html`, so the "Details" link goes to `/forces`, plus its spec.

**Interfaces:**
- `FactionForcesStore.faction: WritableSignal<string>` (no longer `HostileFaction`).
- `FactionForcesStore.factions: Signal<{ id: string; name: string }[]>`: the factions present in the data, sorted by name.

- [ ] **Step 1: Tests first:**
  - store: `offers the factions present in the save, by name`;
  - store: `falls back to Xenon, else the first faction, when the remembered one is absent`;
  - store: `starts on the faction in the query param` (keep the existing test, renamed);
  - store: `remembers the faction and the grouping` under the keys `forces-faction` and `forces-group-by`;
  - page: the existing Review Focus specs, updated to the new copy;
  - faction detail: `links to the forces page for a faction in the read selection`, and hides the link for a faction outside it (with the default selection, `argon`).
  - Capture the RED run.
- [ ] **Step 2: Implement.**
  - Copy, verbatim from the spec's Revision 2: the reload text, the empty text and the intro.
  - i18n ids `@@forces.*`.
  - The picker is a `<select>` bound like the existing form controls.
- [ ] **Step 3: Run** `npx ng test`, `npx ng lint`, both `tsc` runs, `prettier --check` and `npx ng build`.
- [ ] **Step 4: Commit** "Rename the page to Faction Forces at /forces, with a faction picker".

### Task 7: Translations and the node check

**Files:**
- Modify: `src/locale/messages.json` and the 12 `messages.<lang>.json`
- Modify: `scripts/check-savegame.mts`

- [ ] **Step 1: Run** `npx ng extract-i18n --format json --output-path src/locale --out-file messages.json`, using the same output the repo's `messages.json` has. Expected: the diff only adds the new messages and removes the old panel note.
- [ ] **Step 2: Translate** the new messages into each `messages.<lang>.json`, in the voice of that file's existing strings. Remove the dropped "ship counts need a save loaded with this version" entries.
- [ ] **Step 3: Extend `check-savegame.mts`** to print one line per faction present in `data.forces`, in the form `forces: xenon N ships / M stations / J jobs waiting / B builds; khaak …`.
- [ ] **Step 4: Run** `npx -y tsx scripts/check-savegame.mts <probe save>`. Expected: a non-zero Xenon line.
- [ ] **Step 5: Run** `npx ng build`. Expected: success, with no missing-translation warnings for the new ids.
- [ ] **Step 6: Commit** with the message "Translate the Faction Forces texts and report forces in the save check".
