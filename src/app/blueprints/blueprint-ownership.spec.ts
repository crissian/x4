import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SavegameStore } from '../savegame/savegame-store';
import { BlueprintOwnership } from './blueprint-ownership';

const HULL_PARTS = 'module_gen_prod_hullparts_01';
const HABITAT = 'module_arg_hab_m_01';

describe('BlueprintOwnership', () => {
	function setup(data?: Record<string, unknown>) {
		const active = signal(data ? { id: 'x', data } : null);
		TestBed.configureTestingModule({ providers: [{ provide: SavegameStore, useValue: { active } }] });
		return TestBed.inject(BlueprintOwnership);
	}

	it('misses the blueprints the save does not list', () => {
		const ownership = setup({ blueprints: [HULL_PARTS] });
		expect(ownership.isMissing(HULL_PARTS)).toBe(false);
		expect(ownership.isMissing(HABITAT)).toBe(true);
	});

	it('misses nothing without a save or for a save read before its blueprints were', () => {
		expect(setup().isMissing(HABITAT)).toBe(false);
		TestBed.resetTestingModule();
		expect(setup({}).isMissing(HABITAT)).toBe(false);
	});

	it('leaves out what the player can never own, and an empty id', () => {
		const ownership = setup({ blueprints: [] });
		expect(ownership.isMissing('module_xen_prod_energycells_01')).toBe(false);
		expect(ownership.isMissing('')).toBe(false);
	});
});
