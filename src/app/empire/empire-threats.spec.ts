import { describe, expect, it } from 'vitest';
import { SectorGraph } from '../economy/sector-graph';
import type { SaveForceShip } from '../savegame/forces/save-forces-model';
import type { Sector } from '../shared/services/model/model';
import type { EmpireStationRow } from './empire-model';
import { EmpireThreatInput, EmpireThreats } from './empire-threats';

/** home – near – far, in a line */
const LINKS: Record<string, string[]> = { home: ['near'], near: ['home', 'far'], far: ['near'] };
const graph = new SectorGraph(
	Object.entries(LINKS).map(
		([id, to]) => ({ id, name: id, gates: to.map((sector) => ({ sector, type: 'gate' })) }) as unknown as Sector
	)
);

function ship(sector: string, size: number, faction = 'xenon', extra: Partial<SaveForceShip> = {}): SaveForceShip {
	return { id: `${sector}${size}${faction}`, code: 'AAA-111', faction, macro: 'fighter', size, sector, ...extra };
}

function station(name: string, sector: string, state?: string): EmpireStationRow {
	return { name, sector, state } as EmpireStationRow;
}

function build(ships: SaveForceShip[], extra: Partial<EmpireThreatInput> = {}) {
	return EmpireThreats.build({
		ships,
		stations: [station('Alpha', 'home')],
		graph,
		isHostile: (x) => x === 'xenon' || x === 'khaak',
		isWarship: (x) => x !== 'miner',
		isShown: () => true,
		faction: (id) => ({ id, name: id }),
		sectorName: (id) => id,
		orderName: (id) => id,
		...extra,
	});
}

describe('EmpireThreats', () => {
	it('lists the hostile ships in and next to the station sectors, the strongest first', () => {
		const rows = build([ship('home', 0), ship('near', 3), ship('near', 1), ship('far', 3)]);
		expect(rows.map((x) => [x.sector, x.jumps, x.strength, x.ships, x.shipTotal])).toEqual([
			['near', 1, 33, [0, 1, 0, 1], 2],
			['home', 0, 1, [1, 0, 0, 0], 1],
		]);
	});

	it('leaves out factions that are not hostile, ships that do not fight and sectors that are not shown', () => {
		const ships = [ship('home', 3, 'argon'), ship('home', 1, 'xenon', { macro: 'miner' }), ship('near', 0)];
		expect(build(ships).map((x) => x.sector)).toEqual(['near']);
		expect(build(ships, { isShown: (x) => x !== 'near' })).toEqual([]);
	});

	it('keeps the factions in a sector apart', () => {
		const rows = build([ship('home', 0), ship('home', 1, 'khaak')]);
		expect(rows.map((x) => x.id)).toEqual(['khaak|home', 'xenon|home']);
	});

	it('names the stations within reach, the nearest first, without wrecks', () => {
		const stations = [
			station('Alpha', 'home'),
			station('Beta', 'near'),
			station('Gone', 'near', 'wreck'),
			station('Site', 'near', 'construction'),
		];
		const [row] = build([ship('near', 0)], { stations });
		expect(row.stations.map((x) => [x.name, x.jumps])).toEqual([
			['Beta', 0],
			['Site', 0],
			['Alpha', 1],
		]);
		expect(row.jumps).toBe(0);
	});

	it('counts what the ships do, with the default order when none runs', () => {
		const [row] = build([
			ship('home', 0, 'xenon', { order: 'Attack', defaultOrder: 'Patrol' }),
			ship('home', 0, 'xenon', { defaultOrder: 'Patrol' }),
			ship('home', 1, 'xenon', { defaultOrder: 'Patrol' }),
			ship('home', 1),
		]);
		expect(row.orders).toEqual([
			{ name: 'Patrol', count: 2 },
			{ name: 'Attack', count: 1 },
		]);
	});
});
