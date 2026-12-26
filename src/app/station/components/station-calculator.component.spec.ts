import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom } from 'rxjs';
import * as urlon from 'urlon';
import { beforeEach, describe, expect, it } from 'vitest';
import { SavegameStore } from '../../savegame/savegame-store';
import { ModuleService } from '../../shared/services/module.service';
import { WareService } from '../../shared/services/ware.service';
import { LayoutService } from '../services/layout-service';
import { StationDrafts } from '../station-draft';
import { StationLayoutLink } from '../station-layout-link';
import StationCalculatorComponent from './station-calculator.component';
import {
	DEFAULT_STATION_SETTINGS,
	HQ_WORKFORCE,
	ResourceCalculator,
	StationModuleModel,
	StationCalculatorModel,
} from './station-calculator.model';

const HULL_PARTS = 'module_gen_prod_hullparts_01';
const HABITAT = 'module_arg_hab_m_01';

@Component({ template: '' })
class PageComponent {}

function model(moduleId: string, count: number) {
	return new StationModuleModel(TestBed.inject(WareService), TestBed.inject(ModuleService), moduleId, count);
}

function share(rows: { module: string; count: number }[]) {
	return urlon.stringify(rows).replace(/=/g, '-').replace(/&/g, ',');
}

describe('station calculator', () => {
	beforeEach(() => {
		localStorage.clear();
		sessionStorage.clear();
	});

	it('reads shared layout links', () => {
		const value = share([
			{ module: HULL_PARTS, count: 4 },
			{ module: HABITAT, count: 2 },
		]);
		expect(StationCalculatorComponent.parseSharedLayout(value)).toEqual([
			{ moduleId: HULL_PARTS, count: 4 },
			{ moduleId: HABITAT, count: 2 },
		]);
		expect(StationCalculatorComponent.parseSharedLayout(undefined)).toBeUndefined();
	});

	it('works out what a production module makes and needs per hour', () => {
		const hullParts = model(HULL_PARTS, 1);
		// 294 hull parts every 15 minutes from 80 energy cells, 40 graphene and 280 refined metals
		expect(hullParts.production?.[0].amount).toBeCloseTo(1176);
		expect(hullParts.needs.map((x) => [x.ware.id, x.amount])).toEqual([
			['energycells', 320],
			['graphene', 160],
			['refinedmetals', 1120],
		]);
		expect(model('', 1).module).toBeUndefined();
	});

	it('feeds the workers of habitats', () => {
		const habitat = model(HABITAT, 1);
		expect(habitat.needs.map((x) => x.ware.id)).toEqual(['foodrations', 'medicalsupplies']);
		expect(ResourceCalculator.calculateWorkforce([habitat, model(HULL_PARTS, 4)])).toEqual({
			value: 1080,
			capacity: 500,
		});
	});

	it('totals production and needs of the station', () => {
		const resources = ResourceCalculator.calculate([model(HULL_PARTS, 4)], 100, 0);
		const total = (id: string) => resources.find((x) => x.ware.id === id)?.amount;
		expect(total('hullparts')).toBeCloseTo(4 * 1176);
		expect(total('energycells')).toBeCloseTo(-4 * 320);
		expect(total('refinedmetals')).toBeCloseTo(-4 * 1120);
	});

	it('alternates the scrap recycler between its products', () => {
		const recycler = model('module_gen_prod_scrap_recycler', 1);
		// one 5 minute cycle of each in turn: 6 cycles per hour of 60 claytronics and 6 of 200 hull parts
		expect(recycler.production?.map((x) => [x.ware.id, x.amount])).toEqual([
			['claytronics', 360],
			['hullparts', 1200],
		]);
		const needs = (id: string) =>
			recycler.needs.filter((x) => x.ware.id === id).reduce((sum, x) => sum + x.amount, 0);
		expect(needs('energycells')).toBe(93000);
		expect(needs('scrapmetal')).toBe(2250);
	});

	it("recycles Kha'ak scrap into alloy", () => {
		// 100 alloy every 5 minutes from 6000 energy cells, 300 Kha'ak scrap and 200 nividium
		const recycler = model('module_gen_prod_scrap_recyclerkhaak', 1);
		expect(recycler.production?.map((x) => [x.ware.id, x.amount])).toEqual([['khaakalloy', 1200]]);
		expect(recycler.needs.map((x) => [x.ware.id, x.amount])).toEqual([
			['energycells', 72000],
			['khaakscrapmetal', 3600],
			['nividium', 2400],
		]);
	});

	it('processes raw scrap into scrap metal', () => {
		// 150 scrap metal per minute, each from 1 raw scrap and 10 energy cells
		const processor = model('module_gen_proc_scrapworks', 1);
		expect(processor.production?.map((x) => [x.ware.id, x.amount])).toEqual([['scrapmetal', 9000]]);
		expect(processor.needs.map((x) => [x.ware.id, x.amount])).toEqual([
			['energycells', 90000],
			['rawscrap', 9000],
		]);
	});

	it('uses the production method the module queues', () => {
		const teladi = model('module_tel_prod_hullparts_01', 1);
		expect(teladi.production?.[0].value.method).toBe('teladi');
		expect(teladi.needs.map((x) => x.ware.id)).toContain('teladianium');
	});

	it('rounds the workforce bonus down each cycle like the game', () => {
		// 50 energy cells per cycle at +43%: 50 + floor(21.5) = 71
		expect(StationCalculatorModel.amountPerCycle(50, 0.43)).toBe(71);
		expect(StationCalculatorModel.amountPerCycle(294, 0)).toBe(294);

		const modules = [model(HABITAT, 1), model(HULL_PARTS, 1)];
		const workforce = ResourceCalculator.calculateWorkforce(modules).value;
		const resources = ResourceCalculator.calculate(modules, 100, workforce);
		// 294 + floor(294 * 0.37) = 402 hull parts, 4 cycles per hour
		expect(resources.find((x) => x.ware.id === 'hullparts')?.amount).toBe(4 * 402);
	});

	it('counts the headquarters workers', () => {
		const modules = [model(HABITAT, 2), model(HULL_PARTS, 1)];
		const workforce = ResourceCalculator.calculateWorkforce(modules).value;
		expect(ResourceCalculator.calculateWorkforce(modules, true).value).toBe(workforce + HQ_WORKFORCE);

		// the HQ workers fill the habitats, so they eat more
		const food = (isHq: boolean) => {
			const needed = ResourceCalculator.calculateWorkforce(modules, isHq);
			const resources = ResourceCalculator.calculate(modules, 100, Math.min(needed.value, needed.capacity), isHq);
			return resources.find((x) => x.ware.id === 'foodrations')?.amount ?? 0;
		};
		expect(food(true)).toBeLessThan(food(false));
	});

	it('loads a shared layout from the query parameter', async () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(StationCalculatorComponent);
		fixture.componentRef.setInput(
			'l',
			share([
				{ module: HULL_PARTS, count: 4 },
				{ module: HABITAT, count: 2 },
			])
		);
		await fixture.whenStable();

		const component = fixture.componentInstance;
		expect(component.rows().map((x) => x.moduleId)).toEqual([HULL_PARTS, HABITAT]);
		expect(component.workforce()).toEqual({ value: 1080, capacity: 1000 });
		expect(component.partialWorkforce()).toBe(1000);
		const text = (fixture.nativeElement as HTMLElement).textContent;
		expect(text).toContain('4 x Hull Part Production');
		expect(text).toContain('Food Rations');
	});

	it('shows where to start until a module is picked', async () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(StationCalculatorComponent);
		await fixture.whenStable();
		const element = fixture.nativeElement as HTMLElement;
		expect(fixture.componentInstance.hasModules()).toBe(false);
		expect(element.textContent).toContain('Start by picking a module');

		fixture.componentInstance.rows.set([{ moduleId: HULL_PARTS, count: 1 }]);
		await fixture.whenStable();
		expect(element.textContent).not.toContain('Start by picking a module');
	});

	it('opens a shared layout at the sunlight of the link', async () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(StationCalculatorComponent);
		fixture.componentRef.setInput('l', share([{ module: HULL_PARTS, count: 1 }]));
		fixture.componentRef.setInput('sun', '50');
		await fixture.whenStable();
		expect(fixture.componentInstance.settings().sunlight).toBe(50);
		expect(StationLayoutLink.params([{ moduleId: HULL_PARTS, count: 1 }], 49.6)).toEqual({
			l: share([{ module: HULL_PARTS, count: 1 }]),
			sun: 50,
		});
		expect(StationLayoutLink.parseSunlight('abc')).toBeUndefined();
		expect(StationLayoutLink.parseSunlight(undefined)).toBeUndefined();
	});

	it('opens a station of a save with the workers it really has', async () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(StationCalculatorComponent);
		fixture.componentRef.setInput(
			'l',
			share([
				{ module: HULL_PARTS, count: 4 },
				{ module: HABITAT, count: 2 },
			])
		);
		fixture.componentRef.setInput('wf', '600');
		fixture.componentRef.setInput('hq', '1');
		await fixture.whenStable();
		const component = fixture.componentInstance;
		expect(component.settings().isHq).toBe(true);
		expect(component.settings().autoWorkforce).toBe(false);
		expect(component.partialWorkforce()).toBe(600);
		expect(StationLayoutLink.params([{ moduleId: HABITAT, count: 1 }], undefined, 600)).toEqual({
			l: share([{ module: HABITAT, count: 1 }]),
			wf: 600,
		});
		expect(StationLayoutLink.parseWorkforce('-1')).toBeUndefined();
		expect(StationLayoutLink.params([], undefined, undefined, true)['hq']).toBe(1);
	});

	it('autofills the production chain from the button', async () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(StationCalculatorComponent);
		fixture.componentRef.setInput('l', share([{ module: HULL_PARTS, count: 2 }]));
		await fixture.whenStable();

		const element = fixture.nativeElement as HTMLElement;
		const button = [...element.querySelectorAll('button')].find((x) => x.textContent?.includes('Autofill'));
		button!.click();
		await fixture.whenStable();

		const modules = TestBed.inject(ModuleService);
		const rows = fixture.componentInstance.rows();
		expect(rows[0]).toMatchObject({ moduleId: HULL_PARTS, count: 2 });
		expect(rows.map((x) => modules.getEntity(x.moduleId)?.product?.[0].id)).toEqual(
			expect.arrayContaining(['energycells', 'graphene', 'refinedmetals'])
		);
	});

	it('adds one module of a missing ware from its button', async () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(StationCalculatorComponent);
		fixture.componentRef.setInput('l', share([{ module: HULL_PARTS, count: 60 }]));
		await fixture.whenStable();

		const graphene = TestBed.inject(ModuleService).getModuleByWare('graphene')!;
		const element = fixture.nativeElement as HTMLElement;
		const button = () =>
			element.querySelector<HTMLButtonElement>(`app-station-resources button[aria-label="Add ${graphene.name}"]`);
		button()!.click();
		await fixture.whenStable();
		expect(fixture.componentInstance.rows()).toMatchObject([
			{ moduleId: HULL_PARTS, count: 60 },
			{ moduleId: graphene.id, count: 1 },
		]);

		// still short: the listed module counts up
		button()!.click();
		await fixture.whenStable();
		expect(fixture.componentInstance.rows()[1]).toMatchObject({ moduleId: graphene.id, count: 2 });

		// until the station makes enough
		fixture.componentInstance.rows.update(([hullParts, row]) => [hullParts, { ...row, count: 500 }]);
		await fixture.whenStable();
		expect(button()).toBeNull();
	});

	describe('blueprints of the active save', () => {
		async function setup(data: Record<string, unknown> | undefined, moduleIds: string[]) {
			const active = signal(data ? { id: 'x', data } : null);
			TestBed.configureTestingModule({
				providers: [provideRouter([]), { provide: SavegameStore, useValue: { active } }],
			});
			const fixture = TestBed.createComponent(StationCalculatorComponent);
			fixture.componentInstance.rows.set(moduleIds.map((moduleId) => ({ moduleId, count: 1 })));
			await fixture.whenStable();
			return fixture.nativeElement as HTMLElement;
		}
		const marks = (element: HTMLElement) =>
			[...element.querySelectorAll('app-station-modules tbody tr')].map(
				(x) => !!x.querySelector('[aria-label="Blueprint not owned"]')
			);

		it('marks the modules whose blueprint the player does not own', async () => {
			const element = await setup({ blueprints: [HULL_PARTS] }, [HULL_PARTS, HABITAT, '']);
			expect(marks(element)).toEqual([false, true, false]);
		});

		it('counts each missing blueprint once', async () => {
			const element = await setup({ blueprints: [] }, [HULL_PARTS, HABITAT, HABITAT]);
			expect(element.textContent).toContain("Blueprints you don't own: 2");
		});

		it('marks nothing without a save', async () => {
			const element = await setup(undefined, [HULL_PARTS]);
			expect(marks(element)).toEqual([false]);
			expect(element.textContent).not.toContain("Blueprints you don't own");
		});
	});

	describe('kept layout', () => {
		const PLAIN = '/station-calculator';
		const PARAM_1 = share([{ module: HULL_PARTS, count: 1 }]);
		const LINK_1 = `${PLAIN}?l=${PARAM_1}`;
		const LINK_2 = `${PLAIN}?l=${share([{ module: HABITAT, count: 2 }])}`;
		const ROWS_1 = [{ moduleId: HULL_PARTS, count: 1 }];
		const EDITED = [{ moduleId: HULL_PARTS, count: 7 }];
		const EMPTY = [{ moduleId: '', count: 1 }];

		let harness: RouterTestingHarness;

		/** Opens an address like a click on a link does. */
		const visit = async (url: string) => {
			await harness.navigateByUrl(url);
			await harness.fixture.whenStable();
		};
		const back = async () => {
			const router = TestBed.inject(Router);
			const end = firstValueFrom(router.events.pipe(filter((x) => x instanceof NavigationEnd)));
			TestBed.inject(Location).back();
			await end;
			await harness.fixture.whenStable();
		};
		const calculator = () => harness.routeDebugElement!.componentInstance as StationCalculatorComponent;
		/** The rows without the keys the form tags them with. */
		const rowsShown = () =>
			calculator()
				.rows()
				.map(({ moduleId, count }) => ({ moduleId, count }));
		const edit = async () => {
			calculator().rows.set(EDITED.map((x) => ({ ...x })));
			await harness.fixture.whenStable();
		};

		beforeEach(async () => {
			TestBed.configureTestingModule({
				providers: [
					provideRouter(
						[
							{ path: 'station-calculator', component: StationCalculatorComponent },
							{ path: 'wares', component: PageComponent },
						],
						withComponentInputBinding()
					),
					provideLocationMocks(),
				],
			});
			// the app does this with its first navigation; without it Back is not seen
			TestBed.inject(Router).setUpLocationChangeListener();
			harness = await RouterTestingHarness.create();
		});

		it('restores the edits on a refresh of a layout link', async () => {
			StationDrafts.write({ ...StationDrafts.empty(), rows: EDITED, link: StationDrafts.linkKey(PARAM_1) });
			await visit(LINK_1);
			expect(rowsShown()).toEqual(EDITED);
		});

		it('opens a loaded link when the draft came from elsewhere', async () => {
			StationDrafts.write({ ...StationDrafts.empty(), rows: EDITED });
			await visit(LINK_1);
			expect(rowsShown()).toEqual(ROWS_1);
		});

		describe('after another page', () => {
			beforeEach(() => visit('/wares'));

			it('keeps the layout when coming back from another page', async () => {
				const rows = [
					{ moduleId: HULL_PARTS, count: 4 },
					{ moduleId: HABITAT, count: 2 },
				];
				TestBed.inject(LayoutService).saveLayout({ name: 'Mine', config: rows });
				await visit(PLAIN);
				calculator().onSelectPlan('Mine');
				calculator().settings.update((x) => ({
					...x,
					sunlight: 50,
					autoWorkforce: false,
					partialWorkforce: 600,
				}));
				await harness.fixture.whenStable();
				const settings = calculator().settings();

				await visit('/wares');
				await visit(PLAIN);
				expect(rowsShown()).toEqual(rows);
				expect(calculator().settings()).toEqual(settings);
				expect(calculator().settings().partialWorkforce).toBe(600);
				expect(calculator().layout()?.name).toBe('Mine');
			});

			it('opens a clicked layout link as linked', async () => {
				await visit(LINK_1);
				await edit();
				await visit('/wares');
				await visit(LINK_1);
				expect(rowsShown()).toEqual(ROWS_1);
			});

			it('resets the settings for a clicked layout link', async () => {
				await visit(PLAIN);
				calculator().layout.set({ name: 'Mine', config: [] });
				calculator().settings.update((x) => ({ ...x, sunlight: 50 }));
				await harness.fixture.whenStable();
				await visit('/wares');
				await visit(LINK_1);
				expect(calculator().settings()).toMatchObject({ ...DEFAULT_STATION_SETTINGS });
				expect(calculator().layout()).toBeNull();
			});

			it('restores the edits when going back to a layout link', async () => {
				await visit(LINK_1);
				await edit();
				await visit('/wares');
				await back();
				expect(rowsShown()).toEqual(EDITED);
			});

			it('opens the linked layout when the draft came from another link', async () => {
				await visit(LINK_1);
				await edit();
				await visit(LINK_2);
				expect(rowsShown()).toEqual([{ moduleId: HABITAT, count: 2 }]);
				await back();
				expect(rowsShown()).toEqual(ROWS_1);
			});

			it('keeps the layout when the menu entry is clicked on a layout link', async () => {
				await visit(LINK_1);
				await edit();
				await visit(PLAIN);
				expect(rowsShown()).toEqual(EDITED);
			});

			it('finds the edits again after the menu entry', async () => {
				await visit(LINK_1);
				await edit();
				await visit(PLAIN);
				await back();
				expect(rowsShown()).toEqual(EDITED);
			});

			it('does not show another layout under an old link', async () => {
				await visit(LINK_1);
				await visit(PLAIN);
				calculator().newLayout();
				await harness.fixture.whenStable();
				await back();
				expect(rowsShown()).toEqual(ROWS_1);
			});

			it('starts empty after New', async () => {
				await visit(PLAIN);
				await edit();
				calculator().newLayout();
				await harness.fixture.whenStable();
				await visit('/wares');
				await visit(PLAIN);
				expect(rowsShown()).toEqual(EMPTY);
			});
		});
	});
});
