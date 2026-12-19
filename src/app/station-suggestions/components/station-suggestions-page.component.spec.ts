import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveMap, SaveStation } from '../../savegame/map/save-map-model';
import { SavegameStore } from '../../savegame/savegame-store';
import StationCalculatorComponent from '../../station/components/station-calculator.component';
import { StationSuggestionsStore } from '../station-suggestions-store';
import StationSuggestionsPageComponent from './station-suggestions-page.component';

const ARGON_PRIME = 'cluster_14_sector001';
const SECOND_CONTACT = 'cluster_13_sector001';

describe('StationSuggestionsPageComponent', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe = vi.fn();
				disconnect = vi.fn();
			}
		);
	});
	afterEach(() => vi.unstubAllGlobals());

	const station = (code: string, sector: string, modules: string[], counts: number[]) =>
		({
			code,
			macro: 'station_gen_factory_01',
			owner: 'argon',
			sector,
			x: 0,
			z: 0,
			known: true,
			modules,
			moduleCounts: counts,
		}) satisfies SaveStation;
	const MAP: SaveMap = {
		sectors: [ARGON_PRIME, SECOND_CONTACT].map((id) => ({ id, owner: 'argon', contested: false, known: true })),
		stations: [station('HULL', ARGON_PRIME, ['prod_gen_hullparts'], [400])],
		playerShips: {},
		wrecks: {},
	};

	async function setup(url = '/station-suggestions', map: SaveMap | null = MAP) {
		const active = signal(
			map && { id: 'x', schemaVersion: 4, info: { saveName: 'Save 5', gameTime: 7380 }, data: { map } }
		);
		TestBed.configureTestingModule({
			providers: [
				provideRouter([{ path: 'station-suggestions', component: StationSuggestionsPageComponent }]),
				{
					provide: SavegameStore,
					useValue: { active, activeId: signal(map ? 'x' : null), status: () => 'ok' },
				},
			],
		});
		const harness = await RouterTestingHarness.create();
		await harness.navigateByUrl(url, StationSuggestionsPageComponent);
		const settle = async () => {
			await harness.fixture.whenStable();
			TestBed.tick();
			await harness.fixture.whenStable();
			harness.detectChanges();
		};
		await settle();
		const element = harness.routeNativeElement!;
		const store = harness.routeDebugElement!.injector.get(StationSuggestionsStore);
		return { element, store, settle, router: TestBed.inject(Router) };
	}

	it('explains the page without a save', async () => {
		const { element } = await setup('/station-suggestions', null);
		expect(element.querySelector('a[href="/saves"]')).not.toBeNull();
	});

	it('lists where to build, with the ware, sector, Cr/h and room shown', async () => {
		const { element, store } = await setup();
		const rows = store.rows();
		expect(rows.map((x) => x.ware)).toContain('energycells');
		expect(rows[0].sector).toBe(ARGON_PRIME);
		// energy cells also go into ship and station building, so they are marked like the building-only wares
		const cells = rows.find((x) => x.ware === 'energycells')!;
		expect(cells.building).toBe(true);
		expect(cells.name.endsWith('*')).toBe(true);
		const headers = [...element.querySelectorAll('th')].map((x) => x.textContent?.trim() ?? '');
		expect(headers.some((x) => x.includes('Expected Cr/h'))).toBe(true);
		expect(headers.some((x) => x.includes('Modules to build'))).toBe(true);
		// a plain whole number: the old "~231" read like a negative number
		const modules = headers.findIndex((x) => x.includes('Modules to build'));
		const cell = element.querySelectorAll('app-data-grid tbody tr')[0].querySelectorAll('td')[modules];
		expect(cell.textContent?.trim()).toBe(String(rows[0].modules));
		expect(cell.getAttribute('title')).toContain('rounded down');
		expect(headers.some((x) => x.includes('Absorbable'))).toBe(false);
		expect(element.querySelector('[data-detail]')?.textContent).toContain('Cr/h');
		expect(element.querySelector('[data-detail]')?.textContent).toContain('Modules to build:');
	});

	it('keeps the filters and the pick in the URL', async () => {
		const { store, settle, router } = await setup('/station-suggestions?ware=energycells&jumps=2');
		expect(store.model().ware).toBe('energycells');
		expect(store.options().jumps).toBe(2);
		expect(store.rows().every((x) => x.ware === 'energycells')).toBe(true);
		store.select(store.rows()[0]);
		await settle();
		expect(router.url).toContain(`pick=energycells~${ARGON_PRIME}`);
	});

	it('ranks the wares of a sector picked on the map', async () => {
		const { store, settle, router } = await setup();
		store.showSector(SECOND_CONTACT);
		await settle();
		expect(store.here()).toBe(true);
		expect(router.url).toContain(`sector=${SECOND_CONTACT}`);
		expect(router.url).toContain('mode=here');
		expect(store.rows().every((x) => x.sector === SECOND_CONTACT)).toBe(true);
	});

	it('drops a ware no factory is suggested for, and a stale pick, from the URL', async () => {
		const { store, router } = await setup('/station-suggestions?ware=ore&pick=nothing');
		expect(store.model().ware).toBe('');
		expect(router.url).not.toContain('ware=');
		expect(router.url).not.toContain('pick=');
	});

	it('keeps a pick from the URL that is in the table', async () => {
		const { store, router, settle } = await setup('/station-suggestions?loop=open');
		const key = store.rows().at(-1)!.key;
		await router.navigateByUrl(`/station-suggestions?loop=open&pick=${encodeURIComponent(key)}`);
		await settle();
		expect(store.selected()!.key).toBe(key);
		expect(router.url).toContain('pick=');
	});

	it('keeps the pick while a sector name is typed', async () => {
		const { store, settle, router } = await setup();
		store.showSector(SECOND_CONTACT);
		await settle();
		const row = store.rows().at(-1)!;
		store.select(row);
		await settle();
		const name = store.sectorName(SECOND_CONTACT);
		store.model.update((x) => ({ ...x, sector: name.slice(0, 3) }));
		await settle();
		expect(router.url).toContain('pick=');
		store.model.update((x) => ({ ...x, sector: name }));
		await settle();
		expect(store.selected()!.key).toBe(row.key);
	});

	it('asks for a sector in what to build here', async () => {
		const { element } = await setup('/station-suggestions?mode=here');
		expect(element.querySelector('[data-pick-sector]')).not.toBeNull();
	});

	it('shows the closed-loop station of the pick by default, with a calculator link', async () => {
		const { element, store } = await setup();
		expect(store.closed()).toBe(true);
		const chain = store.chain()!;
		expect(chain.modules[0].count).toBe(store.selected()!.modules);
		expect(element.querySelectorAll('[data-chain-modules] li').length).toBe(chain.modules.length);
		const link = element.querySelector<HTMLAnchorElement>('[data-calculator]')!;
		const l = new URL(link.href).searchParams.get('l')!;
		const rows = StationCalculatorComponent.parseSharedLayout(l);
		expect(rows).toEqual(chain.modules);
		// the calculator opens at the sunlight the chain was sized for
		expect(Number(new URL(link.href).searchParams.get('sun'))).toBe(Math.round(store.chainSunlight() * 100));
		expect(element.querySelectorAll('[data-marker]').length).toBeGreaterThan(0);
	});

	it('ranks by the payback picked in the URL, the fastest first, with the miners priced', async () => {
		const { store, element } = await setup('/station-suggestions?rank=payback');
		expect(store.options().rank).toBe('payback');
		expect(element.querySelector<HTMLInputElement>('#suggest-rank-payback')!.checked).toBe(true);
		const paybacks = store.rows().map((x) => x.payback);
		expect(paybacks.length).toBeGreaterThan(0);
		expect(paybacks).toEqual([...paybacks].sort((a, b) => a - b));
	});

	it('lists the rows in ranking order, by score, when buying inputs', async () => {
		const { store, element } = await setup('/station-suggestions?loop=open');
		expect(store.closed()).toBe(false);
		const values = store.rows().map((x) => x.score);
		expect(values).toEqual([...values].sort((a, b) => b - a));
		expect(element.querySelector('[data-chain]')).toBeNull();
	});

	it('shows the wrecks a scrap processor salvages, and that tugs bring them', async () => {
		// recyclers use 9000 Scrap Metal an hour: one Scrap Processor's worth, fed by big wrecks in Argon Prime
		const map: SaveMap = {
			...MAP,
			stations: [station('REC', ARGON_PRIME, ['prod_gen_scrap_recycler'], [4])],
			wrecks: { [ARGON_PRIME]: { argon: [0, 0, 0, 2, 4] } },
		};
		const { element, store } = await setup('/station-suggestions?ware=scrapmetal', map);
		expect(store.selected()?.salvage[0]).toMatchObject({ ware: 'rawscrap', wrecks: 6 });
		const text = (selector: string) => element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
		expect(text('[data-salvage]')).toMatch(
			/^6 wrecks within reach give about [\d,]+ Raw Scrap: enough for [\d.]+ h of this station, which pays it back\. Wrecks run out/
		);
		expect(text('[data-chain-salvaged]')).toMatch(
			/^Salvaged by your tugs, which are not counted: ?Raw Scrap 9,000\/h$/
		);
		expect(element.querySelector('[data-chain-mined]')).toBeNull();
	});
});
