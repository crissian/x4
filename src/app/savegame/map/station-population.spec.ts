import { describe, expect, it } from 'vitest';
import { StationPopulation } from './station-population';

describe('StationPopulation', () => {
	const capacity = (id: string) => ({ hab_arg_l_01: 1000, hab_tel_s_01: 250 })[id] ?? 0;

	it('counts the workers of every race and the room of every habitat module', () => {
		const station = {
			modules: ['prod_ec', 'hab_arg_l_01', 'hab_tel_s_01'],
			moduleCounts: [4, 2],
			workforce: { argon: 1500, teladi: 120 },
		};
		expect(StationPopulation.of(station, capacity)).toEqual({ population: 1620, capacity: 2250 });
	});

	it('is zero for a station without habitats or workers', () => {
		expect(StationPopulation.of({ modules: ['prod_ec'] }, capacity)).toEqual({ population: 0, capacity: 0 });
	});
});
