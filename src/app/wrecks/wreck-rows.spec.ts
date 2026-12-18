import { describe, expect, it } from 'vitest';
import type { SaveMap } from '../savegame/map/save-map-model';
import { WreckRows } from './wreck-rows';

describe('WreckRows', () => {
	const map: SaveMap = {
		sectors: [
			{ id: 'a', owner: 'argon', contested: false, known: true },
			{ id: 'b', owner: 'ownerless', contested: false, known: false },
		],
		stations: [],
		playerShips: {},
		wrecks: {
			a: { xenon: [0, 2, 0, 1, 0], argon: [0, 0, 1, 0, 0] },
			b: { khaak: [0, 1, 0, 0, 0] },
			c: { argon: [0, 0, 0, 0, 0] },
		},
	};
	const rows = WreckRows.of(
		map,
		(id) => id.toUpperCase(),
		(ware) => `[${ware}]`
	);

	it('makes a row per sector with wrecks, by size and owner group, with the scrap they give', () => {
		expect(rows).toEqual([
			{
				id: 'a',
				name: 'A',
				owner: 'argon',
				known: true,
				total: 4,
				s: 2,
				m: 1,
				l: 1,
				xl: 0,
				xenon: 3,
				khaak: 0,
				other: 1,
				scrap: '[rawscrap]',
			},
			{
				id: 'b',
				name: 'B',
				owner: 'ownerless',
				known: false,
				total: 1,
				s: 1,
				m: 0,
				l: 0,
				xl: 0,
				xenon: 0,
				khaak: 1,
				other: 0,
				scrap: '[rawkhaakscrap]',
			},
		]);
	});

	it('names Raw Scrap before Allographyne Scrap', () => {
		const mixed: SaveMap = { ...map, wrecks: { a: { khaak: [0, 1, 0, 0, 0], argon: [0, 1, 0, 0, 0] } } };
		expect(
			WreckRows.of(
				mixed,
				(id) => id,
				(ware) => ware
			)[0].scrap
		).toBe('rawscrap, rawkhaakscrap');
	});

	it('adds the rows up', () => {
		expect(WreckRows.total(rows)).toEqual({ total: 5, xenon: 3, khaak: 1, other: 1 });
	});
});
