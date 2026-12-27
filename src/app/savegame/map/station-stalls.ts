import type { SaveStation } from './save-map-model';

/** The production lines of a station that wait for a ware. */
export interface WareStall {
	ware: string;
	/** how many lines wait for it */
	lines: number;
	/** in-game seconds: when the first of those lines began to wait for it */
	since: number;
}

/** Sums up the production lines of a station that waited for wares when the game was saved. */
export class StationStalls {
	/** The wares its lines wait for: most lines first, then the longest wait. A line can wait for several wares. */
	static byWare(station: Pick<SaveStation, 'stalled'>): WareStall[] {
		const wares = new Map<string, WareStall>();
		for (const line of station.stalled ?? []) {
			for (const [ware, since] of Object.entries(line.missing)) {
				const stall = wares.get(ware);
				if (stall) {
					stall.lines++;
					stall.since = Math.min(stall.since, since);
				} else {
					wares.set(ware, { ware, lines: 1, since });
				}
			}
		}
		return [...wares.values()].sort(StationStalls.compare);
	}

	/** Most lines first, then the longest wait. */
	static compare(this: void, a: Pick<WareStall, 'lines' | 'since'>, b: Pick<WareStall, 'lines' | 'since'>): number {
		return b.lines - a.lines || a.since - b.since;
	}
}
