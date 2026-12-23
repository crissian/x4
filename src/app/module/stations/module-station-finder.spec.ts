import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LazyValue } from '../../core/lazy-value';
import type { SaveStation } from '../../savegame/map/save-map-model';
import { SavegameStore } from '../../savegame/savegame-store';
import { ModuleService } from '../../shared/services/module.service';
import { ModuleStationFinder } from './module-station-finder';

const ARGON_PRIME = 'cluster_14_sector001';
const THE_REACH = 'cluster_07_sector001';
const HULL_PARTS = 'module_gen_prod_hullparts_01';
/** the macro id a save names the module with */
const HULL_PARTS_SAVED = 'prod_gen_hullparts';

describe('ModuleStationFinder', () => {
	function station(code: string, changes: Partial<SaveStation> = {}): SaveStation {
		return {
			code,
			macro: 'station',
			owner: 'argon',
			sector: ARGON_PRIME,
			x: 0,
			z: 0,
			known: true,
			name: code,
			modules: [HULL_PARTS_SAVED],
			...changes,
		};
	}

	async function setup(stations?: SaveStation[]) {
		localStorage.removeItem('ship-sellers-from');
		localStorage.removeItem('module-stations');
		const sectors = [ARGON_PRIME, THE_REACH].map((id) => ({ id, owner: 'argon', contested: false, known: true }));
		const map = { sectors, stations, playerShips: {}, wrecks: {} };
		const active = signal(stations ? { id: 'x', data: { map } } : null);
		TestBed.configureTestingModule({
			providers: [ModuleStationFinder, { provide: SavegameStore, useValue: { active } }],
		});
		const finder = TestBed.inject(ModuleStationFinder);
		finder.connect(signal(TestBed.inject(ModuleService).getEntity(HULL_PARTS)));
		TestBed.tick();
		await LazyValue.settled();
		return finder;
	}

	it('lists the stations holding the module, with how many each has', async () => {
		const finder = await setup([
			station('ONE'),
			station('THREE', { modules: ['other', HULL_PARTS_SAVED], moduleCounts: [1, 3] }),
			station('NONE', { modules: ['other'] }),
		]);
		expect(finder.rows()!.map((x) => [x.id, x.count])).toEqual([
			['ONE', 1],
			['THREE', 3],
		]);
		expect(finder.rows()![0]).toMatchObject({ name: 'ONE', sectorId: ARGON_PRIME });
		expect(finder.rows()![0].faction?.name).toBe('Argon Federation');
	});

	it("leaves out the player's stations, wrecks and construction sites", async () => {
		const finder = await setup([
			station('MINE', { owner: 'player' }),
			station('WRECK', { state: 'wreck' }),
			station('SITE', { state: 'construction' }),
		]);
		expect(finder.rows()).toEqual([]);
	});

	it('hides and counts undiscovered stations until asked for', async () => {
		const finder = await setup([station('SEEN'), station('HIDDEN', { known: false })]);
		expect(finder.rows()!.map((x) => x.id)).toEqual(['SEEN']);
		expect(finder.undiscovered()).toBe(1);
		finder.model.set({ undiscovered: true });
		expect(finder.rows()!.map((x) => x.id)).toEqual(['HIDDEN', 'SEEN']);
	});

	it('sorts by travel time from the picked sector', async () => {
		const finder = await setup([station('A'), station('B', { sector: THE_REACH })]);
		expect(finder.rows()!.map((x) => x.id)).toEqual(['A', 'B']);
		finder.origin.model.set({ from: 'The Reach' });
		expect(finder.rows()!.map((x) => [x.id, x.jumps])).toEqual([
			['B', 0],
			['A', 1],
		]);
	});

	it('has no rows without a save', async () => {
		const finder = await setup();
		expect(finder.status()).toBe('none');
		expect(finder.rows()).toBeNull();
	});
});
