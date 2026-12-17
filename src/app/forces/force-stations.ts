import type { SaveForceJob, SaveForceStation } from '../savegame/forces/save-forces-model';
import type { SaveStation } from '../savegame/map/save-map-model';
import { StationPopulation } from '../savegame/map/station-population';
import type { ForceJobRow, ForceLookups, ForceStationRow } from './faction-forces-model';

/** Builds the station and job rows of the Faction Forces page. */
export class ForceStations {
	static rows(
		own: readonly SaveForceStation[],
		map: readonly SaveStation[],
		lookups: ForceLookups
	): ForceStationRow[] {
		const byCode = new Map(map.map((s) => [s.code, s]));
		const rows: ForceStationRow[] = [];
		for (const station of own) {
			if (station.wreck) {
				continue;
			}
			const mapped: SaveStation = byCode.get(station.code) ?? {
				code: station.code,
				macro: station.macro,
				owner: station.faction,
				sector: station.sector,
				x: 0,
				z: 0,
				known: station.known,
				modules: [],
			};
			rows.push({
				id: station.id,
				code: station.code,
				name: lookups.stationName(mapped),
				type: lookups.stationType(mapped),
				sector: station.sector,
				sectorName: lookups.sectorName(station.sector),
				stock: ForceStations.stock(station, mapped, lookups),
				builds: ForceStations.builds(station, lookups),
				...StationPopulation.of(mapped, (id) => lookups.habitatCapacity(id)),
			});
		}
		const rank = (r: ForceStationRow) => (r.type === 'shipyard' ? 0 : r.type === 'wharf' ? 1 : 2);
		return rows.sort(
			(a, b) =>
				rank(a) - rank(b) ||
				a.sectorName.localeCompare(b.sectorName) ||
				a.name.localeCompare(b.name) ||
				a.id.localeCompare(b.id)
		);
	}

	static jobs(jobs: readonly SaveForceJob[], lookups: ForceLookups): ForceJobRow[] {
		return jobs
			.map((j) => ({
				id: j.id,
				name: lookups.jobName(j.id),
				ship: j.ship ? lookups.shipName(j.ship) : undefined,
				waiting: j.waiting,
			}))
			.sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name));
	}

	private static stock(
		station: SaveForceStation,
		mapped: SaveStation,
		lookups: ForceLookups
	): ForceStationRow['stock'] {
		const amounts = new Map(Object.entries(station.stock));
		for (const offer of mapped.offers ?? []) {
			if (!offer.sell && !amounts.has(offer.ware)) {
				amounts.set(offer.ware, 0);
			}
		}
		return [...amounts]
			.map(([ware, amount]) => ({ ware, name: lookups.wareName(ware), amount }))
			.sort((a, b) => a.name.localeCompare(b.name));
	}

	private static builds(station: SaveForceStation, lookups: ForceLookups): ForceStationRow['builds'] {
		const groups = new Map<string, { name: string; count: number; waiting: number; missing: Set<string> }>();
		for (const build of station.builds) {
			let group = groups.get(build.macro);
			if (!group) {
				group = { name: lookups.shipName(build.macro), count: 0, waiting: 0, missing: new Set() };
				groups.set(build.macro, group);
			}
			group.count++;
			if (build.state === 'waiting') {
				group.waiting++;
			}
			for (const ware of build.missing) {
				group.missing.add(lookups.wareName(ware));
			}
		}
		return [...groups.values()]
			.map((g) => ({
				name: g.name,
				count: g.count,
				waiting: g.waiting,
				missing: [...g.missing].sort((a, b) => a.localeCompare(b)),
			}))
			.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
	}
}
