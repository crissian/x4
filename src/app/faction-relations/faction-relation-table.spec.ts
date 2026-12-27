import { describe, expect, it } from 'vitest';
import type { SaveStation } from '../savegame/map/save-map-model';
import type { Faction } from '../shared/services/model/model';
import { FactionRelationTable } from './faction-relation-table';

const faction = (id: string, name: string, shortName?: string) => ({ id, name, shortName }) as Faction;
const ALL = [
	faction('xenon', 'Xenon', 'XEN'),
	faction('terran', 'Terran Protectorate', 'TER'),
	faction('argon', 'Argon Federation', 'ARG'),
	faction('criminal', 'Criminal'),
	faction('yaki', 'Yaki', 'YAK'),
	faction('player', 'Player', 'PL'),
];
const RELATIONS = {
	player: { argon: 1, terran: 0.005, xenon: -1, yaki: -0.032 },
	argon: { player: 1, terran: -0.671, xenon: -1, yaki: -0.32 },
	terran: { player: 0.005, argon: -0.671, xenon: -1, yaki: -1 },
	xenon: { player: -1, argon: -1, terran: -1, yaki: -1 },
	yaki: { player: -0.032, argon: -0.32, terran: -1, xenon: -1 },
	criminal: {},
};
const stations = (...owners: string[]) => owners.map((owner) => ({ owner }) as SaveStation);
const FACTIONS = FactionRelationTable.factions(
	ALL,
	RELATIONS,
	stations('xenon', 'argon', 'terran', 'criminal', 'yaki')
);

describe('FactionRelationTable', () => {
	it('lists the player first, then the factions with a station by name, the Xenon last', () => {
		expect(FACTIONS.map((x) => x.id)).toEqual(['player', 'argon', 'terran', 'yaki', 'xenon']);
		expect(FactionRelationTable.factions(ALL, RELATIONS, stations('argon')).map((x) => x.id)).toEqual([
			'player',
			'argon',
		]);
	});

	it('gives the reputation the game shows and its tone, nothing for a faction with itself', () => {
		const [player, argon] = FactionRelationTable.rows(FACTIONS, RELATIONS);
		expect(player.cells.map((x) => [x.reputation, x.tone])).toEqual([
			[undefined, undefined],
			[30, 'friendly'],
			[7, 'neutral'],
			[-15, 'hostile'],
			[-30, 'hostile'],
		]);
		expect(argon.cells.map((x) => x.reputation)).toEqual([30, undefined, -28, -25, -30]);
	});

	it('takes a relation the save does not list as 0', () => {
		const [player] = FactionRelationTable.rows(FACTIONS.slice(0, 2), { player: {}, argon: {} });
		expect(player.cells[1]).toMatchObject({ reputation: 0, tone: 'neutral' });
	});

	it('finds the conflicts between factions open to the player', () => {
		expect(
			FactionRelationTable.conflicts(FACTIONS, RELATIONS).map((x) => [x.first.id, x.second.id, x.reputation])
		).toEqual([['argon', 'terran', -28]]);
	});
});
