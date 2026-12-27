import { describe, expect, it } from 'vitest';
import { StationStalls } from './station-stalls';

describe('StationStalls', () => {
	it('sums the waiting lines per ware, most lines first, then the longest wait', () => {
		expect(
			StationStalls.byWare({
				stalled: [
					{ missing: { ore: 500, water: 300 } },
					{ missing: { ore: 400 } },
					{ missing: { spices: 100 } },
				],
			})
		).toEqual([
			{ ware: 'ore', lines: 2, since: 400 },
			{ ware: 'spices', lines: 1, since: 100 },
			{ ware: 'water', lines: 1, since: 300 },
		]);
	});

	it('has none for a station without stalled lines, as in saves read before', () => {
		expect(StationStalls.byWare({})).toEqual([]);
	});
});
