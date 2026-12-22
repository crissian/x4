import { describe, expect, it } from 'vitest';
import { StationModule } from '../../shared/services/model/model';
import { LayoutSearch } from './layout-search';

const hullParts = { name: 'Hull Part Production', product: [{ name: 'Hull Parts' }] } as StationModule;
const microchips = { name: 'Microchip Production', product: [{ name: 'Microchips' }] } as StationModule;

describe('LayoutSearch', () => {
	it('matches every layout when the text is blank', () => {
		expect(LayoutSearch.matcher('  ')('Food', [])).toBe(true);
	});

	it('matches the layout name ignoring case', () => {
		const matches = LayoutSearch.matcher('hatikvah');
		expect(matches('Hatikvah - food & medical', [])).toBe(true);
		expect(matches('Warf - Food', [])).toBe(false);
	});

	it('matches the name of a module in the layout', () => {
		const matches = LayoutSearch.matcher('part production');
		expect(matches('Warf 10x10', [hullParts])).toBe(true);
		expect(matches('Warf 10x10', [microchips])).toBe(false);
	});

	it('matches the name of a ware a module makes', () => {
		expect(LayoutSearch.matcher('hull parts')('Warf 10x10', [hullParts])).toBe(true);
	});

	it('needs every word, each from the name or a module', () => {
		const matches = LayoutSearch.matcher('warf microchip');
		expect(matches('Warf - Micro', [microchips])).toBe(true);
		expect(matches('Hatikvah - Micro', [microchips])).toBe(false);
	});
});
