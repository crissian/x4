import { ForceStrength } from './force-strength';
import { SaveForces, SaveForceShip, SaveForceStation } from './save-forces-model';

function ship(sector: string, size: number, faction = 'xenon'): SaveForceShip {
	return { id: `s-${sector}-${size}`, code: 'AAA-111', faction, macro: 'm', size, sector };
}

function station(sector: string, wreck = false, faction = 'xenon'): SaveForceStation {
	return {
		id: `st-${sector}`,
		code: 'BBB-222',
		faction,
		macro: 'm',
		sector,
		known: true,
		wreck,
		stock: {},
		builds: [],
	};
}

describe('ForceStrength', () => {
	it('weighs ships by size', () => {
		const map = ForceStrength.bySector([ship('a', 0), ship('a', 1), ship('a', 2), ship('a', 3)], []);
		expect(map.get('a')).toEqual({ strength: 44, ships: [1, 1, 1, 1], stations: 0 });
	});

	it('counts stations but does not weigh them', () => {
		const map = ForceStrength.bySector([], [station('b')]);
		expect(map.get('b')).toEqual({ strength: 0, ships: [0, 0, 0, 0], stations: 1 });
	});

	it('skips wrecked stations', () => {
		expect(ForceStrength.bySector([], [station('b', true)]).size).toBe(0);
	});

	it('keeps sectors apart', () => {
		const map = ForceStrength.bySector([ship('a', 0), ship('a', 0), ship('b', 3)], []);
		expect(map.get('a')?.strength).toBe(2);
		expect(map.get('b')?.strength).toBe(30);
	});

	it('ignores a size outside 0..3', () => {
		expect(ForceStrength.bySector([ship('a', 4)], []).size).toBe(0);
	});

	it('lists the factions present', () => {
		const forces: SaveForces = {
			ships: [ship('a', 0, 'xenon')],
			stations: [station('b', false, 'khaak')],
			jobs: [{ id: 'j', faction: 'xenon', waiting: 0 }],
		};
		expect(ForceStrength.factions(forces)).toEqual(['khaak', 'xenon']);
	});
});
