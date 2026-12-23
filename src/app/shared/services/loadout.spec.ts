import { TestBed } from '@angular/core/testing';
import { EquipmentService } from './equipment.service';
import { Loadouts } from './loadout';
import { LoadoutMissiles } from './loadout-missiles';
import { ShipPerformance } from './ship-performance';
import { ShipService } from './ship.service';
import { ShipStatsService } from './ship-stats.service';

describe('loadout', () => {
	const equipment = new EquipmentService();
	const ships = new ShipService();
	const all = equipment.getEntities();
	const get = (id: string) => equipment.getEntity(id)!;

	it('matches equipment to slots by connection tags', () => {
		const fighter = ships.getEntity('ship_arg_s_fighter_01_a')!;
		const laser = get('weapon_gen_s_laser_01_mk1');
		const mLaser = get('weapon_gen_m_laser_01_mk1');

		expect(Loadouts.fits(laser, fighter.weapons![0])).toBe(true);
		expect(Loadouts.fits(mLaser, fighter.weapons![0])).toBe(false);
	});

	it('finds options for every slot group of common ships', () => {
		for (const id of ['ship_arg_s_fighter_01_a', 'ship_arg_m_trans_container_01_a', 'ship_arg_l_destroyer_01_a']) {
			const groups = Loadouts.slotGroups(ships.getEntity(id)!, all);
			expect(groups.some((g) => g.kind === 'engines')).toBe(true);
			expect(groups.some((g) => g.kind === 'shields')).toBe(true);
			expect(groups.every((g) => g.options.length > 0)).toBe(true);
		}
	});

	// the game files give these no ware group (#180)
	it('offers the Terran engines and the Split weapons', () => {
		const engine = get('engine_ter_l_travel_01_mk1');
		const weapon = get('weapon_spl_s_gatling_01_mk1');
		const destroyer = ships.getEntity('ship_arg_l_destroyer_01_a')!;
		const fighter = ships.getEntity('ship_arg_s_fighter_01_a')!;

		expect(Loadouts.slotGroups(destroyer, all).find((g) => g.kind === 'engines')!.options).toContain(engine);
		expect(Loadouts.slotGroups(fighter, all).some((g) => g.kind === 'weapons' && g.options.includes(weapon))).toBe(true);
	});

	it('computes speed as thrust / drag', () => {
		const ship = ships.getEntity('ship_arg_s_fighter_01_a')!;
		const engine = get('engine_arg_s_allround_01_mk1');
		const speeds = ShipPerformance.flightSpeeds(ship, engine);

		const expected = (engine.thrust!.forward * ship.engines.length) / ship.drag.forward;
		expect(speeds.speed).toBeCloseTo(expected);
		expect(speeds.boost).toBeCloseTo(expected * engine.boost!.thrust);
		expect(speeds.travel).toBeCloseTo(expected * engine.travel!.thrust);
		// sanity: a scout-class fighter flies a few hundred m/s
		expect(speeds.speed).toBeGreaterThan(100);
		expect(speeds.speed).toBeLessThan(1000);
	});

	it('computes projectile damage per second from the fire rate', () => {
		const stats = ShipPerformance.weaponStats({ damage: 55, amount: 1, speed: 5000, lifetime: 0.8, range: 4000, rate: 8 });
		expect(stats.burstDps).toBeCloseTo(440);
		expect(stats.sustainedDps).toBeCloseTo(440);
	});

	it('accounts for magazine reloads', () => {
		// 8 shots at 1 per 1.4 s = 11.2 s firing, then 7 s reload
		const stats = ShipPerformance.weaponStats({ damage: 380, amount: 1, speed: 5000, lifetime: 1, range: 5000, reload: 1.4, magazine: { size: 8, reload: 7 } });
		expect(stats.burstDps).toBeCloseTo(380 / 1.4);
		expect(stats.sustainedDps).toBeCloseTo((380 / 1.4) * (11.2 / 18.2));
	});

	it('treats beams as damage per second while firing', () => {
		const stats = ShipPerformance.weaponStats({ damage: 147, amount: 1, speed: 3e8, lifetime: 3, range: 5000, beam: true, reload: 5 });
		expect(stats.burstDps).toBeCloseTo(147);
		expect(stats.sustainedDps).toBeCloseTo(147 * (3 / 5));
	});

	it('reduces sustained damage when the weapon overheats', () => {
		const weapon = {
			damage: 100,
			amount: 1,
			speed: 1000,
			lifetime: 1,
			range: 1000,
			rate: 10,
			heat: { shot: 200, overheat: 10000, coolRate: 1000, coolDelay: 1, overheatCoolDelay: 2, reenable: 8000 },
		};
		const stats = ShipPerformance.weaponStats(weapon);
		// heats 2000 - 1000 = 1000 per second
		expect(stats.timeToOverheat).toBeCloseTo(10);
		// 2 s firing from 8000 to 10000, then 2 s delay + 2 s cooling
		expect(stats.sustainedDps).toBeCloseTo(1000 * (2 / 6));
	});

	it('totals a loadout and the wares to build it', () => {
		const ship = ships.getEntity('ship_arg_m_trans_container_01_a')!;
		const groups = Loadouts.slotGroups(ship, all);
		const loadout = Loadouts.bestLoadout(groups, (x) => x.price?.avg ?? 0);
		const stats = Loadouts.loadoutStats(ship, groups, loadout, get);

		expect(stats.speeds.speed).toBeGreaterThan(0);
		expect(stats.shield).toBeGreaterThan(0);
		expect(stats.equipmentPrice.avg).toBeGreaterThan(0);

		const wares = Loadouts.buildWares(ship, stats.counts, get);
		expect(wares.get('hullparts')).toBeGreaterThan(0);
		expect(wares.get('energycells')).toBeGreaterThan(0);
	});

	it('maps relations to the reputation shown in game', () => {
		expect(Loadouts.relationToReputation(0.1)).toBe(20);
		expect(Loadouts.relationToReputation(0.01)).toBe(10);
		expect(Loadouts.relationToReputation(-0.01)).toBe(-10);
		expect(Loadouts.relationToReputation(1)).toBe(30);
	});

	describe('share codes', () => {
		const nova = ships.getEntity('ship_arg_s_fighter_01_a')!;
		const stats = () => TestBed.inject(ShipStatsService);
		const groups = Loadouts.slotGroups(nova, all);
		const thrusters = groups.at(-1)!;
		const launcherGroup = groups.find((g) => LoadoutMissiles.isLauncherGroup(g))!;

		it('adds one thruster group last', () => {
			expect(thrusters.kind).toBe('thrusters');
			expect(thrusters.slots.length).toBe(1);
			expect(thrusters.options.every((x) => x.thruster)).toBe(true);
		});

		it('decodes a code made before thrusters to the same equipment plus the combat thruster', () => {
			const legacy = 'engine_arg_s_combat_01_mk1.shield_arg_s_standard_01_mk1.weapon_gen_s_laser_01_mk1.weapon_gen_s_laser_01_mk1.weapon_gen_s_guided_02_mk1';
			const loadout = stats().decode(nova, legacy)!;

			expect(groups.slice(0, -1).map((g) => loadout[g.key])).toEqual(legacy.split('.'));
			expect(loadout[thrusters.key]).toBeDefined();
			expect(loadout[thrusters.key]).toBe(stats().preset(nova, 'combat')[thrusters.key]);
			expect(loadout[LoadoutMissiles.key(launcherGroup)]).toBeUndefined();
		});

		it('round-trips the thruster and missile choices', () => {
			const loadout = {
				...stats().preset(nova, 'combat'),
				[launcherGroup.key]: 'weapon_gen_s_guided_02_mk1',
				[LoadoutMissiles.key(launcherGroup)]: 'missile_gen_s_swarm_01_mk1',
				[thrusters.key]: 'thruster_gen_s_allround_01_mk2',
			};
			const code = stats().encode(nova, loadout);

			expect(code.endsWith('.thruster_gen_s_allround_01_mk2.missile_gen_s_swarm_01_mk1')).toBe(true);
			expect(stats().decode(nova, code)).toEqual(loadout);
		});

		it('ignores missiles the launcher does not accept', () => {
			const code = stats().encode(nova, { [launcherGroup.key]: 'weapon_gen_s_guided_02_mk1', [LoadoutMissiles.key(launcherGroup)]: 'missile_gen_s_dumbfire_01_mk1' });
			expect(stats().decode(nova, code)![LoadoutMissiles.key(launcherGroup)]).toBeUndefined();
		});

		it('counts the thruster once in the totals', () => {
			const loadout = { [thrusters.key]: 'thruster_gen_s_combat_01_mk1' };
			const result = Loadouts.loadoutStats(nova, groups, loadout, get);

			expect(result.counts.get('thruster_gen_s_combat_01_mk1')).toBe(1);
			expect(result.equipmentPrice.avg).toBe(get('thruster_gen_s_combat_01_mk1').price!.avg);
			expect(result.handling.strafeH).toBeCloseTo(88);
		});
	});
});
