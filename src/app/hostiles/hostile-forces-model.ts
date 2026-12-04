import type { HostileFaction } from '../map/save/hostile-presence';
import type { SaveHostiles } from '../savegame/hostiles/save-hostiles-model';
import type { SaveStation } from '../savegame/map/save-map-model';
import type { StationTypeId } from '../savegame/map/station-type';

export type { HostileFaction };

/** The ship sizes by `HostileShipRow.size`. */
export const HOSTILE_SIZES = ['Small', 'Medium', 'Large', 'Extra Large'] as const;

/** The hostiles of the chosen faction, and how many ships and stations Discovered only dropped. */
export interface HostileSelection {
	hostiles: SaveHostiles;
	hidden: number;
}

export type HostileGroupBy = 'sector' | 'order' | 'fleet';

export interface HostileShipRow {
	id: string;
	name: string;
	macro: string;
	size: number;
	sector: string;
	sectorName: string;
	order: string;
	defaultOrder: string;
	commanderId?: string;
	assignment?: string;
	job?: string;
	depth: number;
}

export interface HostileShipGroup {
	key: string;
	label: string;
	sector?: string;
	rows: HostileShipRow[];
}

export interface HostileStationRow {
	id: string;
	code: string;
	name: string;
	type: StationTypeId;
	sector: string;
	sectorName: string;
	stock: { ware: string; name: string; amount: number }[];
	builds: { name: string; count: number; waiting: number; missing: string[] }[];
}

export interface HostileJobRow {
	id: string;
	name: string;
	ship?: string;
	waiting: number;
}

export interface HostileSummary {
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

export interface HostileLookups {
	shipName(macro: string): string;
	sectorName(id: string): string;
	orderName(id: string): string;
	assignmentName(id: string): string;
	stationName(station: SaveStation): string;
	stationType(station: SaveStation): StationTypeId;
	wareName(id: string): string;
	jobName(id: string): string;
}
