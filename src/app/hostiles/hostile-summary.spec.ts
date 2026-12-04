import { describe, expect, it } from 'vitest';
import type { SaveHostiles, SaveHostileShip, SaveHostileStation } from '../savegame/hostiles/save-hostiles-model';
import type { SaveSector } from '../savegame/map/save-map-model';
import { HostileShips } from './hostile-ships';
import { lookups } from './hostile-test-lookups';
import { HostileStations } from './hostile-stations';
import { HostileSummary } from './hostile-summary';

const ship = (id: string, extra: Partial<SaveHostileShip> = {}): SaveHostileShip => ({
	id,
	code: 'ABC-123',
	faction: 'xenon',
	macro: 'xen_s',
	size: 0,
	sector: 'sec_a',
	...extra,
});

const station = (id: string, extra: Partial<SaveHostileStation> = {}): SaveHostileStation => ({
	id,
	code: id,
	faction: 'xenon',
	macro: 'm',
	sector: 'sec_a',
	known: true,
	wreck: false,
	stock: {},
	builds: [],
	...extra,
});

const sector = (id: string, known: boolean): SaveSector => ({ id, owner: 'xenon', contested: false, known });

const empty: SaveHostiles = { ships: [], stations: [], jobs: [] };

const summarise = (h: SaveHostiles, hidden = 0) => {
	const ships = HostileShips.rows(h.ships, lookups);
	const stations = HostileStations.rows(h.stations, [], lookups);
	return HostileSummary.build({ hostiles: h, hidden }, ships, stations);
};

describe('HostileSummary', () => {
	it('keeps only the chosen faction', () => {
		const h: SaveHostiles = {
			ships: [ship('[0x1]'), ship('[0x2]', { faction: 'khaak' })],
			stations: [station('S1'), station('S2', { faction: 'khaak' })],
			jobs: [
				{ id: 'j1', faction: 'xenon', waiting: 1 },
				{ id: 'j2', faction: 'khaak', waiting: 1 },
			],
		};
		const r = HostileSummary.filter(h, 'xenon', [sector('sec_a', true)], false);
		expect(r.hostiles.ships.map((s) => s.id)).toEqual(['[0x1]']);
		expect(r.hostiles.stations.map((s) => s.id)).toEqual(['S1']);
		expect(r.hostiles.jobs.map((j) => j.id)).toEqual(['j1']);
		expect(r.hidden).toBe(0);
	});

	it('leaves out ships and stations in undiscovered sectors and undiscovered stations, counting them as hidden', () => {
		const h: SaveHostiles = {
			ships: [ship('[0x1]'), ship('[0x2]')],
			stations: [
				station('S1'),
				station('S2', { sector: 'sec_b', known: false }),
				station('W1', { sector: 'sec_b', wreck: true }),
			],
			jobs: [{ id: 'j1', faction: 'xenon', waiting: 1 }],
		};
		const r = HostileSummary.filter(h, 'xenon', [sector('sec_a', false), sector('sec_b', false)], true);
		expect(r.hostiles.ships).toEqual([]);
		expect(r.hostiles.stations).toEqual([]);
		expect(r.hidden).toBe(4);
		expect(r.hostiles.jobs.length).toBe(1);
		const k = HostileSummary.filter(h, 'xenon', [sector('sec_a', true), sector('sec_b', true)], true);
		expect(k.hostiles.ships.length).toBe(2);
		expect(k.hostiles.stations.map((s) => s.id)).toEqual(['S1', 'W1']);
		expect(k.hidden).toBe(1);
	});

	it('counts fleets as commanders with at least one listed subordinate, stations included', () => {
		const h: SaveHostiles = {
			ships: [
				ship('[0x1]'),
				ship('[0x2]', { commander: '[0x1]' }),
				ship('[0x3]', { commander: '[0x1]' }),
				ship('[0x4]', { commander: 'S1' }),
				ship('[0x5]', { commander: '[0x99]' }),
				ship('[0x6]'),
			],
			stations: [station('S1')],
			jobs: [],
		};
		expect(summarise(h).fleets).toBe(2);
	});

	it('gives the four most common default orders', () => {
		const orders = ['A', 'A', 'A', 'B', 'B', 'C', 'D', 'E'];
		const h: SaveHostiles = {
			ships: orders.map((o, i) => ship(`[0x${i}]`, { defaultOrder: o })),
			stations: [],
			jobs: [],
		};
		const s = summarise(h);
		expect(s.topOrders.length).toBe(4);
		expect(s.topOrders.slice(0, 2)).toEqual([
			{ name: 'name:A', count: 3 },
			{ name: 'name:B', count: 2 },
		]);
	});

	it('is all zero for a save without hostiles', () => {
		expect(summarise(empty)).toEqual({
			ships: 0,
			bySize: [0, 0, 0, 0],
			fleets: 0,
			topOrders: [],
			stations: [],
			jobsWaiting: 0,
			builds: 0,
			buildsWaiting: 0,
			hidden: 0,
		});
	});
});
