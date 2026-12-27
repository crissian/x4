export interface SaveSector {
	id: string;
	owner: string;
	contested: boolean;
	known: boolean;
}

/** A buy or sell offer from the station's own `trade/offers`. */
export interface SaveOffer {
	ware: string;
	/** true: the station sells the ware; false: it buys it */
	sell: boolean;
	/** Cr, 2 decimals */
	price: number;
	amount: number;
	/** a shady offer restricted to the player */
	playerOnly?: boolean;
}

/** A production line that waits for wares. */
export interface SaveStalledLine {
	/** the ware it makes */
	product?: string;
	/** the wares it lacks -> in-game seconds since when it waits for them; how much is missing is not in the save */
	missing: Record<string, number>;
}

export interface SaveStation {
	code: string;
	macro: string;
	owner: string;
	sector: string;
	/** predefined zone id; x/z are then relative to that zone, else relative to the sector */
	zone?: string;
	/** km, rounded to 0.1 */
	x: number;
	z: number;
	known: boolean;
	state?: 'construction' | 'wreck';
	name?: string;
	basename?: string;
	nameIndex?: number;
	/** <production originalproduct> directly under the station */
	product?: string;
	/** distinct module ids from construction/sequence/entry@macro, lowercased without _macro */
	modules: string[];
	/** how many of each module in `modules`, by position; absent when there is one of each */
	moduleCounts?: number[];
	/** the offers with an amount, in save order */
	offers?: SaveOffer[];
	/** workers by race id */
	workforce?: Record<string, number>;
	/** the production lines waiting for wares, paused ones left out; absent when none */
	stalled?: SaveStalledLine[];
}

/** Counts by ship size: [xs, s, m, l, xl]. */
export type SizeCounts = [number, number, number, number, number];

/** sector id -> player ship counts [xs, s, m, l, xl] */
export type ShipCounts = Record<string, SizeCounts>;

/** sector id -> owner of the wrecked ship -> wreck counts [xs, s, m, l, xl]; wrecks keep the owner of the ship. */
export type WreckCounts = Record<string, Record<string, SizeCounts>>;

export interface SaveMap {
	sectors: SaveSector[];
	stations: SaveStation[];
	/** the player's ships, wrecks left out */
	playerShips: ShipCounts;
	/** the ship wrecks floating in space, the ones a tug can salvage (not those still docked at a wrecked station) */
	wrecks: WreckCounts;
}

/** Player relation per faction id, -1..1 (relation plus booster, clamped); a missing faction means 0. */
export type SaveRelations = Record<string, number>;

/** The relations of every active faction to the others, by faction id. */
export type SaveFactionRelations = Record<string, SaveRelations>;

/** Licences the player holds: licence type -> faction ids that granted it. */
export type SaveLicences = Record<string, string[]>;

/** Ware ids of the blueprints the player owns. */
export type SaveBlueprints = string[];

/** Ware ids of the research the player has completed at the headquarters. */
export type SaveResearch = string[];

/** Ids of the factions with a faction representative, who sells their licences and blueprints. */
export type SaveRepresentatives = string[];

/** A ship the player owns (no drones), with its installed engines and thrusters. */
export interface SaveShip {
	/** component id, e.g. `[0x48a13]` */
	id: string;
	code: string;
	/** ship id: the macro lowercased without _macro */
	macro: string;
	sector: string;
	/** the name the player gave it */
	name?: string;
	/** equipment id of the first installed engine; ships carry one engine type */
	engine?: string;
	/** how many engines are installed */
	engines?: number;
	thruster?: string;
}

/** The player's ships in save order. */
export type SaveShips = SaveShip[];
