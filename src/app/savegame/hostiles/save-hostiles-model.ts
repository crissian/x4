/** The Xenon and Kha'ak forces in the save: their ships in sectors, their stations and the jobs that spawn their ships. */
export interface SaveHostiles {
	ships: SaveHostileShip[];
	stations: SaveHostileStation[];
	jobs: SaveHostileJob[];
}

/** A Xenon or Kha'ak ship in a sector (wrecks, drones and ships waiting in jobs are not). */
export interface SaveHostileShip {
	id: string;
	code: string;
	faction: string;
	/** ship id: the macro lowercased without _macro */
	macro: string;
	/** 0..3 = s, m, l, xl */
	size: number;
	sector: string;
	defaultOrder?: string;
	order?: string;
	/** component id of its commander (a ship or a station), if it has one */
	commander?: string;
	/** subordinate group assignment, e.g. `attack`, `defence`, `mining` */
	assignment?: string;
	/** job id, from the ship's `<source class="job" job="…"/>` child (ships spawned by script have none) */
	job?: string;
}

/** A Xenon or Kha'ak station in a sector. */
export interface SaveHostileStation {
	/** component id, which ships name as their commander */
	id: string;
	/** joins to `SaveMap.stations` (by `code`) for modules, kind and trade offers */
	code: string;
	faction: string;
	/** station macro lowercased without _macro */
	macro: string;
	sector: string;
	known: boolean;
	wreck: boolean;
	/** ware -> amount held, from `storage` module `cargo/ware` (same elements as player stations) */
	stock: Record<string, number>;
	/** ship builds at this shipyard or wharf (`buildtasks/inprogress` then `buildtasks/queue`), oldest first */
	builds: SaveHostileBuild[];
}

/** A ship build queued at a hostile shipyard or wharf. */
export interface SaveHostileBuild {
	/** the ship macro being built: the macro of the job ship the build's `component` names */
	macro: string;
	/** `building` = under `buildtasks/inprogress`, `waiting` = under `buildtasks/queue` */
	state?: 'building' | 'waiting';
	/** ware ids under the build's `resources/insufficient`: what it waits for; empty when nothing is missing */
	missing: string[];
}

/** A job that spawns Xenon or Kha'ak ships. */
export interface SaveHostileJob {
	id: string;
	/** owner of its waiting ships; for a job with none, from the id (`xenon_…`, `khaak_…`, `masstraffic_xenon_…`) */
	faction: string;
	/** ship components under `job/waiting/ship` */
	waiting: number;
	/** macro of its waiting ships (the most common one when they differ); none when nothing waits */
	ship?: string;
}
