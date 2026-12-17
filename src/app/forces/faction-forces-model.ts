import type { SaveForces } from '../savegame/forces/save-forces-model';
import type { SaveStation } from '../savegame/map/save-map-model';
import type { StationTypeId } from '../savegame/map/station-type';

/** The ship sizes by `ForceShipRow.size`. */
export const FORCE_SIZES = ['Small', 'Medium', 'Large', 'Extra Large'] as const;

/** Which of the faction's ships and stations the page lists: all, only what the player has found, or only what they have not. */
export type ForceDiscovery = 'all' | 'discovered' | 'undiscovered';

/** The forces of the chosen faction, and how many ships and stations the discovery filter dropped. */
export interface ForceSelection {
	forces: SaveForces;
	hidden: number;
}

export type ForceGroupBy = 'sector' | 'order' | 'fleet';

export interface ForceShipRow {
	id: string;
	name: string;
	macro: string;
	/** the in-game code, e.g. ABC-123 */
	code: string;
	size: number;
	sector: string;
	sectorName: string;
	order: string;
	defaultOrder: string;
	commanderId?: string;
	assignment?: string;
	job?: string;
	depth: number;
	/** the fleet's commanding ship or station, set on the rows listed by fleet */
	fleet?: string;
}

export interface ForceShipGroup {
	key: string;
	/** the sector name, the order, or the commanding ship's or station's name */
	label: string;
	sector?: string;
	rows: ForceShipRow[];
}

export interface ForceStationRow {
	id: string;
	code: string;
	name: string;
	type: StationTypeId;
	sector: string;
	sectorName: string;
	stock: { ware: string; name: string; amount: number }[];
	builds: { name: string; count: number; waiting: number; missing: string[] }[];
	/** the workers living there */
	population: number;
	/** the room of its habitats */
	capacity: number;
}

export interface ForceJobRow {
	id: string;
	name: string;
	ship?: string;
	waiting: number;
}

export interface ForceSummary {
	ships: number;
	bySize: [number, number, number, number];
	fleets: number;
	topOrders: { name: string; count: number }[];
	stations: { type: StationTypeId; count: number }[];
	jobsWaiting: number;
	builds: number;
	buildsWaiting: number;
	hidden: number;
}

export interface ForceLookups {
	shipName(macro: string): string;
	sectorName(id: string): string;
	orderName(id: string): string;
	assignmentName(id: string): string;
	stationName(station: SaveStation): string;
	stationType(station: SaveStation): StationTypeId;
	wareName(id: string): string;
	jobName(id: string): string;
	/** the room of a habitat module by its save module id; 0 for other modules */
	habitatCapacity(moduleId: string): number;
}
