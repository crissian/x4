import { describe, expect, it } from 'vitest';
import type { SaveForceStation } from '../savegame/forces/save-forces-model';
import type { SaveStation } from '../savegame/map/save-map-model';
import { ForceStations } from './force-stations';
import { lookups } from './force-test-lookups';

const own = (code: string, extra: Partial<SaveForceStation> = {}): SaveForceStation => ({
	id: `[id-${code}]`,
	code,
	faction: 'xenon',
	macro: 'xen_station',
	sector: 'sec_a',
	known: true,
	wreck: false,
	stock: {},
	builds: [],
	...extra,
});

const mapStation = (code: string, extra: Partial<SaveStation> = {}): SaveStation => ({
	code,
	macro: 'xen_station',
	owner: 'xenon',
	sector: 'sec_a',
	x: 0,
	z: 0,
	known: true,
	modules: [],
	...extra,
});

describe('ForceStations', () => {
	it('joins stock to the map station and lists the bought wares it lacks with 0', () => {
		const rows = ForceStations.rows(
			[own('DEF-1', { stock: { ore: 10 } })],
			[
				mapStation('DEF-1', {
					offers: [
						{ ware: 'ore', sell: false, price: 1, amount: 5 },
						{ ware: 'silicon', sell: false, price: 1, amount: 5 },
						{ ware: 'energy', sell: true, price: 1, amount: 5 },
					],
				}),
			],
			lookups
		);
		expect(rows[0].id).toBe('[id-DEF-1]');
		expect(rows[0].stock).toEqual([
			{ ware: 'ore', name: 'name:ore', amount: 10 },
			{ ware: 'silicon', name: 'name:silicon', amount: 0 },
		]);
	});

	it('counts the population of the map station and the room of its habitats', () => {
		const rows = ForceStations.rows(
			[own('HAB-1'), own('NOHAB-1')],
			[
				mapStation('HAB-1', {
					modules: ['hab_s', 'dock'],
					moduleCounts: [3],
					workforce: { argon: 500, boron: 90 },
				}),
			],
			lookups
		);
		const of = (code: string) => rows.find((x) => x.code === code)!;
		expect([of('HAB-1').population, of('HAB-1').capacity]).toEqual([590, 750]);
		expect([of('NOHAB-1').population, of('NOHAB-1').capacity]).toEqual([0, 0]);
	});

	it('gives an empty stock for a station that holds and buys nothing', () => {
		const rows = ForceStations.rows([own('DEF-1')], [mapStation('DEF-1')], lookups);
		expect(rows[0].stock).toEqual([]);
	});

	it('lists shipyards first and leaves wrecks out', () => {
		const rows = ForceStations.rows(
			[
				own('DEF-2'),
				own('SY-1', { sector: 'sec_b' }),
				own('DEF-3', { wreck: true }),
				own('SY-0', { sector: 'sec_b' }),
			],
			[mapStation('DEF-2'), mapStation('SY-1'), mapStation('DEF-3'), mapStation('SY-0')],
			lookups
		);
		expect(rows.map((r) => r.code)).toEqual(['SY-0', 'SY-1', 'DEF-2']);
	});

	it('counts queued builds by ship with how many wait and which wares they lack', () => {
		const rows = ForceStations.rows(
			[
				own('SY-1', {
					builds: [
						{ macro: 'a', state: 'building', missing: [] },
						{ macro: 'a', state: 'waiting', missing: ['ore', 'energy'] },
						{ macro: 'a', missing: ['ore'] },
						{ macro: 'b', state: 'waiting', missing: [] },
					],
				}),
			],
			[mapStation('SY-1')],
			lookups
		);
		expect(rows[0].builds).toEqual([
			{ name: 'name:a', count: 3, waiting: 1, missing: ['name:energy', 'name:ore'] },
			{ name: 'name:b', count: 1, waiting: 1, missing: [] },
		]);
	});

	it('sorts jobs by waiting ships, most first', () => {
		const rows = ForceStations.jobs(
			[
				{ id: 'j1', faction: 'xenon', waiting: 1 },
				{ id: 'j2', faction: 'xenon', waiting: 5, ship: 'xen_s' },
			],
			lookups
		);
		expect(rows).toEqual([
			{ id: 'j2', name: 'name:j2', ship: 'name:xen_s', waiting: 5 },
			{ id: 'j1', name: 'name:j1', ship: undefined, waiting: 1 },
		]);
	});
});
