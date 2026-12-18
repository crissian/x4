import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LazyValue } from '../core/lazy-value';
import { afterEach, describe, expect, it } from 'vitest';
import { SavegameStore, type SavegameStatus } from '../savegame/savegame-store';
import { FORCE_STRENGTH_WEIGHTS } from '../savegame/forces/force-strength';
import MapComponent from './map.component';
import { MapStations } from './map-stations';
import { MapStore } from './map-store';
import { MapSaveLayer } from './save/map-save-layer';

describe('MapComponent', () => {
	afterEach(() => localStorage.removeItem('map-legend-open'));

	async function setup() {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(MapComponent);
		await fixture.whenStable();
		const element: HTMLElement = fixture.nativeElement;
		const set = async (selector: string, value: string) => {
			const control = element.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
			control.value = value;
			control.dispatchEvent(new Event('input'));
			control.dispatchEvent(new Event('change'));
			await fixture.whenStable();
		};
		/** types into a searchable select and picks the match with Enter */
		const pick = async (selector: string, value: string) => {
			const control = element.querySelector<HTMLInputElement>(selector)!;
			control.dispatchEvent(new FocusEvent('focus'));
			await set(selector, value);
			control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
			await fixture.whenStable();
		};
		return { fixture, element, set, pick };
	}

	it('opens the Stations tab showing one owner for ?owner=', async () => {
		const { fixture } = await setup();
		fixture.componentRef.setInput('owner', 'player');
		await fixture.whenStable();
		expect(fixture.debugElement.injector.get(MapStore).tab()).toBe('stations');
		expect(fixture.debugElement.injector.get(MapStations).stationsModel().owner).toBe('player');
	});

	it('renders the sectors', async () => {
		const { element } = await setup();
		expect(element.querySelectorAll('polygon').length).toBeGreaterThan(50);
	});

	it('plans a route from the panel fields', async () => {
		const { element, pick } = await setup();
		await pick('input[placeholder="From sector..."]', 'Grand Exchange I');
		await pick('input[placeholder="To sector..."]', 'Argon Prime');
		expect(element.querySelector('app-map-route-panel ol')?.children.length).toBeGreaterThan(1);
		expect(element.querySelector('polyline')).toBeTruthy();

		await pick('app-map-route-panel input[placeholder="Custom travel speed"]', 'Behemoth Vanguard');
		const speed = element.querySelector<HTMLInputElement>('app-map-route-panel input[type=number]')!;
		expect(speed.disabled).toBe(true);
		expect(speed.value).not.toBe('3000');
	});

	it('opens the legend on the first visit', async () => {
		localStorage.removeItem('map-legend-open');
		const { element } = await setup();
		expect(element.querySelector('app-map-legend button')?.textContent?.trim()).toBe('Hide');
	});

	it('remembers whether the legend is open', async () => {
		localStorage.setItem('map-legend-open', 'false');
		const { fixture, element } = await setup();
		const toggle = () => element.querySelector<HTMLButtonElement>('app-map-legend button')!;
		expect(toggle().textContent?.trim()).toBe('Legend');

		toggle().click();
		await fixture.whenStable();
		expect(toggle().textContent?.trim()).toBe('Hide');
		expect(localStorage.getItem('map-legend-open')).toBe('true');
	});

	describe('with a save', () => {
		async function withSave(data: object | null, status: SavegameStatus = 'ok') {
			localStorage.removeItem('map-discovered-only');
			const store = { active: signal(data && { id: 'x', data }), activeId: signal('x'), status: () => status };
			TestBed.configureTestingModule({
				providers: [provideRouter([]), { provide: SavegameStore, useValue: store }],
			});
			const fixture = TestBed.createComponent(MapComponent);
			await fixture.whenStable();
			await LazyValue.settled();
			await fixture.whenStable();
			return { fixture, element: fixture.nativeElement as HTMLElement };
		}

		it('shows a loading note while the map data is missing', async () => {
			const { element } = await withSave({});
			expect(element.querySelector('[role=status]')?.textContent).toContain('Loading save');
		});

		it('shows a loading note while the active save is read from storage', async () => {
			const { element } = await withSave(null);
			expect(element.querySelector('[role=status]')?.textContent).toContain('Loading save');
		});

		it('asks to reload a save that cannot be updated', async () => {
			const { element } = await withSave({}, 'reload-needed');
			expect(element.querySelector('[role=status]')).toBeNull();
			const link = element.querySelector<HTMLAnchorElement>('a[href="/saves"]');
			expect(link?.textContent).toContain('Reload this save');
		});

		describe('colored by forces', () => {
			const A = 'cluster_01_sector001';
			const ship = (id: string, faction: string, size: number) => ({
				id,
				code: id,
				faction,
				macro: 'm',
				size,
				sector: A,
			});
			const data = {
				map: {
					sectors: [{ id: A, owner: 'argon', contested: false, known: true }],
					stations: [],
					playerShips: {},
				},
				forces: {
					ships: [
						ship('x1', 'xenon', 0),
						ship('x2', 'xenon', 0),
						ship('x3', 'xenon', 3),
						ship('k1', 'khaak', 1),
					],
					stations: [
						{
							id: 'st',
							code: 'ST',
							faction: 'xenon',
							macro: 'm',
							sector: A,
							known: true,
							wreck: false,
							stock: {},
							builds: [],
						},
					],
					jobs: [],
				},
			};
			const options = (select: Element | null) =>
				[...(select?.querySelectorAll('option') ?? [])].map((x) => x.textContent?.trim());
			const colorBy = (element: HTMLElement) => element.querySelector('.card-header select');

			it('offers Forces only while a save is active', async () => {
				const { element } = await setup();
				expect(options(colorBy(element))).not.toContain('Forces');
				TestBed.resetTestingModule();
				const save = await withSave(data);
				expect(options(colorBy(save.element))).toContain('Forces');
			});

			it('lists the factions of the save by name in Forces mode', async () => {
				const { fixture, element } = await withSave(data);
				expect(element.querySelector('select[aria-label="Faction"]')).toBeNull();
				const select = colorBy(element) as HTMLSelectElement;
				select.value = 'forces';
				select.dispatchEvent(new Event('input'));
				select.dispatchEvent(new Event('change'));
				await fixture.whenStable();
				const faction = element.querySelector<HTMLSelectElement>('select[aria-label="Faction"]');
				expect(options(faction)).toEqual(["Kha'ak", 'Xenon']);
				expect(faction?.value).toBe('xenon');

				faction!.value = 'khaak';
				faction!.dispatchEvent(new Event('change'));
				await fixture.whenStable();
				expect(fixture.debugElement.injector.get(MapStore).forcesFaction()).toBe('khaak');
			});

			it('opens in Forces mode with the faction of the query parameters', async () => {
				localStorage.removeItem('map-discovered-only');
				const store = { active: signal({ id: 'x', data }), activeId: signal('x'), status: () => 'ok' };
				TestBed.configureTestingModule({
					providers: [provideRouter([]), { provide: SavegameStore, useValue: store }],
				});
				const fixture = TestBed.createComponent(MapComponent);
				fixture.componentRef.setInput('mode', 'forces');
				fixture.componentRef.setInput('faction', 'khaak');
				await fixture.whenStable();
				await LazyValue.settled();
				await fixture.whenStable();
				const element = fixture.nativeElement as HTMLElement;
				expect((colorBy(element) as HTMLSelectElement).value).toBe('forces');
				expect(element.querySelector<HTMLSelectElement>('select[aria-label="Faction"]')?.value).toBe('khaak');
				expect(fixture.debugElement.injector.get(MapStore).forcesFaction()).toBe('khaak');
			});

			it('opens in Wrecks mode with the wrecks of the query parameters', async () => {
				localStorage.removeItem('map-discovered-only');
				const wrecks = { map: { ...data.map, wrecks: { [A]: { khaak: [0, 2, 0, 0, 0] } } } };
				const store = { active: signal({ id: 'x', data: wrecks }), activeId: signal('x'), status: () => 'ok' };
				TestBed.configureTestingModule({
					providers: [provideRouter([]), { provide: SavegameStore, useValue: store }],
				});
				const fixture = TestBed.createComponent(MapComponent);
				fixture.componentRef.setInput('mode', 'wrecks');
				fixture.componentRef.setInput('wrecks', 'khaak');
				await fixture.whenStable();
				await LazyValue.settled();
				await fixture.whenStable();
				const element = fixture.nativeElement as HTMLElement;
				expect((colorBy(element) as HTMLSelectElement).value).toBe('wrecks');
				expect(element.querySelector<HTMLSelectElement>('select[aria-label="Wrecks"]')?.value).toBe('khaak');
				expect(fixture.debugElement.injector.get(MapStore).fills().get(A)?.fill).toBe(MapStore.WRECKS_COLOR);
				expect(element.querySelector('app-map-legend')!.textContent).toContain("Kha'ak wrecks in space");
			});

			it('opens colored by owner for ?mode=forces without a save', async () => {
				const { fixture, element } = await setup();
				fixture.componentRef.setInput('mode', 'forces');
				await fixture.whenStable();
				expect((colorBy(element) as HTMLSelectElement).value).toBe('owner');
				expect(fixture.debugElement.injector.get(MapStore).mode()).toBe('owner');
				expect(element.querySelector('app-map-legend')!.textContent).not.toContain('strength');
			});

			it('goes back to coloring by owner when the save is closed in Forces mode', async () => {
				localStorage.removeItem('map-discovered-only');
				const active = signal<object | null>({ id: 'x', data });
				const activeId = signal<string | null>('x');
				TestBed.configureTestingModule({
					providers: [
						provideRouter([]),
						{ provide: SavegameStore, useValue: { active, activeId, status: () => 'ok' } },
					],
				});
				const fixture = TestBed.createComponent(MapComponent);
				fixture.componentRef.setInput('mode', 'forces');
				await fixture.whenStable();
				await LazyValue.settled();
				await fixture.whenStable();
				const element = fixture.nativeElement as HTMLElement;
				expect((colorBy(element) as HTMLSelectElement).value).toBe('forces');

				active.set(null);
				activeId.set(null);
				await fixture.whenStable();
				expect((colorBy(element) as HTMLSelectElement).value).toBe('owner');
				expect(fixture.debugElement.injector.get(MapStore).settings().mode).toBe('owner');
			});

			async function inForces(save: object = data, status: SavegameStatus = 'ok') {
				const result = await withSave(save, status);
				const store = result.fixture.debugElement.injector.get(MapStore);
				store.settings.update((x) => ({ ...x, mode: 'forces' }));
				await result.fixture.whenStable();
				return { ...result, store };
			}

			it('shows the strength, ships by size and stations in the tooltip', async () => {
				const { fixture, element, store } = await inForces();
				store.hovered.set({ shape: store.shapeById.get(A)!, x: 10, y: 10 });
				await fixture.whenStable();
				const tooltip = element.querySelector('app-map-tooltip')!;
				const value = (label: string) =>
					[...tooltip.querySelectorAll('dt')]
						.find((x) => x.textContent?.trim() === label)
						?.nextElementSibling?.textContent?.trim();
				expect(value('Strength')).toBe('32');
				expect(value('Ships')).toBe('S 2 · XL 1');
				expect(value('Stations')).toBe('1');
			});

			it('names the faction and the weights in the legend', async () => {
				localStorage.removeItem('map-legend-open');
				const { element } = await inForces();
				const legend = element.querySelector('app-map-legend')!.textContent;
				expect(legend).toContain('Xenon strength');
				const sizes = ['S', 'M', 'L', 'XL']
					.map((code, i) => `${code} ${FORCE_STRENGTH_WEIGHTS[i]}`)
					.join(' · ');
				expect(legend).toContain(`Weight: ${sizes}`);
				expect(legend).not.toContain('Reload this save to see the faction forces');
			});

			it('shows no strength in the tooltip or the legend while the forces are loading or need a reload', async () => {
				localStorage.removeItem('map-legend-open');
				for (const status of ['ok', 'reload-needed'] as const) {
					TestBed.resetTestingModule();
					const { fixture, element, store } = await inForces({ map: data.map }, status);
					store.hovered.set({ shape: store.shapeById.get(A)!, x: 10, y: 10 });
					await fixture.whenStable();
					const tooltip = element.querySelector('app-map-tooltip')!.textContent;
					expect(tooltip).not.toContain('Strength');
					expect(tooltip).not.toContain('Stations');
					const legend = element.querySelector('app-map-legend')!.textContent;
					expect(legend).not.toContain('strength');
					expect(legend).not.toContain('Weight');
				}
			});

			it('asks to reload a save read before its forces in the legend', async () => {
				localStorage.removeItem('map-legend-open');
				const { element } = await inForces({ map: data.map }, 'reload-needed');
				expect(element.querySelector('app-map-legend')!.textContent).toContain(
					'Reload this save to see the faction forces'
				);
			});
		});

		it('toggles discovered only with the checkbox', async () => {
			const { fixture, element } = await withSave({ map: { sectors: [], stations: [], playerShips: {} } });
			expect(element.querySelector('[role=status]')).toBeNull();
			const box = element.querySelector<HTMLInputElement>('input[type=checkbox]')!;
			box.click();
			await fixture.whenStable();
			expect(fixture.debugElement.injector.get(MapSaveLayer).discoveredOnly()).toBe(true);
		});
	});
});
