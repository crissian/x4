import { describe, expect, it } from 'vitest';
import type { SaveMap } from '../savegame/map/save-map-model';
import { TradeRouteTesting } from '../trade/trade-route-testing';
import { EconomyTesting } from './economy-testing';
import { PlacementContext } from './placement-context';
import type { PlacementOptions } from './placement-model';
import { PlacementRecipes } from './placement-recipes';
import { PlacementScorer } from './placement-scorer';

const OPEN: PlacementOptions = { loop: 'open', jumps: 1, hideHostile: true, includePlayer: true };

/** The test sectors a <-> b <-> c with the given wrecks. */
function world(wrecks: SaveMap['wrecks']): PlacementContext {
	return new PlacementContext(
		EconomyTesting.economy([]),
		EconomyTesting.wares,
		new PlacementRecipes(EconomyTesting.wares, EconomyTesting.modules),
		EconomyTesting.SECTORS,
		{ ...TradeRouteTesting.map([]), wrecks },
		undefined
	);
}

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
});
