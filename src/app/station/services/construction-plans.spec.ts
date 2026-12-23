import { Layout } from '../../shared/services/module-config';
import { ModuleService } from '../../shared/services/module.service';
import { ConstructionPlans, PLAYER_HQ_MACRO } from './construction-plans';
import { AGREFITS_PLAN } from './testdata/agrefits-plan';

describe('importConstructionPlans', () => {
	let saved: Layout[];
	const moduleService = new ModuleService();
	const importXml = (xml: string) => ConstructionPlans.importConstructionPlans(xml, moduleService, (layout) => saved.push(layout));

	// macros known to exist in modules-data.ts
	const macroA = 'prod_arg_medicalsupplies_macro';
	const macroB = 'dockarea_arg_m_station_02_macro';

	function entry(macro: string): string {
		return `<entry index="1" macro="${macro}"/>`;
	}

	beforeEach(() => {
		saved = [];
	});

	it('imports a single <plan> with multiple entries (the reported bug)', () => {
		const result = importXml(`<plans><plan name="medgoods">${entry(macroA)}${entry(macroB)}</plan></plans>`);

		expect(result.error).toBeNull();
		expect(result.layouts).toEqual(['medgoods']);
		expect(saved.length).toBe(1);
		expect(saved[0].name).toBe('medgoods');
		expect(saved[0].config.length).toBe(2); // two distinct modules
	});

	it('imports a single <plan> with a single <entry> (entry-object case)', () => {
		const result = importXml(`<plans><plan name="solo">${entry(macroA)}</plan></plans>`);

		expect(result.error).toBeNull();
		expect(result.layouts).toEqual(['solo']);
		expect(saved[0].config.length).toBe(1);
	});

	it('still imports multiple <plan> elements (backwards compatible)', () => {
		const result = importXml(
			`<plans>` +
				`<plan name="p1">${entry(macroA)}</plan>` +
				`<plan name="p2">${entry(macroB)}</plan>` +
				`</plans>`
		);

		expect(result.error).toBeNull();
		expect(result.layouts).toEqual(['p1', 'p2']);
		expect(saved.length).toBe(2);
	});

	it('aggregates count for repeated macros and ignores unknown macros', () => {
		const result = importXml(
			`<plans><plan name="agg">` +
				`${entry(macroA)}${entry(macroA)}${entry('does_not_exist_macro')}` +
				`</plan></plans>`
		);

		expect(result.error).toBeNull();
		expect(saved[0].config.length).toBe(1); // unknown macro skipped
		expect(saved[0].config[0].count).toBe(2); // duplicate aggregated
	});

	it('imports an exported 8.00 plan including the Antigone landmark modules', () => {
		const result = importXml(AGREFITS_PLAN);

		expect(result.error).toBeNull();
		expect(result.layouts).toEqual(['Agrefits']);
		const count = saved[0].config.reduce((sum, x) => sum + x.count, 0);
		expect(count).toBe(100); // every entry matched a module
		expect(saved[0].isHeadquarters).toBeUndefined();
	});

	it('turns the player HQ landmark into the Headquarters setting', () => {
		importXml(`<plans><plan name="hq">${entry(PLAYER_HQ_MACRO)}${entry(macroA)}</plan></plans>`);

		expect(saved[0].isHeadquarters).toBe(true);
		expect(saved[0].config.length).toBe(1);
	});

	it('returns the imported layout names sorted case-insensitively', () => {
		const result = importXml(
			`<plans>` +
				`<plan name="beta">${entry(macroA)}</plan>` +
				`<plan name="Alpha">${entry(macroA)}</plan>` +
				`<plan name="gamma">${entry(macroA)}</plan>` +
				`</plans>`
		);

		expect(result.layouts).toEqual(['Alpha', 'beta', 'gamma']);
	});

	it('reports an error on malformed XML', () => {
		const result = importXml(`not valid <<< xml`);
		expect(result.error).toBeTruthy();
	});
});

describe('exportConstructionPlan', () => {
	const moduleService = new ModuleService();
	const [moduleA] = moduleService.getModulesByMacro('prod_arg_medicalsupplies_macro');
	const [moduleB] = moduleService.getModulesByMacro('dockarea_arg_m_station_02_macro');
	const exportXml = (layout: Layout) => ConstructionPlans.exportConstructionPlan(layout, moduleService);
	const entries = (xml: string) =>
		Array.from(new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('plans > plan > entry')).map(
			(x) => [x.getAttribute('index'), x.getAttribute('macro')]
		);

	it('writes one numbered entry for each module', () => {
		const xml = exportXml({
			name: 'medgoods',
			config: [
				{ moduleId: moduleA.id, count: 2 },
				{ moduleId: moduleB.id, count: 1 },
			],
		});

		expect(entries(xml)).toEqual([
			['1', moduleA.macro],
			['2', moduleA.macro],
			['3', moduleB.macro],
		]);
	});

	it('skips the rows without a module', () => {
		const xml = exportXml({
			name: 'rows',
			config: [
				{ moduleId: '', count: 3 },
				{ moduleId: moduleA.id, count: 1 },
			],
		});

		expect(entries(xml)).toEqual([['1', moduleA.macro]]);
	});

	it('imports back as the same layout, special characters and headquarters included', () => {
		const layout: Layout = {
			name: `Tom & "Jerry's" <Energy> 能源`,
			isHeadquarters: true,
			config: [
				{ moduleId: moduleA.id, count: 2 },
				{ moduleId: moduleB.id, count: 1 },
			],
		};
		const saved: Layout[] = [];

		ConstructionPlans.importConstructionPlans(exportXml(layout), moduleService, (x) => saved.push(x));

		expect(saved).toEqual([layout]);
	});

	it('starts with the fixed headquarters building, like the plans of the game', () => {
		const xml = exportXml({ name: 'hq', isHeadquarters: true, config: [{ moduleId: moduleA.id, count: 1 }] });
		const [hq, module] = Array.from(
			new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('entry')
		);

		expect(hq.getAttribute('macro')).toBe(PLAYER_HQ_MACRO);
		expect(hq.getAttribute('fixed')).toBe('1');
		expect(module.hasAttribute('fixed')).toBe(false);
	});

	it('names the file after the plan, without the characters Windows refuses', () => {
		expect(ConstructionPlans.fileName('Food: A/B?')).toBe('Food_ A_B_.xml');
	});
});
