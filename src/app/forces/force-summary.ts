import type { SaveForces } from '../savegame/forces/save-forces-model';
import type { SaveSector } from '../savegame/map/save-map-model';
import type {
	ForceDiscovery,
	ForceSelection,
	ForceShipRow,
	ForceStationRow,
	ForceSummary as Summary,
} from './faction-forces-model';

/** Filters the forces of the page and sums them up. */
export class ForceSummary {
	/**
	 * The chosen faction's forces; `discovery` keeps only what the player has found, or only what they have not, and counts
	 * the ships and stations it drops (wrecks aside) in `hidden`. Jobs are kept.
	 * With a `sector`, the ships and stations elsewhere are dropped, and are not counted as hidden.
	 */
	static filter(
		forces: SaveForces,
		faction: string,
		sectors: readonly SaveSector[],
		discovery: ForceDiscovery,
		sector?: string
	): ForceSelection {
		const known = new Set(sectors.filter((s) => s.known).map((s) => s.id));
		const ofFaction = {
			ships: forces.ships.filter((s) => s.faction === faction && (!sector || s.sector === sector)),
			stations: forces.stations.filter((s) => s.faction === faction && (!sector || s.sector === sector)),
			jobs: forces.jobs.filter((j) => j.faction === faction),
		};
		if (discovery === 'all') {
			return { forces: ofFaction, hidden: 0 };
		}
		const wanted = discovery === 'discovered';
		const ships = ofFaction.ships.filter((s) => known.has(s.sector) === wanted);
		const stations = ofFaction.stations.filter((s) => (s.known && known.has(s.sector)) === wanted);
		const dropped = ofFaction.stations.filter((s) => !stations.includes(s));
		return {
			forces: { ships, stations, jobs: ofFaction.jobs },
			hidden: ofFaction.ships.length - ships.length + dropped.filter((s) => !s.wreck).length,
		};
	}

	static build(selection: ForceSelection, ships: ForceShipRow[], stations: ForceStationRow[]): Summary {
		const bySize: [number, number, number, number] = [0, 0, 0, 0];
		const orders = new Map<string, number>();
		const subordinates = new Map<string, number>();
		for (const ship of ships) {
			if (ship.size >= 0 && ship.size <= 3) {
				bySize[ship.size]++;
			}
			if (ship.defaultOrder) {
				orders.set(ship.defaultOrder, (orders.get(ship.defaultOrder) ?? 0) + 1);
			}
			if (ship.commanderId !== undefined) {
				subordinates.set(ship.commanderId, (subordinates.get(ship.commanderId) ?? 0) + 1);
			}
		}
		const commanders = new Set([...ships.map((s) => s.id), ...stations.map((s) => s.id)]);
		const types = new Map<ForceStationRow['type'], number>();
		let builds = 0;
		let buildsWaiting = 0;
		for (const station of stations) {
			types.set(station.type, (types.get(station.type) ?? 0) + 1);
			for (const build of station.builds) {
				builds += build.count;
				buildsWaiting += build.waiting;
			}
		}
		return {
			ships: ships.length,
			bySize,
			fleets: [...subordinates.keys()].filter((id) => commanders.has(id)).length,
			topOrders: [...orders]
				.map(([name, count]) => ({ name, count }))
				.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
				.slice(0, 4),
			stations: [...types]
				.map(([type, count]) => ({ type, count }))
				.sort((a, b) => b.count - a.count || a.type.localeCompare(b.type)),
			jobsWaiting: selection.forces.jobs.reduce((sum, j) => sum + j.waiting, 0),
			builds,
			buildsWaiting,
			hidden: selection.hidden,
		};
	}
}
