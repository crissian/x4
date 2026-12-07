# Faction Forces on the Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shade sectors by a faction's strength on the galaxy map (Color by "Forces") and on a small map on `/forces`,
where clicking a sector narrows the page to it.

**Architecture:** One pure function turns a faction's ships and stations into per-sector strength and counts. The
galaxy map store adds a `forces` color mode with a faction sub-select (the pattern its `resource` mode uses). The
Faction Forces store exposes the same per-sector values for an `app-heat-map` on the page and gains an optional
sector filter driven by `?sector=`.

**Tech Stack:** Angular standalone components, signals, signal forms (`[formField]`), `$localize` with JSON locale
files (src/locale/messages.json + 12 languages), Vitest via `npx ng test --watch=false --include <glob>`.

**Spec:** docs/superpowers/specs/2026-12-07-forces-map-design.md (builds on
docs/superpowers/specs/2026-12-04-hostile-forces-design.md)

## Global Constraints

- Strength weights by size index (0..3 = S, M, L, XL): **S = 1, M = 3, L = 10, XL = 30**, in one exported constant
  `FORCE_STRENGTH_WEIGHTS = [1, 3, 10, 30] as const`.
- Stations do not add to strength; they are counted for the hover only. Wrecks never count (the extractor already
  excludes wrecked ships; skip stations with `wreck: true`).
- Both maps respect their existing "Discovered only" setting (`map-discovered-only` storage key, shared).
- The galaxy map's Forces mode is offered only while a save is active. A save without forces data
  (`statusOf(forces) === 'reload-needed'`) shows the text "Reload this save to see the faction forces" (reuse the
  existing `@@forces.*` reload id/text) instead of shading.
- The galaxy map's faction defaults to `xenon`, else the first faction present; `?mode=forces&faction=<id>` on `/map`
  wins. Faction list = factions present in `ActiveSave.forces()`, named by FactionService, sorted by name.
- The `/forces` sector filter is `?sector=<id>` only (not persisted). Jobs are never narrowed by sector.
- Every new user-visible text uses `$localize` and goes into all 13 locale files with a real translation.
- prettier (.prettierrc, LF) on every touched file; never stage README.md (the user's own change); commit messages end
  with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Each task ends green on: full `npx ng test --watch=false`, `npx ng lint`, the app and spec tsc checks, `npx ng build`.

## Review Focus

1. Galaxy map in Forces mode with a faction that has no ships in any drawn sector: every sector neutral, no division by
   zero, legend still shown.
2. Switching the active save while `/map` is in Forces mode with a faction the new save lacks: falls back to xenon /
   first, no stale shading.
3. `/forces?sector=<id>` for a sector where the faction has nothing (or a hidden, undiscovered sector): tables empty
   with the chip shown so it can be cleared — not a blank page.
4. "Discovered only" on: strength max is computed from drawn sectors only, so a big fleet in a hidden sector does not
   wash out the visible shades.
5. `/forces` link to the map carries the page's current faction even when it came from the fallback.

---

### Task 1: Per-sector strength

**Files:**

- Create: `src/app/savegame/forces/force-strength.ts`
- Test: `src/app/savegame/forces/force-strength.spec.ts`

**Interfaces:**

- Consumes: `SaveForceShip`, `SaveForceStation` from `src/app/savegame/forces/save-forces-model.ts`.
- Produces:

    ```ts
    export const FORCE_STRENGTH_WEIGHTS: readonly [1, 3, 10, 30];
    export interface SectorStrength {
    	strength: number;
    	/** ship counts by size index 0..3 = S, M, L, XL */
    	ships: [number, number, number, number];
    	stations: number;
    }
    export class ForceStrength {
    	/** Per sector id; ships and stations must already be one faction's (and filtered for discovery). */
    	static bySector(
    		ships: readonly SaveForceShip[],
    		stations: readonly SaveForceStation[]
    	): Map<string, SectorStrength>;
    	/** The faction ids present among the ships, stations and jobs. */
    	static factions(forces: SaveForces): string[];
    }
    ```

- [ ] **Step 1: Write the failing tests** in `force-strength.spec.ts`:
    - `weighs ships by size`: ships S, M, L, XL in sector `a` → `strength` 44, `ships` `[1,1,1,1]`.
    - `counts stations but does not weigh them`: one station in `b`, no ships → entry `b` with strength 0, stations 1.
    - `skips wrecked stations`: a station with `wreck: true` → no entry.
    - `keeps sectors apart`: 2 S in `a`, 1 XL in `b` → `a` 2, `b` 30.
    - `lists the factions present`: forces with ship faction `xenon`, station `khaak`, job `xenon` → `['khaak','xenon']`
      (sorted ids, no duplicates).
- [ ] **Step 2: Run** `npx ng test --watch=false --include src/app/savegame/forces/force-strength.spec.ts` — FAIL
      (module not found).
- [ ] **Step 3: Implement** `force-strength.ts` per the interface. A size outside 0..3 is ignored.
- [ ] **Step 4: Run the test** — PASS.
- [ ] **Step 5: Commit** `git add src/app/savegame/forces/force-strength.ts src/app/savegame/forces/force-strength.spec.ts`
      with message "Work out each faction's strength per sector".

### Task 2: Galaxy map, Color by "Forces"

**Files:**

- Modify: `src/app/map/map-store.ts` (ColorMode, settings, fills, new computeds)
- Modify: `src/app/map/map.component.ts`, `map.component.html` (option + faction select, `mode`/`faction` inputs)
- Modify: `src/app/map/canvas/map-tooltip.html` (+ its component if it needs the store values)
- Modify: `src/app/map/canvas/map-legend.component.html` (+ `.ts`)
- Modify: `src/app/forces/components/faction-forces-page.component.html` (map link query params)
- Modify: `src/locale/messages*.json`
- Test: `src/app/map/map-store.spec.ts`, `src/app/map/map.component.spec.ts`, page spec under `src/app/forces/components/`

**Interfaces:**

- Consumes: `ForceStrength.bySector`, `ForceStrength.factions`, `FORCE_STRENGTH_WEIGHTS` (Task 1);
  `ActiveSave.forces`, `ActiveSave.statusOf`; MapStore's `drawnIds`, `save.discoveredOnly`.
- Produces on `MapStore`:
    - `type ColorMode = 'owner' | 'sunlight' | 'security' | 'resource' | 'forces'`
    - `settings` gains `faction: string` (initial `'xenon'`)
    - `readonly forceFactions: Signal<{ id: string; name: string }[]>`
    - `readonly forcesFaction: Signal<string>` — the setting if present, else `xenon` if present, else the first, else `''`
    - `readonly forcesStatus: Signal<ActiveSaveStatus>`
    - `readonly forceStrength: Signal<Map<string, SectorStrength>>` — for `forcesFaction`, over drawn sectors only
    - `forceStrengthOf(sector: Sector): SectorStrength | undefined`
- `MapComponent` inputs `mode` and `faction` from `?mode=` / `?faction=`; `mode === 'forces'` sets the setting, and a
  `faction` sets `settings.faction`.

- [ ] **Step 1: Write failing store tests** (`map-store.spec.ts`, using the existing save test helpers such as
      `map-save-testing.ts`):
    - `shades sectors by the faction's strength in forces mode`: xenon 1 XL in `a`, 2 S in `b` → fill of `a` has a higher
      opacity than `b`; a sector with nothing is neutral.
    - `falls back to xenon, then the first faction` when `settings.faction` is absent from the save.
    - `ignores hidden sectors for the scale` with discovered-only on: a 30-XL fleet in an unknown sector does not lower
      the opacity of a known sector's single S ship below the full shade (Review Focus 4).
    - `leaves every sector neutral when the faction has no ships` (Review Focus 1).
- [ ] **Step 2: Run** them — FAIL.
- [ ] **Step 3: Implement the store** parts. Fill: like `resource` (log scale against the max over drawn sectors),
      colour `#ef4444`, neutral when strength is 0.
- [ ] **Step 4: Write failing component tests** (`map.component.spec.ts`):
    - the Color by select lists "Forces" only while a save is active;
    - in Forces mode a faction select lists the save's factions by name;
    - `?mode=forces&faction=khaak` opens in Forces mode with Kha'ak chosen;
    - the tooltip shows Strength, ships by size (e.g. "S 2 · XL 1") and Stations in Forces mode;
    - the legend shows "<faction name> strength" with the weights "S 1 · M 3 · L 10 · XL 30", and the reload text when
      the forces status is `reload-needed`.
- [ ] **Step 5: Implement** the template, inputs, tooltip and legend. New texts (translate into all 13 locales):
      option "Forces"; select aria-label "Faction"; tooltip labels "Strength", "Ships", "Stations"; legend title
      "{faction} strength" and weights line "Weight: S 1 · M 3 · L 10 · XL 30". Reuse existing ids where the same text
      already exists.
- [ ] **Step 6: Link from `/forces`**: the page's "The galaxy map" link gets
      `[queryParams]="{ mode: 'forces', faction: store.faction() }"`. Page spec: the link's href contains
      `mode=forces` and the current faction, also when the faction is the fallback (Review Focus 5).
- [ ] **Step 7: Run** the touched specs, then the full checks — all green.
- [ ] **Step 8: Commit** with message "Color the galaxy map by a faction's strength".

### Task 3: Small strength map on `/forces`, click to narrow to a sector

**Files:**

- Modify: `src/app/forces/faction-forces-store.ts`, `src/app/forces/force-summary.ts` (filter by sector)
- Modify: `src/app/forces/components/faction-forces-page.component.{ts,html}`
- Modify: `src/locale/messages*.json`
- Test: `src/app/forces/force-summary.spec.ts`, `src/app/forces/faction-forces-store.spec.ts`,
  `src/app/forces/components/faction-forces-page.component.spec.ts`

**Interfaces:**

- Consumes: `ForceStrength.bySector` (Task 1); `HeatMapComponent` (`src/app/map/heat-map/heat-map.component.ts`:
  `values`, `format`, `centre`, `palette`, `lowLabel`, `highLabel`, `mapLabel`, `sectorClick`).
- Produces on `FactionForcesStore`:
    - `readonly sector: WritableSignal<string | undefined>` — set from `?sector=` by the page
    - `readonly sectorName: Signal<string | undefined>`
    - `readonly strength: Signal<Map<string, SectorStrength>>` — faction + discovered filter, NOT narrowed by sector
    - `ships`, `stations`, `groups`, `shipRows`, `summary` are narrowed by `sector` when set; `jobs` is not.
- `ForceSummary.filter(forces, faction, sectors, discoveredOnly, sector?: string)`: with `sector`, ships and stations
  outside it are dropped and not counted in `hidden`.

- [ ] **Step 1: Write failing tests**:
    - `force-summary.spec.ts` — `narrows ships and stations to a sector, not jobs, and does not count them as hidden`.
    - store spec — `strength stays galaxy-wide while the tables narrow to the sector`;
      `a sector with nothing of the faction gives empty tables` (Review Focus 3).
    - page spec — the heat map renders above the tabs with the strength values; a `sectorClick` navigates to
      `?sector=<id>` keeping `faction`; with `?sector=` set a chip "× <sector name>" shows and clicking it removes the
      param; the Jobs tab count is unchanged by the sector.
- [ ] **Step 2: Run** them — FAIL.
- [ ] **Step 3: Implement**. Page: an input `sector` (query param binding, as the router is configured for other
      pages; if the page reads the snapshot instead, follow the faction pattern but keep it reactive to navigation) feeding
      `store.sector`. `app-heat-map` with `palette="positive"`, `[centre]="store.sector()"`, `format` giving
      "<sector>: strength N (S a · M b · L c · XL d, stations n)", `lowLabel` "Weak", `highLabel` "Strong",
      `mapLabel` "Strength of <faction> by sector". Placement: between the tiles and the tabs, a fixed height that keeps
      the tabs in view on a 1000 px tall window. Translate the new texts into all 13 locales.
- [ ] **Step 4: Run** the touched specs, then the full checks — all green.
- [ ] **Step 5: Commit** with message "Add a strength map to Faction Forces that narrows the page to a sector".
