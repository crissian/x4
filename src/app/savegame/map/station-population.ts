import type { SaveStation } from './save-map-model';
import { StationTrade } from './station-trade';

/** How many people live on a station, and how many its habitat modules have room for. */
export interface StationPopulationCount {
	/** the save's workers, of every race */
	population: number;
	/** the room of its habitat modules */
	capacity: number;
}

/** Counts the people on a station of the map data. */
export class StationPopulation {
	/** @param capacity the room of a module by its save module id; 0 for anything but a habitat */
	static of(
		station: Pick<SaveStation, 'modules' | 'moduleCounts' | 'workforce'>,
		capacity: (moduleId: string) => number
	): StationPopulationCount {
		return {
			population: Object.values(station.workforce ?? {}).reduce((sum, x) => sum + x, 0),
			capacity: StationTrade.modules(station).reduce((sum, x) => sum + capacity(x.id) * x.count, 0),
		};
	}
}
