import { describe, expect, it } from 'vitest';
import { XmlExtractorRunner } from '../../core/xml/xml-extractor';
import type { SaveForces } from '../forces/save-forces-model';
import type { FactionSelection } from '../forces/force-factions';
import { ForcesExtractor } from './forces-extractor';

class ForcesRunner {
	static async read(xml: string, selection: FactionSelection = ['xenon', 'khaak']): Promise<SaveForces> {
		const stream = new ReadableStream<string>({
			start(controller) {
				controller.enqueue(xml);
				controller.close();
			},
		});
		const results = await XmlExtractorRunner.run(stream, [new ForcesExtractor(selection)]);
		return results[ForcesExtractor.KEY] as SaveForces;
	}

	static component(attrs: string, inner = '', connections = ''): string {
		return `<connection><component ${attrs}>${inner}<connections>${connections}</connections></component></connection>`;
	}

	static sector(macro: string, zoneInner: string): string {
		return ForcesRunner.component(
			`class="sector" macro="${macro}"`,
			'',
			ForcesRunner.component('class="zone" macro="zone001_macro"', '<offset default="1"/>', zoneInner)
		);
	}

	static save(sectors: string, jobs = ''): string {
		return (
			`<savegame><universe><jobs>${jobs}</jobs><component class="galaxy"><connections>${sectors}` +
			`</connections></component></universe><economylog/></savegame>`
		);
	}

	/** `jobs/job` with its `waiting/ship/component` ship components */
	static job(id: string, ships: string[]): string {
		const waiting = ships.length ? `<waiting>${ships.map((x) => `<ship>${x}</ship>`).join('')}</waiting>` : '';
		return `<job id="${id}">${waiting}</job>`;
	}

	/** a ship component waiting in a job */
	static jobShip(id: string, macro: string, owner = 'xenon', cls = 'ship_s'): string {
		return (
			`<component class="${cls}" macro="${macro}_macro" code="JOB-${id}" owner="${owner}" id="${id}">` +
			`<source job="job" class="job"/><orders><order id="[0x900]" default="1" order="Patrol"/></orders>` +
			`<connections><connection connection="commander" id="[0x901]"><connected connection="[0x2]"/></connection></connections>` +
			`</component>`
		);
	}
}

describe('ForcesExtractor', () => {
	const sector = 'cluster_01_sector001_macro';

	it('reads a Xenon fleet with orders, commander and group assignment', async () => {
		const destroyer = ForcesRunner.component(
			'class="ship_xl" macro="ship_xen_xl_destroyer_01_a_macro" code="XEN-001" owner="xenon" id="[0x1]"',
			'<source job="xenon_destroyer_patrol" class="job"/>' +
				'<subordinates><group index="1" assignmment="attack"/></subordinates>' +
				'<orders><order id="[0x10]" default="1" order="Patrol" state="started"/></orders>',
			'<connection connection="subordinates" id="[0x2]"><connected connection="[0x5]"/></connection>'
		);
		const fighter = ForcesRunner.component(
			'class="ship_s" macro="ship_xen_s_fighter_01_a_macro" code="XEN-004" owner="xenon" id="[0x4]"',
			'<source class="script"/><subordinate group="1"/>' +
				'<orders><order id="[0x11]" default="1" order="Escort"/><order id="[0x12]" order="Attack"/></orders>',
			'<connection connection="commander" id="[0x5]"><connected connection="[0x2]"/></connection>'
		);
		const hostiles = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, destroyer + fighter)));

		expect(hostiles.ships).toEqual([
			{
				id: '[0x1]',
				code: 'XEN-001',
				faction: 'xenon',
				macro: 'ship_xen_xl_destroyer_01_a',
				size: 3,
				sector: 'cluster_01_sector001',
				defaultOrder: 'Patrol',
				job: 'xenon_destroyer_patrol',
			},
			{
				id: '[0x4]',
				code: 'XEN-004',
				faction: 'xenon',
				macro: 'ship_xen_s_fighter_01_a',
				size: 0,
				sector: 'cluster_01_sector001',
				defaultOrder: 'Escort',
				order: 'Attack',
				commander: '[0x1]',
				assignment: 'attack',
			},
		]);
	});

	it('links a ship commanded by a Xenon station', async () => {
		const station = ForcesRunner.component(
			'class="station" macro="station_xen_defence_01_macro" code="XST-001" owner="xenon" id="[0x6]"',
			'<subordinates><group index="2" assignmment="defence"/></subordinates>',
			'<connection connection="subordinates" id="[0x7]"/>'
		);
		const ship = ForcesRunner.component(
			'class="ship_m" macro="ship_xen_m_corvette_01_a_macro" code="XEN-008" owner="xenon" id="[0x8]"',
			'<subordinate group="2"/>',
			'<connection connection="commander" id="[0x9]"><connected connection="[0x7]"/></connection>'
		);
		const hostiles = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, station + ship)));

		expect(hostiles.ships).toEqual([
			expect.objectContaining({ id: '[0x8]', commander: '[0x6]', assignment: 'defence' }),
		]);
	});

	it('leaves out drones, wrecks, other factions, player ships and ships waiting in jobs', async () => {
		const ships =
			ForcesRunner.component('class="ship_m" macro="ship_xen_m_corvette_01_a_macro" owner="xenon" id="[0x20]"') +
			ForcesRunner.component(
				'class="ship_s" macro="ship_xen_s_fighter_01_a_macro" owner="xenon" state="wreck" id="[0x21]"'
			) +
			ForcesRunner.component('class="ship_xs" macro="ship_xen_xs_drone_01_a_macro" owner="xenon" id="[0x22]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_fighter_01_a_macro" owner="argon" id="[0x23]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_scout_01_a_macro" owner="player" id="[0x24]"');
		const hostiles = await ForcesRunner.read(
			ForcesRunner.save(
				ForcesRunner.sector(sector, ships),
				ForcesRunner.job('xenon_fighter_patrol', [ForcesRunner.jobShip('[0x30]', 'ship_xen_s_fighter_01_a')])
			)
		);

		expect(hostiles.ships.map((x) => x.id)).toEqual(['[0x20]']);
	});

	it("counts the Kha'ak too", async () => {
		const ship = ForcesRunner.component(
			'class="ship_m" macro="ship_kha_m_fighter_01_a_macro" code="KHA-001" owner="khaak" id="[0x40]"',
			'<source class="script"/><orders><order id="[0x41]" default="1" order="Patrol"/></orders>'
		);
		const hostiles = await ForcesRunner.read(
			ForcesRunner.save(ForcesRunner.sector(sector, ship), ForcesRunner.job('khaak_hive_patrol', []))
		);

		expect(hostiles.ships).toEqual([
			{
				id: '[0x40]',
				code: 'KHA-001',
				faction: 'khaak',
				macro: 'ship_kha_m_fighter_01_a',
				size: 1,
				sector: 'cluster_01_sector001',
				defaultOrder: 'Patrol',
			},
		]);
		expect(hostiles.jobs).toEqual([{ id: 'khaak_hive_patrol', faction: 'khaak', waiting: 0 }]);
	});

	it("reads a Xenon shipyard's stock over all its storage modules and its build queue", async () => {
		const build = (id: string, type: string, component: string, missing: string[] = []) =>
			`<build id="${id}" type="${type}" preexisting="1" builder="[0x50]" component="${component}" faction="xenon" time="1300244.34" flags="nothing">` +
			(missing.length
				? `<resources><insufficient>${missing.map((x) => `<ware ware="${x}" amount="1300244"/>`).join('')}</insufficient></resources>`
				: '') +
			`</build>`;
		const shipyard = ForcesRunner.component(
			'class="station" macro="station_xen_shipyard_base_01_macro" code="XSY-050" owner="xenon" knownto="player" id="[0x50]"',
			'<buildtasks>' +
				'<queue>' +
				build('[0x61]', 'buildship', '[0xe2]', ['energycells']) +
				build('[0x62]', 'restock', '[0xe3]') +
				build('[0x63]', 'buildship', '[0xe3]', ['ore', 'silicon']) +
				'</queue>' +
				'<inprogress>' +
				build('[0x60]', 'buildship', '[0xe1]') +
				'</inprogress>' +
				'</buildtasks>',
			ForcesRunner.component(
				'class="storage" macro="xenon_storage_01_macro" id="[0x51]"',
				'<cargo><ware ware="ore" amount="1000"/><ware ware="silicon" amount="200"/></cargo>'
			) +
				ForcesRunner.component(
					'class="storage" macro="xenon_storage_02_macro" id="[0x52]"',
					'<cargo><ware ware="ore" amount="500"/></cargo>'
				) +
				ForcesRunner.component('class="buildmodule" macro="buildmodule_xen_ships_xl_macro" id="[0x53]"')
		);
		const jobs =
			ForcesRunner.job('xenon_destroyer_patrol', [
				ForcesRunner.jobShip('[0xe1]', 'ship_xen_xl_destroyer_01_a', 'xenon', 'ship_xl'),
			]) +
			ForcesRunner.job('xenon_fighter_patrol', [
				ForcesRunner.jobShip('[0xe2]', 'ship_xen_s_fighter_01_a'),
				ForcesRunner.jobShip('[0xe3]', 'ship_xen_s_fighter_02_a'),
			]);
		const hostiles = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, shipyard), jobs));

		expect(hostiles.stations).toEqual([
			{
				id: '[0x50]',
				code: 'XSY-050',
				faction: 'xenon',
				macro: 'station_xen_shipyard_base_01',
				sector: 'cluster_01_sector001',
				known: true,
				wreck: false,
				stock: { ore: 1500, silicon: 200 },
				builds: [
					{ macro: 'ship_xen_xl_destroyer_01_a', state: 'building', missing: [] },
					{ macro: 'ship_xen_s_fighter_01_a', state: 'waiting', missing: ['energycells'] },
					{ macro: 'ship_xen_s_fighter_02_a', state: 'waiting', missing: ['ore', 'silicon'] },
				],
			},
		]);
	});

	it('marks wrecked and undiscovered stations', async () => {
		const stations =
			ForcesRunner.component(
				'class="station" macro="station_xen_factory_01_macro" code="XST-070" owner="xenon" knownto="player" state="wreck" id="[0x70]"'
			) +
			ForcesRunner.component(
				'class="station" macro="landmarks_kha_hive_01_macro" code="KST-071" owner="khaak" id="[0x71]"'
			) +
			ForcesRunner.component(
				'class="station" macro="station_arg_factory_01_macro" code="AST-072" owner="argon" id="[0x72]"'
			);
		const hostiles = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, stations)));

		expect(hostiles.stations).toEqual([
			expect.objectContaining({ id: '[0x70]', faction: 'xenon', known: true, wreck: true }),
			expect.objectContaining({
				id: '[0x71]',
				faction: 'khaak',
				macro: 'landmarks_kha_hive_01',
				known: false,
				wreck: false,
			}),
		]);
	});

	it('counts the ships waiting in each job', async () => {
		const jobs =
			ForcesRunner.job('xenon_fighter_patrol', [
				ForcesRunner.jobShip('[0x80]', 'ship_xen_s_fighter_01_a'),
				ForcesRunner.jobShip('[0x81]', 'ship_xen_s_fighter_02_a'),
				ForcesRunner.jobShip('[0x82]', 'ship_xen_s_fighter_02_a'),
			]) +
			ForcesRunner.job('xenon_miner', [
				ForcesRunner.jobShip('[0x83]', 'ship_xen_m_miner_01_a', 'xenon', 'ship_m'),
			]) +
			ForcesRunner.job('argon_trader', [
				ForcesRunner.jobShip('[0x84]', 'ship_arg_m_trans_01_a', 'argon', 'ship_m'),
			]) +
			ForcesRunner.job('masstraffic_xenon_miners', []) +
			ForcesRunner.job('argon_patrol', []);
		const xenon = ForcesRunner.component(
			'class="ship_m" macro="ship_xen_m_corvette_01_a_macro" owner="xenon" id="[0x60]"'
		);
		const hostiles = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, xenon), jobs));

		expect(hostiles.jobs).toEqual([
			{ id: 'xenon_fighter_patrol', faction: 'xenon', waiting: 3, ship: 'ship_xen_s_fighter_02_a' },
			{ id: 'xenon_miner', faction: 'xenon', waiting: 1, ship: 'ship_xen_m_miner_01_a' },
			{ id: 'masstraffic_xenon_miners', faction: 'xenon', waiting: 0 },
		]);
		expect(hostiles.ships.map((x) => x.id)).toEqual(['[0x60]']);
	});

	it('reads only the selected factions', async () => {
		const ships =
			ForcesRunner.component('class="ship_m" macro="ship_xen_m_corvette_01_a_macro" owner="xenon" id="[0x60]"') +
			ForcesRunner.component('class="ship_m" macro="ship_kha_m_fighter_01_a_macro" owner="khaak" id="[0x61]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_fighter_01_a_macro" owner="argon" id="[0x62]"');
		const xml = ForcesRunner.save(ForcesRunner.sector(sector, ships));

		expect((await ForcesRunner.read(xml)).ships.map((x) => x.id)).toEqual(['[0x60]', '[0x61]']);
		expect((await ForcesRunner.read(xml, ['argon'])).ships.map((x) => x.id)).toEqual(['[0x62]']);
	});

	it("reads every faction with 'all', the player's ships with the names given them", async () => {
		const ships =
			ForcesRunner.component('class="ship_m" macro="ship_xen_m_corvette_01_a_macro" owner="xenon" id="[0x60]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_fighter_01_a_macro" owner="argon" id="[0x62]"') +
			ForcesRunner.component(
				'class="ship_s" macro="ship_arg_s_scout_01_a_macro" owner="player" name="Scout One" id="[0x63]"'
			) +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_scout_01_a_macro" id="[0x64]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_scout_01_a_macro" owner="" id="[0x65]"');
		const forces = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, ships)), 'all');

		expect(forces.ships.map((x) => [x.id, x.faction])).toEqual([
			['[0x60]', 'xenon'],
			['[0x62]', 'argon'],
			['[0x63]', 'player'],
		]);
		expect(forces.ships[2].name).toBe('Scout One');
		expect(forces.ships[0].name).toBeUndefined();
	});

	it("takes a waiting-less job's faction from its id, never the player's", async () => {
		const jobs =
			ForcesRunner.job('argon_patrol_x', []) +
			ForcesRunner.job('masstraffic_xenon_y', []) +
			ForcesRunner.job('player_thing', []);
		const ships =
			ForcesRunner.component('class="ship_m" macro="ship_xen_m_corvette_01_a_macro" owner="xenon" id="[0x60]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_fighter_01_a_macro" owner="argon" id="[0x62]"') +
			ForcesRunner.component('class="ship_s" macro="ship_arg_s_scout_01_a_macro" owner="player" id="[0x63]"');
		const xml = ForcesRunner.save(ForcesRunner.sector(sector, ships), jobs);

		expect((await ForcesRunner.read(xml, 'all')).jobs.map((x) => [x.id, x.faction])).toEqual([
			['argon_patrol_x', 'argon'],
			['masstraffic_xenon_y', 'xenon'],
		]);
		expect((await ForcesRunner.read(xml)).jobs.map((x) => x.id)).toEqual(['masstraffic_xenon_y']);
	});

	it('keeps an idle job only when its faction owns a read ship or station', async () => {
		const ships = ForcesRunner.component(
			'class="ship_m" macro="ship_xen_m_corvette_01_a_macro" owner="xenon" id="[0x60]"'
		);
		const jobs =
			ForcesRunner.job('dummy_job', []) +
			ForcesRunner.job('masstraffic_hab_x', []) +
			ForcesRunner.job('xenon_idle_patrol', []);
		const xml = ForcesRunner.save(ForcesRunner.sector(sector, ships), jobs);

		expect((await ForcesRunner.read(xml, 'all')).jobs.map((x) => [x.id, x.faction])).toEqual([
			['xenon_idle_patrol', 'xenon'],
		]);
	});

	it("takes the faction of a job whose waiting ships have no owner from the job's id", async () => {
		const ownerless = ForcesRunner.jobShip('[0x70]', 'xen_s_fighter', '');
		const xml = ForcesRunner.save('', ForcesRunner.job('masstraffic_xenon_z', [ownerless]));

		expect((await ForcesRunner.read(xml)).jobs.map((x) => [x.id, x.faction, x.waiting])).toEqual([
			['masstraffic_xenon_z', 'xenon', 1],
		]);
	});

	it('keeps the stock of a station without cargo empty', async () => {
		const station = ForcesRunner.component(
			'class="station" macro="landmarks_kha_nest_01_macro" code="KST-090" owner="khaak" knownto="player" id="[0x90]"',
			'<buildtasks build="[0x91]"/>'
		);
		const hostiles = await ForcesRunner.read(ForcesRunner.save(ForcesRunner.sector(sector, station)));

		expect(hostiles.stations).toEqual([
			{
				id: '[0x90]',
				code: 'KST-090',
				faction: 'khaak',
				macro: 'landmarks_kha_nest_01',
				sector: 'cluster_01_sector001',
				known: true,
				wreck: false,
				stock: {},
				builds: [],
			},
		]);
	});
});
