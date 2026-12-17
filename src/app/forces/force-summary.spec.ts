import { describe, expect, it } from 'vitest';
import type { SaveForces, SaveForceShip, SaveForceStation } from '../savegame/forces/save-forces-model';
import type { SaveSector } from '../savegame/map/save-map-model';
import { ForceShips } from './force-ships';
import { lookups } from './force-test-lookups';
import { ForceStations } from './force-stations';
import { ForceSummary } from './force-summary';

const ship = (id: string, extra: Partial<SaveForceShip> = {}): SaveForceShip => ({
	id,
	code: 'ABC-123',
	faction: 'xenon',
	macro: 'xen_s',
	size: 0,
	sector: 'sec_a',
	...extra,
});

const station = (id: string, extra: Partial<SaveForceStation> = {}): SaveForceStation => ({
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

const empty: SaveForces = { ships: [], stations: [], jobs: [] };

const summarise = (h: SaveForces, hidden = 0) => {
	const ships = ForceShips.rows(h.ships, lookups);
	const stations = ForceStations.rows(h.stations, [], lookups);
	return ForceSummary.build({ forces: h, hidden }, ships, stations);
};

describe('ForceSummary', () => {
	it('keeps only the chosen faction', () => {
		const h: SaveForces = {
			ships: [ship('[0x1]'), ship('[0x2]', { faction: 'khaak' })],
			stations: [station('S1'), station('S2', { faction: 'khaak' })],
			jobs: [
				{ id: 'j1', faction: 'xenon', waiting: 1 },
				{ id: 'j2', faction: 'khaak', waiting: 1 },
			],
		};
		const r = ForceSummary.filter(h, 'xenon', [sector('sec_a', true)], 'all');
		expect(r.forces.ships.map((s) => s.id)).toEqual(['[0x1]']);
		expect(r.forces.stations.map((s) => s.id)).toEqual(['S1']);
		expect(r.forces.jobs.map((j) => j.id)).toEqual(['j1']);
		expect(r.hidden).toBe(0);
	});

	it('leaves out ships and stations in undiscovered sectors and undiscovered stations, counting them as hidden', () => {
		const h: SaveForces = {
			ships: [ship('[0x1]'), ship('[0x2]')],
			stations: [
				station('S1'),
				station('S2', { sector: 'sec_b', known: false }),
				station('W1', { sector: 'sec_b', wreck: true }),
			],
			jobs: [{ id: 'j1', faction: 'xenon', waiting: 1 }],
		};
		const r = ForceSummary.filter(h, 'xenon', [sector('sec_a', false), sector('sec_b', false)], 'discovered');
		expect(r.forces.ships).toEqual([]);
		expect(r.forces.stations).toEqual([]);
		expect(r.hidden).toBe(4);
		expect(r.forces.jobs.length).toBe(1);
		const k = ForceSummary.filter(h, 'xenon', [sector('sec_a', true), sector('sec_b', true)], 'discovered');
		expect(k.forces.ships.length).toBe(2);
		expect(k.forces.stations.map((s) => s.id)).toEqual(['S1', 'W1']);
		expect(k.hidden).toBe(1);
	});

	it('keeps only what the player has not found with Not discovered, counting the rest as hidden', () => {
		const h: SaveForces = {
			ships: [ship('[0x1]'), ship('[0x2]', { sector: 'sec_b' })],
			stations: [
				station('S1'),
				station('S2', { known: false }),
				station('S3', { sector: 'sec_b' }),
				station('W1', { wreck: true }),
			],
			jobs: [{ id: 'j1', faction: 'xenon', waiting: 1 }],
		};
		const r = ForceSummary.filter(h, 'xenon', [sector('sec_a', true), sector('sec_b', false)], 'undiscovered');
		expect(r.forces.ships.map((s) => s.id)).toEqual(['[0x2]']);
		expect(r.forces.stations.map((s) => s.id)).toEqual(['S2', 'S3']);
		expect(r.forces.jobs.length).toBe(1);
		expect(r.hidden).toBe(2);
		const n = ForceSummary.filter(
			h,
			'xenon',
			[sector('sec_a', true), sector('sec_b', false)],
			'undiscovered',
			'sec_b'
		);
		expect(n.forces.ships.map((s) => s.id)).toEqual(['[0x2]']);
		expect(n.hidden).toBe(0);
	});

	it('narrows ships and stations to a sector, not jobs, and does not count them as hidden', () => {
		const h: SaveForces = {
			ships: [ship('[0x1]'), ship('[0x2]', { sector: 'sec_b' }), ship('[0x3]', { sector: 'sec_c' })],
			stations: [
				station('S1'),
				station('S2', { sector: 'sec_b' }),
				station('S3', { sector: 'sec_c', known: false }),
			],
			jobs: [{ id: 'j1', faction: 'xenon', waiting: 1 }],
		};
		const sectors = [sector('sec_a', true), sector('sec_b', true), sector('sec_c', false)];
		const r = ForceSummary.filter(h, 'xenon', sectors, 'all', 'sec_b');
		expect(r.forces.ships.map((s) => s.id)).toEqual(['[0x2]']);
		expect(r.forces.stations.map((s) => s.id)).toEqual(['S2']);
		expect(r.forces.jobs.length).toBe(1);
		expect(r.hidden).toBe(0);
		const d = ForceSummary.filter(h, 'xenon', sectors, 'discovered', 'sec_a');
		expect(d.forces.ships.map((s) => s.id)).toEqual(['[0x1]']);
		expect(d.hidden).toBe(0);
		expect(ForceSummary.filter(h, 'xenon', sectors, 'discovered', 'sec_c').hidden).toBe(2);
	});

	it('counts fleets as commanders with at least one listed subordinate, stations included', () => {
		const h: SaveForces = {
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
		const h: SaveForces = {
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

	it('is all zero for a save without forces', () => {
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
