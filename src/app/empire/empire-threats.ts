import type { SectorGraph } from '../economy/sector-graph';
import { ForceStrength } from '../savegame/forces/force-strength';
import type { SaveForceShip } from '../savegame/forces/save-forces-model';
import type { EmpireStationRow } from './empire-model';

/** The warships of one hostile faction in a sector with the player's stations, or next to one. */
export interface EmpireThreatRow {
	/** `<faction>|<sector>` */
	id: string;
	faction: { id: string; name: string; color?: string };
	sector: string;
	sectorName: string;
	/** the ships weighed by size, see `ForceStrength` */
	strength: number;
	/** ship counts by size index 0..3 = S, M, L, XL */
	ships: [number, number, number, number];
	shipTotal: number;
	/** what the ships are ordered to do, the most ships first */
	orders: { name: string; count: number }[];
	/** jumps to the nearest of the stations */
	jumps: number;
	/** the player's stations within reach, the nearest first */
	stations: EmpireThreatStation[];
}

export interface EmpireThreatStation {
	name: string;
	sector: string;
	jumps: number;
}

export interface EmpireThreatInput {
	ships: readonly SaveForceShip[];
	/** the player's stations */
	stations: readonly EmpireStationRow[];
	graph: SectorGraph;
	isHostile(faction: string): boolean;
	/** false for ships that don't fight, e.g. miners and freighters */
	isWarship(macro: string): boolean;
	/** false leaves the ships in a sector out, e.g. one the player has not discovered */
	isShown(sector: string): boolean;
	faction(id: string): EmpireThreatRow['faction'];
	sectorName(id: string): string;
	orderName(id: string): string;
}

/** Finds the hostile warships in and next to the sectors where the player has stations. */
export class EmpireThreats {
	/** How far from a station a ship can be, in jumps, to be listed. */
	static readonly JUMPS = 1;

	/** One row per hostile faction and sector, the strongest first. */
	static build(input: EmpireThreatInput): EmpireThreatRow[] {
		const reach = EmpireThreats.reach(input);
		const groups = new Map<string, SaveForceShip[]>();
		for (const ship of input.ships) {
			if (
				reach.has(ship.sector) &&
				input.isHostile(ship.faction) &&
				input.isShown(ship.sector) &&
				input.isWarship(ship.macro)
			) {
				const key = `${ship.faction}|${ship.sector}`;
				const group = groups.get(key);
				if (group) {
					group.push(ship);
				} else {
					groups.set(key, [ship]);
				}
			}
		}
		return [...groups]
			.flatMap(([id, ships]): EmpireThreatRow[] => {
				const { faction, sector } = ships[0];
				const found = ForceStrength.bySector(ships, []).get(sector);
				const stations = reach.get(sector)!;
				return found
					? [
							{
								id,
								faction: input.faction(faction),
								sector,
								sectorName: input.sectorName(sector),
								strength: found.strength,
								ships: found.ships,
								shipTotal: found.ships.reduce((sum, x) => sum + x, 0),
								orders: EmpireThreats.orders(ships, input),
								jumps: stations[0].jumps,
								stations,
							},
						]
					: [];
			})
			.sort((a, b) => b.strength - a.strength || a.jumps - b.jumps || a.sectorName.localeCompare(b.sectorName));
	}

	/** The player's stations in and next to each sector, the nearest first; sectors without any are left out. */
	private static reach({ stations, graph }: EmpireThreatInput): Map<string, EmpireThreatStation[]> {
		const reach = new Map<string, EmpireThreatStation[]>();
		for (const { name, sector, state } of stations) {
			if (state === 'wreck') {
				continue;
			}
			for (const ring of graph.rings(sector, EmpireThreats.JUMPS)) {
				const list = reach.get(ring.sector) ?? [];
				list.push({ name, sector, jumps: ring.jumps });
				reach.set(ring.sector, list);
			}
		}
		for (const list of reach.values()) {
			list.sort((a, b) => a.jumps - b.jumps || a.name.localeCompare(b.name));
		}
		return reach;
	}

	private static orders(ships: readonly SaveForceShip[], input: EmpireThreatInput): EmpireThreatRow['orders'] {
		const counts = new Map<string, number>();
		for (const ship of ships) {
			const order = ship.order ?? ship.defaultOrder;
			if (order) {
				const name = input.orderName(order);
				counts.set(name, (counts.get(name) ?? 0) + 1);
			}
		}
		return [...counts]
			.map(([name, count]) => ({ name, count }))
			.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
	}
}
