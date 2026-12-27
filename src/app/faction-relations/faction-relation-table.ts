import type { SaveFactionRelations, SaveStation } from '../savegame/map/save-map-model';
import { SellerStanding } from '../ship/sellers/seller-standing';
import { Loadouts } from '../shared/services/loadout';
import type { Faction } from '../shared/services/model/model';

const PLAYER = 'player';
/** Hostile to nearly everyone, so they come last. */
const RAIDERS = ['khaak', 'xenon'];

export type RelationTone = 'hostile' | 'neutral' | 'friendly';

export interface RelationCell {
	faction: Faction;
	/** in-game reputation, -30 .. 30; undefined for the faction itself */
	reputation?: number;
	tone?: RelationTone;
}

export interface RelationRow {
	faction: Faction;
	cells: RelationCell[];
}

/** Two factions that are both open to the player but hostile to each other. */
export interface FactionConflict {
	first: Faction;
	second: Faction;
	reputation: number;
}

/** How the factions of a save stand with each other. */
export class FactionRelationTable {
	/** The factions with a station in the save, the player first; the others have no part in its galaxy. */
	static factions(
		all: readonly Faction[],
		relations: SaveFactionRelations,
		stations: readonly SaveStation[]
	): Faction[] {
		const owners = new Set(stations.map((x) => x.owner));
		const rank = (x: Faction) => (x.id === PLAYER ? 0 : RAIDERS.includes(x.id) ? 2 : 1);
		return all
			.filter((x) => relations[x.id] && x.shortName && (x.id === PLAYER || owners.has(x.id)))
			.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
	}

	static rows(factions: readonly Faction[], relations: SaveFactionRelations): RelationRow[] {
		return factions.map((faction) => ({
			faction,
			cells: factions.map((other) => {
				if (other.id === faction.id) {
					return { faction: other };
				}
				const relation = relations[faction.id]?.[other.id] ?? 0;
				return {
					faction: other,
					reputation: Loadouts.relationToReputation(relation),
					tone: FactionRelationTable.tone(relation),
				};
			}),
		}));
	}

	/** The conflicts between factions that are not hostile to the player, the worst first. */
	static conflicts(factions: readonly Faction[], relations: SaveFactionRelations): FactionConflict[] {
		const hostile = (a: string, b: string) => FactionRelationTable.tone(relations[a]?.[b] ?? 0) === 'hostile';
		const open = factions.filter((x) => x.id !== PLAYER && !hostile(PLAYER, x.id));
		return open
			.flatMap((first, i) =>
				open
					.slice(i + 1)
					.filter((second) => hostile(first.id, second.id))
					.map((second) => ({
						first,
						second,
						reputation: Loadouts.relationToReputation(relations[first.id][second.id]),
					}))
			)
			.sort((a, b) => a.reputation - b.reputation);
	}

	/** Hostile as on the trade routes; friendly from the relation where the first ceremony licence is given. */
	private static tone(relation: number): RelationTone {
		if (relation <= SellerStanding.ENEMY) {
			return 'hostile';
		}
		return relation >= -SellerStanding.ENEMY ? 'friendly' : 'neutral';
	}
}
