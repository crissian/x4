import { SaveForces, SaveForceShip, SaveForceStation } from './save-forces-model';

/** Strength of one ship by size index 0..3 = S, M, L, XL. */
export const FORCE_STRENGTH_WEIGHTS = [1, 3, 10, 30] as const;

/** The size codes by size index 0..3, as shown next to ship counts. */
export const FORCE_SIZE_CODES = ['S', 'M', 'L', 'XL'] as const;

/** One faction's presence in one sector. */
export interface SectorStrength {
	strength: number;
	/** ship counts by size index 0..3 = S, M, L, XL */
	ships: [number, number, number, number];
	stations: number;
}

/** Works out how strong a faction is, sector by sector. */
export class ForceStrength {
	/** Per sector id; ships and stations must already be one faction's (and filtered for discovery). */
	static bySector(
		ships: readonly SaveForceShip[],
		stations: readonly SaveForceStation[]
	): Map<string, SectorStrength> {
		const result = new Map<string, SectorStrength>();
		const entry = (sector: string): SectorStrength => {
			let found = result.get(sector);
			if (!found) {
				found = { strength: 0, ships: [0, 0, 0, 0], stations: 0 };
				result.set(sector, found);
			}
			return found;
		};
		for (const ship of ships) {
			if (!Number.isInteger(ship.size) || ship.size < 0 || ship.size > 3) {
				continue;
			}
			const found = entry(ship.sector);
			found.ships[ship.size]++;
			found.strength += FORCE_STRENGTH_WEIGHTS[ship.size];
		}
		for (const station of stations) {
			if (!station.wreck) {
				entry(station.sector).stations++;
			}
		}
		return result;
	}

	/** The faction ids present among the ships, stations and jobs. */
	static factions(forces: SaveForces): string[] {
		const ids = new Set<string>();
		for (const item of [...forces.ships, ...forces.stations, ...forces.jobs]) {
			ids.add(item.faction);
		}
		return [...ids].sort();
	}
}
