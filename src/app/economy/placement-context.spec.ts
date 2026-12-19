import { describe, expect, it } from 'vitest';
import type { SaveMap, SaveStation } from '../savegame/map/save-map-model';
import { WreckScrap } from '../savegame/map/wreck-scrap';
import { ShipListService } from '../shared/services/ship-list.service';
import { ShipService } from '../shared/services/ship.service';
import { TradeRouteTesting } from '../trade/trade-route-testing';
import { EconomyTesting } from './economy-testing';
import { PlacementContext } from './placement-context';
import type { PlacementOptions } from './placement-model';
import { PlacementRecipes } from './placement-recipes';
import { PlacementScorer } from './placement-scorer';

const OPEN: PlacementOptions = { loop: 'open', jumps: 1, hideHostile: true, includePlayer: true };
const CLOSED: PlacementOptions = { ...OPEN, loop: 'closed' };
const SCRAP = 'scrapmetal';
const PROCESSOR = 'proc_gen_scrapworks';
/** uses scrap metal to make hull parts and claytronics */
const RECYCLER = 'prod_gen_scrap_recycler';
const estimate = new WreckScrap(
	new ShipService().getEntities(),
	(id) => EconomyTesting.price(id),
	EconomyTesting.modules.getEntities()
);

/** The test sectors a <-> b <-> c with the given wrecks and stations. */
function world(wrecks: SaveMap['wrecks'], stations: SaveStation[] = []): PlacementContext {
	return new PlacementContext(
		EconomyTesting.economy(stations),
		EconomyTesting.wares,
		new PlacementRecipes(EconomyTesting.wares, EconomyTesting.modules),
		EconomyTesting.SECTORS,
		{ ...TradeRouteTesting.map(stations), wrecks },
		undefined,
		new Set(),
		new ShipListService().getEntities(),
		estimate
	);
}

const station = (code: string, sector: string, module: string, count = 1) =>
	EconomyTesting.station(code, sector, { modules: [module], moduleCounts: [count] });

describe('PlacementContext', () => {
	it('counts a sector with enough wrecks as a field of their raw scrap', () => {
		const context = world({ a: { xenon: [0, 2, 1, 0, 0], khaak: [0, 1, 0, 0, 0] }, c: { khaak: [0, 3, 0, 0, 0] } });
		expect(context.fieldSectors('rawscrap')).toEqual(['a']);
		expect(context.fieldSectors('rawkhaakscrap')).toEqual(['c']);
	});

	it('finds the raw scrap of a scrap processor in reach of wrecks', () => {
		const raw = (sector: string, context: PlacementContext) =>
			PlacementScorer.inputs(context, 'scrapmetal', sector, OPEN).find((x) => x.ware === 'rawscrap');
		const context = world({ a: { argon: [0, 0, 2, 1, 0] } });
		expect(raw('b', context)).toMatchObject({ mined: true, covered: true });
		expect(raw('c', context)).toMatchObject({ mined: true, covered: false });
		expect(raw('b', world({}))).toMatchObject({ covered: false });
	});

	it('does not count what scrap processors make, only what is used', () => {
		const context = world({}, [station('P', 'a', PROCESSOR), station('R', 'a', RECYCLER, 4)]);
		expect(context.economy.wareStations(SCRAP).some((x) => x.produced > 0)).toBe(true);
		expect(context.localNet(SCRAP, OPEN).get('a')).toBeLessThan(0);
		expect(context.localProduced(SCRAP, OPEN).size).toBe(0);
		expect(context.localNet('energycells', OPEN).get('a')).toBeLessThan(0);
	});

	it('suggests a scrap processor near the wrecks, with their stock and without miners or tugs', () => {
		// the recyclers use 9000 Scrap Metal an hour: one processor's worth
		const wrecks = { a: { argon: [0, 4, 2, 1, 4] as SaveMap['wrecks'][string][string] } };
		const context = world(wrecks, [station('R', 'a', RECYCLER, 4)]);
		const spot = PlacementScorer.spot(context, SCRAP, 'a', CLOSED)!;
		expect(spot.modules).toBe(1);
		expect(spot.miners.some((x) => x.ware === 'rawscrap')).toBe(false);
		expect(Number.isFinite(spot.buildCost)).toBe(true);
		const units = estimate.units(wrecks.a);
		expect(units).toBeGreaterThan(0);
		const [salvage] = spot.salvage;
		expect(salvage).toMatchObject({ ware: 'rawscrap', wrecks: 11 });
		expect(salvage.units).toBeCloseTo(units);
		expect(salvage.hours).toBeCloseTo(units / (spot.modules * estimate.processorPerHour));

		const open = PlacementScorer.spot(context, SCRAP, 'a', OPEN)!;
		expect(open.salvage[0].hours).toBeCloseTo(units / (open.modules * estimate.processorPerHour));
		expect(PlacementScorer.spot(context, 'hullparts', 'a', OPEN)?.salvage ?? []).toEqual([]);
		expect(salvage.hours).toBeGreaterThanOrEqual(spot.payback);
	});

	it('leaves out a scrap processor that the wrecks within reach do not pay for', () => {
		const few = world({ a: { argon: [0, 1, 0, 0, 0] } }, [station('R', 'a', RECYCLER, 4)]);
		expect(PlacementScorer.spot(few, SCRAP, 'a', CLOSED)).toBeUndefined();
		expect(PlacementScorer.spot(few, SCRAP, 'a', OPEN)).toBeUndefined();
		expect(PlacementScorer.paidBySalvage([{ ware: 'rawkhaakscrap', wrecks: 1 }], 10)).toBe(true);
		expect(PlacementScorer.paidBySalvage([{ ware: 'rawkhaakscrap', wrecks: 0 }], 10)).toBe(false);
		expect(PlacementScorer.paidBySalvage([{ ware: 'rawscrap', wrecks: 1, units: 1, hours: 0.5 }], 1)).toBe(false);
	});

	it("counts the Kha'ak wrecks for Allographyne Scrap, whose amount is not known", () => {
		const context = world({ a: { khaak: [0, 5, 0, 0, 0] } });
		const salvage = PlacementScorer.salvage(context, 'a', 1, [{ ware: 'rawkhaakscrap', amount: 3000 }], 1);
		expect(salvage).toEqual([{ ware: 'rawkhaakscrap', wrecks: 5 }]);
	});
});
