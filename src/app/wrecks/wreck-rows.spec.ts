import { describe, expect, it } from 'vitest';
import type { SaveMap } from '../savegame/map/save-map-model';
import type { WreckScrap } from '../savegame/map/wreck-scrap';
import { WreckRows } from './wreck-rows';

/** 100 Raw Scrap a wreck, Kha'ak ones left out; one processor takes 100 an hour. */
const ESTIMATE = {
	units: (byOwner: Record<string, number[]>) =>
		Object.entries(byOwner)
			.filter(([owner]) => owner !== 'khaak')
			.reduce((sum, [, counts]) => sum + counts.reduce((a, b) => a + b, 0) * 100, 0),
	hours: (units: number) => units / 100,
} as unknown as WreckScrap;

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
		(ware) => `[${ware}]`,
		ESTIMATE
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
				rawScrap: 400,
				hours: 4,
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
				rawScrap: 0,
				hours: 0,
			},
		]);
	});

	it('names Raw Scrap before Allographyne Scrap', () => {
		const mixed: SaveMap = { ...map, wrecks: { a: { khaak: [0, 1, 0, 0, 0], argon: [0, 1, 0, 0, 0] } } };
		expect(
			WreckRows.of(
				mixed,
				(id) => id,
				(ware) => ware,
				ESTIMATE
			)[0].scrap
		).toBe('rawscrap, rawkhaakscrap');
	});

	it('adds the rows up', () => {
		expect(WreckRows.total(rows)).toEqual({ total: 5, xenon: 3, khaak: 1, other: 1, rawScrap: 400, hours: 4 });
	});
});
