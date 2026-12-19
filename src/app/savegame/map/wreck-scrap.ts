import { ModuleTypes } from '../../shared/services/data/module-types-data';
import { ProductionMethods } from '../../shared/services/data/production-method-data';
import { Size } from '../../shared/services/data/size-data';
import type { Ship, StationModule } from '../../shared/services/model/model';
import type { SizeCounts } from './save-map-model';
import { SectorWrecks } from './sector-wrecks';

/** What the Raw Scrap estimate reads of a ship: its size, race and build resources. */
export type WreckScrapShip = Pick<Ship, 'size' | 'race' | 'production'>;

/**
 * About how much Raw Scrap wrecks give, and how long it keeps a Scrap Processor busy. The game makes Raw Scrap worth
 * the build resources of what is salvaged (libraries/parameters.xml, economy/scrap), so a wreck gives the average
 * build resource value of the ships of its size, at average prices, over the average Raw Scrap price; Xenon ships
 * are averaged apart from the others. Kha'ak ships have no build resources: their Allographyne Scrap is not known.
 */
export class WreckScrap {
	/** Sizes in the order of `SizeCounts`. */
	static readonly SIZES: readonly string[] = [Size.extrasmall, Size.small, Size.medium, Size.large, Size.extralarge];
	static readonly NONE = new WreckScrap([], () => 0, []);

	/** Raw Scrap per wreck by size, for Xenon wrecks and for all the others. */
	private readonly xenon: number[];
	private readonly other: number[];
	/** Raw Scrap one Scrap Processor module processes per hour; 0 when the game data has none. */
	readonly processorPerHour: number;
	/** The id of the Scrap Processor module, to name it; undefined when the game data has none. */
	readonly processor?: string;

	/**
	 * @param ships the ships of the game data, with their build resources
	 * @param price the average price of a ware
	 * @param modules the station modules, for the Scrap Processor
	 */
	constructor(
		ships: readonly WreckScrapShip[],
		price: (ware: string) => number,
		modules: readonly Pick<StationModule, 'id' | 'type' | 'processing'>[]
	) {
		const scrapPrice = price(SectorWrecks.RAW_SCRAP);
		const average = (xenon: boolean) =>
			WreckScrap.SIZES.map((size) => {
				const values = ships
					.filter((x) => x.size === size && (x.race?.id === 'xenon') === xenon && x.race?.id !== 'khaak')
					.map((x) => (x.production?.[0]?.wares ?? []).reduce((sum, y) => sum + y.amount * price(y.ware), 0))
					.filter((x) => x > 0);
				const value = values.reduce((sum, x) => sum + x, 0) / (values.length || 1);
				return scrapPrice > 0 ? value / scrapPrice : 0;
			});
		this.xenon = average(true);
		this.other = average(false);
		const processor = WreckScrap.processorOf(modules);
		this.processorPerHour = processor?.perHour ?? 0;
		this.processor = processor?.id;
	}

	/** The module processing Raw Scrap into Scrap Metal, and the Raw Scrap it takes per hour. */
	private static processorOf(
		modules: readonly Pick<StationModule, 'id' | 'type' | 'processing'>[]
	): { id: string; perHour: number } | undefined {
		for (const module of modules) {
			if (module.type !== ModuleTypes.processingmodule) {
				continue;
			}
			for (const { ware, amount } of module.processing ?? []) {
				const production = ware.production?.find((x) => x.method === ProductionMethods.processing);
				const input = production?.wares.find((x) => x.ware === SectorWrecks.RAW_SCRAP);
				if (production && input) {
					return { id: module.id, perHour: input.amount * amount * (3600 / production.time) };
				}
			}
		}
		return undefined;
	}

	/** Raw Scrap the wrecks of one owner and size give; undefined for Kha'ak wrecks, which give another scrap. */
	perWreck(owner: string, size: number): number | undefined {
		if (SectorWrecks.scrapWare(owner) !== SectorWrecks.RAW_SCRAP) {
			return undefined;
		}
		return (owner === 'xenon' ? this.xenon : this.other)[size] ?? 0;
	}

	/** Raw Scrap the wrecks of a sector give, the Kha'ak ones left out. */
	units(byOwner: Record<string, SizeCounts> | undefined): number {
		let sum = 0;
		for (const [owner, counts] of Object.entries(byOwner ?? {})) {
			counts.forEach((count, size) => (sum += count * (this.perWreck(owner, size) ?? 0)));
		}
		return sum;
	}

	/** Hours `units` of Raw Scrap keep one Scrap Processor module busy; 0 without one. */
	hours(units: number): number {
		return this.processorPerHour > 0 ? units / this.processorPerHour : 0;
	}
}
