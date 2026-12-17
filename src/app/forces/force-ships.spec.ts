import { describe, expect, it } from 'vitest';
import type { SaveForceShip } from '../savegame/forces/save-forces-model';
import type { ForceStationRow } from './faction-forces-model';
import { ForceShips } from './force-ships';
import { lookups } from './force-test-lookups';

const ship = (id: string, extra: Partial<SaveForceShip> = {}): SaveForceShip => ({
	id,
	code: 'ABC-123',
	faction: 'xenon',
	macro: 'xen_s',
	size: 0,
	sector: 'sec_a',
	...extra,
});

const stationRow = (id: string, extra: Partial<ForceStationRow> = {}): ForceStationRow => ({
	id,
	code: 'DEF-1',
	name: 'name:DEF-1',
	type: 'defence',
	sector: 'sec_a',
	sectorName: 'name:sec_a',
	stock: [],
	builds: [],
	population: 0,
	capacity: 0,
	...extra,
});

describe('ForceShips', () => {
	it('names a ship by the name the player gave it, else by its model', () => {
		const rows = ForceShips.rows([ship('[0x1]', { name: 'Scout One' }), ship('[0x2]')], lookups);
		expect(rows.map((x) => x.name)).toEqual(['Scout One', 'name:xen_s']);
	});

	it('names the order: the queued one, else the default one', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x1]', { order: 'Attack', defaultOrder: 'Patrol' }),
				ship('[0x2]', { defaultOrder: 'Patrol' }),
				ship('[0x3]'),
			],
			lookups
		);
		expect(rows.map((r) => r.order)).toEqual(['name:Attack', 'name:Patrol', '']);
		expect(rows[0].name).toBe('name:xen_s');
		expect(rows[0].sectorName).toBe('name:sec_a');
	});

	it('groups a fleet: the commander first, then its subordinates by depth', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x4]', { commander: '[0x2]' }),
				ship('[0x3]', { commander: '[0x1]' }),
				ship('[0x2]', { commander: '[0x1]' }),
				ship('[0x1]'),
			],
			lookups
		);
		const groups = ForceShips.group(rows, 'fleet', []);
		expect(groups.length).toBe(1);
		expect(groups[0].rows.map((r) => r.id)).toEqual(['[0x1]', '[0x2]', '[0x4]', '[0x3]']);
		expect(groups[0].rows.map((r) => r.depth)).toEqual([0, 1, 2, 1]);
		expect([groups[0].label, groups[0].sector]).toEqual(['name:xen_s (ABC-123)', 'sec_a']);
	});

	it('puts station-commanded ships under the station', () => {
		const rows = ForceShips.rows([ship('[0x1]', { commander: '[0x50]' })], lookups);
		const groups = ForceShips.group(rows, 'fleet', [
			stationRow('[0x50]', { name: 'Hub', sector: 'sec_b', sectorName: 'name:sec_b' }),
		]);
		expect(groups.length).toBe(1);
		expect(groups[0].label).toBe('Hub (DEF-1)');
		expect(groups[0].sector).toBe('sec_b');
		expect(groups[0].rows.map((r) => r.id)).toEqual(['[0x1]']);
	});

	it('puts ships whose commander is missing under "Unknown commander", never dropping them', () => {
		const rows = ForceShips.rows([ship('[0x1]', { commander: '[0x99]' })], lookups);
		const groups = ForceShips.group(rows, 'fleet', []);
		expect(groups.map((g) => g.label)).toEqual(['Unknown commander']);
		expect(groups[0].rows.length).toBe(1);
	});

	it('puts lone ships under "No fleet", last', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x1]'),
				ship('[0x2]', { commander: '[0x3]' }),
				ship('[0x3]'),
				ship('[0x4]', { commander: '[0x99]' }),
			],
			lookups
		);
		const groups = ForceShips.group(rows, 'fleet', []);
		expect(groups.map((g) => g.label)).toEqual(['name:xen_s (ABC-123)', 'Unknown commander', 'No fleet']);
		expect(groups[2].rows.map((r) => r.id)).toEqual(['[0x1]']);
	});

	it('groups by sector by sector name, largest ships first', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x1]', { sector: 'sec_b', size: 3 }),
				ship('[0x2]', { sector: 'sec_a', size: 0 }),
				ship('[0x3]', { sector: 'sec_a', size: 2 }),
			],
			lookups
		);
		const groups = ForceShips.group(rows, 'sector', []);
		expect(groups.map((g) => g.label)).toEqual(['name:sec_a', 'name:sec_b']);
		expect(groups[0].sector).toBe('sec_a');
		expect(groups[0].rows.map((r) => r.id)).toEqual(['[0x3]', '[0x2]']);
	});

	it('groups by order, the largest group first', () => {
		const rows = ForceShips.rows(
			[ship('[0x1]', { order: 'A' }), ship('[0x2]', { order: 'B' }), ship('[0x3]', { order: 'B' })],
			lookups
		);
		const groups = ForceShips.group(rows, 'order', []);
		expect(groups.map((g) => [g.label, g.rows.length])).toEqual([
			['name:B', 2],
			['name:A', 1],
		]);
	});

	it('keeps every ship of a commander cycle once, under "Unknown commander"', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x1]', { commander: '[0x2]' }),
				ship('[0x2]', { commander: '[0x1]' }),
				ship('[0x3]', { commander: '[0x1]' }),
			],
			lookups
		);
		const groups = ForceShips.group(rows, 'fleet', []);
		expect(groups.map((g) => g.label)).toEqual(['Unknown commander']);
		expect(groups[0].rows.map((r) => r.id).sort()).toEqual(['[0x1]', '[0x2]', '[0x3]']);
	});

	it('lets a station head its group, with the subordinates of its ships below them', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x1]', { commander: '[0x50]' }),
				ship('[0x2]', { commander: '[0x1]' }),
				ship('[0x3]', { commander: '[0x1]' }),
			],
			lookups
		);
		const groups = ForceShips.group(rows, 'fleet', [stationRow('[0x50]', { name: 'SY' })]);
		expect(groups.length).toBe(1);
		expect(groups[0].label).toBe('SY (DEF-1)');
		expect(groups[0].rows.map((r) => r.depth)).toEqual([0, 1, 1]);
	});

	it('names a fleet by the commander alone when it has no code', () => {
		const rows = ForceShips.rows([ship('[0x1]', { code: '' }), ship('[0x2]', { commander: '[0x1]' })], lookups);
		expect(ForceShips.group(rows, 'fleet', [])[0].label).toBe('name:xen_s');
	});

	describe('flatten', () => {
		const rows = ForceShips.rows(
			[
				ship('[0x1]', { sector: 'sec_b', order: 'A' }),
				ship('[0x2]', { sector: 'sec_a', order: 'B' }),
				ship('[0x3]', { sector: 'sec_a', order: 'B', size: 2 }),
				ship('[0x4]', { sector: 'sec_a', commander: '[0x1]', order: 'B' }),
			],
			lookups
		);

		it('keeps the sector and order group order, without a fleet label', () => {
			for (const by of ['sector', 'order'] as const) {
				const groups = ForceShips.group(rows, by, []);
				const flat = ForceShips.flatten(groups, by);
				expect(flat.map((r) => r.id)).toEqual(groups.flatMap((g) => g.rows.map((r) => r.id)));
				expect(flat.every((r) => r.fleet === undefined)).toBe(true);
			}
		});

		it('lists a fleet with its commander first and each row naming the fleet', () => {
			const flat = ForceShips.flatten(ForceShips.group(rows, 'fleet', []), 'fleet');
			expect(flat.map((r) => [r.id, r.depth, r.fleet])).toEqual([
				['[0x1]', 0, 'name:xen_s (ABC-123)'],
				['[0x4]', 1, 'name:xen_s (ABC-123)'],
				['[0x2]', 0, 'No fleet'],
				['[0x3]', 0, 'No fleet'],
			]);
		});
	});
});
