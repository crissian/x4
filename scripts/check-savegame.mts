// Dev only: node-side check of the savegame reader. Run: npm run check-savegame -- <save.xml.gz>...
// Bundled as ESM with esbuild (like `npm run llm`): the data files use top-level await, which tsx can't run as CJS.
import { openAsBlob } from 'node:fs';
import { SavegameReader } from '../src/app/savegame/read-savegame';
import { SaveForces } from '../src/app/savegame/forces/save-forces-model';
import { SaveMap, SaveRelations } from '../src/app/savegame/map/save-map-model';
import { Economy } from '../src/app/economy/economy';
import { WareClasses } from '../src/app/economy/ware-classes';
import { ModuleService } from '../src/app/shared/services/module.service';
import { ShipService } from '../src/app/shared/services/ship.service';
import { WareService } from '../src/app/shared/services/ware.service';
import { Sectors } from '../src/app/shared/services/data/sectors-data';
import { AllWares } from '../src/app/shared/services/data/wares-data';
import type { Sector, Ware } from '../src/app/shared/services/model/model';
import { TradeRouteFinder } from '../src/app/trade/trade-route-finder';
import { TradeShips } from '../src/app/trade/trade-ships';

class CheckSavegame {
	static async run(paths: string[]): Promise<void> {
		for (const path of paths) {
			await CheckSavegame.check(path);
		}
	}

	private static async check(path: string): Promise<void> {
		const blob = await openAsBlob(path);
		const started = performance.now();
		try {
			const { info, data } = await SavegameReader.read(blob.stream() as ReadableStream<Uint8Array>, {
				size: blob.size,
			});
			const seconds = ((performance.now() - started) / 1000).toFixed(1);
			console.log(path);
			console.log(
				`  player ${info.playerName}, version ${info.gameVersion}, guid ${info.guid}, saveName ${info.saveName}`
			);
			console.log(`  extractors: ${Object.keys(data).join(', ') || '(none)'}; ${seconds} s`);
			const map = data['map'] as SaveMap | undefined;
			const relations = data['relations'] as SaveRelations | undefined;
			if (map) {
				CheckSavegame.printMap(map);
				CheckSavegame.printRoutes(map, relations);
				CheckSavegame.printEconomy(map);
			}
			const forces = data['forces'] as SaveForces | undefined;
			if (forces) {
				CheckSavegame.printForces(forces);
			}
			if (relations) {
				const hostile = Object.entries(relations)
					.filter(([, value]) => value <= -0.01)
					.map(([faction, value]) => `${faction} ${Number(value.toFixed(3))}`);
				console.log(`  relations: ${Object.keys(relations).length} factions, hostile: ${hostile.join(', ')}`);
			}
		} catch (error) {
			console.log(path);
			console.log(`  ERROR ${error instanceof Error ? error.message : error}`);
		}
	}

	/** One line per faction with ships, stations or jobs in the forces data. */
	private static printForces(forces: SaveForces): void {
		const factions = [
			...new Set([...forces.ships, ...forces.stations, ...forces.jobs].map((x) => x.faction)),
		].sort();
		const parts = factions.map((faction) => {
			const stations = forces.stations.filter((x) => x.faction === faction);
			const waiting = forces.jobs.filter((x) => x.faction === faction).reduce((sum, x) => sum + x.waiting, 0);
			const builds = stations.reduce((sum, x) => sum + x.builds.length, 0);
			return (
				`${faction} ${forces.ships.filter((x) => x.faction === faction).length} ships / ` +
				`${stations.length} stations / ${waiting} jobs waiting / ${builds} builds`
			);
		});
		console.log(`  forces: ${parts.join('; ') || '(none)'}`);
	}

	private static printMap(map: SaveMap): void {
		const ships = Object.values(map.playerShips).reduce(
			(sum, counts) => sum + counts.reduce((a, b) => a + b, 0),
			0
		);
		console.log(`  map: ${map.sectors.length} sectors, ${map.stations.length} stations, ${ships} player ships`);
		const kb = (JSON.stringify(map).length / 1024).toFixed(0);
		console.log(`  map data: ${kb} kB as JSON`);
		const offers = map.stations.flatMap((x) => x.offers ?? []);
		const trading = map.stations.filter((x) => x.offers?.length).length;
		const sells = offers.filter((x) => x.sell).length;
		const playerOnly = offers.filter((x) => x.playerOnly).length;
		const stalled = map.stations.filter((x) => x.stalled?.length);
		const lines = stalled.flatMap((x) => x.stalled ?? []).length;
		const own = stalled.filter((x) => x.owner === 'player').map((x) => x.code);
		console.log(`  stalled lines: ${lines} at ${stalled.length} stations; own: ${own.join(', ') || '(none)'}`);
		console.log(`  offers: ${offers.length} (${sells} sell, ${playerOnly} player only) at ${trading} stations`);
		const sample =
			map.stations.find((x) => x.code === process.env['STATION']) ?? map.stations.find((x) => x.offers?.length);
		if (sample) {
			console.log(`  sample ${JSON.stringify(sample)}`);
		}
	}

	/** The galaxy shortages and surpluses, and how long the economy takes to work out. */
	private static printEconomy(map: SaveMap): void {
		const sectors = Sectors.all as unknown as Sector[];
		const wares = new WareService();
		let started = performance.now();
		const modules = new ModuleService();
		const building = WareClasses.buildingMaterials(
			new ShipService().getEntities(),
			modules.getEntities(),
			wares.getEntities()
		);
		const economy = new Economy(map, wares, modules, sectors, building);
		const flowsMs = performance.now() - started;
		started = performance.now();
		const rows = economy.rows();
		const aggregateMs = performance.now() - started;
		const ware = process.env['WARE'] ?? 'energycells';
		started = performance.now();
		const near = economy.balances(ware, 3);
		const nearMs = performance.now() - started;
		const spread = [...near.values()].filter((x) => x.net !== 0).length;
		console.log(
			`  economy: ${economy.stations.length} stations, flows ${flowsMs.toFixed(0)} ms, galaxy ${aggregateMs.toFixed(0)} ms ` +
				`(first full ${(flowsMs + aggregateMs).toFixed(0)} ms), ${ware} within 3 jumps ${nearMs.toFixed(0)} ms ` +
				`(${spread} of ${near.size} sectors not zero)`
		);
		const noPrice = [...new Set(map.stations.flatMap((x) => x.offers ?? []).map((x) => x.ware))].filter(
			(id) => !wares.getEntity(id)?.price.avg
		);
		console.log(`  building materials only: ${[...building.only].sort().join(' ')}`);
		console.log(`  building materials also used by factories: ${[...building.partly].sort().join(' ')}`);
		console.log(`  wares with offers but no price: ${noPrice.join(', ') || '(none)'}`);
		const line = (x: (typeof rows)[number]) =>
			`    ${x.ware.padEnd(22)} net ${Math.round(x.net).toString().padStart(9)}/h value ${Math.round(x.value)
				.toString()
				.padStart(
					11
				)} Cr/h index ${x.priceIndex === undefined ? '-' : x.priceIndex.toFixed(0)} ${x.diagnosis.kind}`;
		const byValue = [...rows].sort((a, b) => a.value - b.value);
		console.log('  top shortages (value per hour):');
		byValue.slice(0, 10).forEach((x) => console.log(line(x)));
		console.log('  top surpluses (value per hour):');
		byValue
			.slice(-10)
			.reverse()
			.forEach((x) => console.log(line(x)));
	}

	/** The top routes of the default custom ship, and how long finding them takes. */
	private static printRoutes(map: SaveMap, relations: SaveRelations | undefined): void {
		const ids = new Set(map.sectors.map((x) => x.id));
		const sectors = (Sectors.all as unknown as Sector[]).filter((x) => ids.has(x.id));
		const wares = new Map((AllWares as unknown as Ware[]).map((x) => [x.id, x]));
		const input = {
			map,
			relations,
			sectors,
			ware: (id: string) => {
				const ware = wares.get(id);
				return ware ? TradeShips.wareInfo(ware) : undefined;
			},
			ship: TradeShips.CUSTOM,
			filters: { hideHostile: true, playerOnly: false, hideIllegal: false },
		};
		const started = performance.now();
		const result = TradeRouteFinder.find(input);
		const ms = performance.now() - started;
		console.log(`  trade routes: ${result.total} found, find ${ms.toFixed(0)} ms`);
		const hidden = TradeRouteFinder.find({ ...input, filters: { ...input.filters, hideIllegal: true } });
		// the finder keeps the top routes only, so the illegal ones are counted ware by ware
		const illegal = [...wares.values()]
			.filter((x) => x.illegal?.length)
			.flatMap((x) => TradeRouteFinder.find({ ...input, filters: { ...input.filters, ware: x.id } }).routes)
			.filter((x) => x.illegalSectors.length);
		const ends = (x: (typeof illegal)[number]) =>
			x.illegalSectors.some((id) => id === x.seller.sector || id === x.buyer.sector);
		console.log(
			`  illegal: ${result.total - hidden.total} of ${result.total} routes; ` +
				`${illegal.filter((x) => !ends(x)).length} of the ${illegal.length} top ones by illegal ware are by transit only`
		);
		for (const route of result.routes.slice(0, 10)) {
			console.log(
				`    ${route.ware} ${route.seller.code} > ${route.buyer.code} margin ${route.margin} x ${route.units}` +
					` = ${Math.round(route.profit)} Cr, ${route.jumps} jumps, ${Math.round(route.seconds)} s,` +
					` ${Math.round(route.profitPerMinute)} Cr/min`
			);
		}
	}
}

await CheckSavegame.run(process.argv.slice(2));
