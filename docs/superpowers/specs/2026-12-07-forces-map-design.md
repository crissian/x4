# Faction Forces on the map — design (short)

Date: 2026-12-07. Builds on [2026-12-04-hostile-forces-design.md](2026-12-04-hostile-forces-design.md) (Faction Forces at
`/forces`). Same branch, `feature/hostile-forces`.

## Intent

Let players see at a glance where a faction is strong, both on the galaxy map and on the Faction Forces page itself,
and narrow the Faction Forces page to one sector by clicking it.

## Goals

1. **Galaxy map, Color by "Forces".** A new color mode beside Owner / Sunlight / Security / Resource. A faction select
   appears next to it (as the ware select does for Resource), listing the factions present in the save's forces.
   Sectors are shaded by that faction's **strength** there. The hover shows the plain counts: ships by size
   (S / M / L / XL) and stations. The `/forces` page's existing galaxy map link opens the map in this mode with the
   page's current faction.
2. **Small map on `/forces`.** A compact heat map above the tabs, shaded the same way for the chosen faction.
   Clicking a sector narrows the tiles and the Ships and Stations tabs to that sector; a "× <sector name>" chip clears
   it. Jobs stay faction-wide (jobs have no sector).

## Strength (user decision)

Strength = the sum of the faction's ships in the sector, weighted by size: **S = 1, M = 3, L = 10, XL = 30**.
The weights are an estimate, not game data, and live in one named constant so they are easy to tune.
The hover always shows the raw counts so the shade can be checked.

## Calls I made (correct me)

- Stations are not part of strength; they appear in the hover count. Defence platforms are the only armed ones and
  mixing them in would need another guessed weight.
- One pure function computes per-sector strength and counts for a faction from `ActiveSave.forces()`; both maps use it,
  so they always agree.
- Both maps respect the page's/map's existing "Discovered only" setting.
- The galaxy map's faction select defaults to Xenon, else the first faction present; it is remembered like the map's
  other settings. A `?faction=` from the `/forces` link wins.
- The sector filter on `/forces` is not remembered between visits; it is part of the URL (`?sector=`) so it can be
  linked.
- A save read before this feature (no forces data) still offers the Forces mode, with the existing "reload this
  save" hint instead of shading.

## Approaches

Only one sensible path: the galaxy map's Resource mode already has the "mode + sub-select + per-sector value"
pattern, and the `app-heat-map` component (used by Supply & Demand and Station Suggestions) already shades sectors
from a value map and emits sector clicks. A bespoke canvas or a new map component would duplicate both.

## Non-goals

- Movement or history: a save is one moment.
- Threat to the player's own assets (a separate idea, not now).
- Widening the faction list beyond `FORCE_FACTIONS`.

## Left to the builder

Heat palette choice (one-sided, like Supply & Demand's), legend labels, exact placement and size of the small map,
and the i18n ids for the new texts (all 13 locale files, as before).
