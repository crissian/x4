import type { WareStationFlow } from '../economy/economy-model';
import type { SaveOffer, SaveRelations, SaveStation } from '../savegame/map/save-map-model';
import { StationStalls } from '../savegame/map/station-stalls';
import { TradeRouteFinder } from '../trade/trade-route-finder';

/** An offer of a station for the ware. */
export interface StationOffer {
	station: SaveStation;
	price: number;
	amount: number;
	/** owned by a faction hostile to the player */
	hostile: boolean;
}

/** A station with production lines waiting for the ware. */
export interface StalledStation {
	station: SaveStation;
	lines: number;
	/** in-game seconds: when the first of those lines began to wait for it */
	since: number;
	/** how much of the ware the station offers to buy; undefined without an offer */
	wanted?: number;
}

/** What the detail panel lists about a ware: the biggest producers and consumers, the stalled stations, the best offers. */
export class SupplyDemandDetail {
	/** Stations listed per group. */
	static readonly TOP = 5;

	/** The stations that make the most of the ware per hour. */
	static producers(flows: readonly WareStationFlow[]): WareStationFlow[] {
		return flows
			.filter((x) => x.produced > 0)
			.sort((a, b) => b.produced - a.produced)
			.slice(0, SupplyDemandDetail.TOP);
	}

	/** The stations that use the most of the ware per hour. */
	static consumers(flows: readonly WareStationFlow[]): WareStationFlow[] {
		return flows
			.filter((x) => x.consumed > 0)
			.sort((a, b) => b.consumed - a.consumed)
			.slice(0, SupplyDemandDetail.TOP);
	}

	/** Every station with lines waiting for the ware: most lines first, then the longest wait. */
	static stalled(stations: readonly SaveStation[], ware: string): StalledStation[] {
		return stations
			.flatMap((station) => {
				const stall = StationStalls.byWare(station).find((x) => x.ware === ware);
				if (!stall) {
					return [];
				}
				const offer = station.offers?.find((x) => SupplyDemandDetail.counts(x, ware, false));
				return [{ station, lines: stall.lines, since: stall.since, wanted: offer?.amount }];
			})
			.sort(StationStalls.compare);
	}

	/**
	 * The best offers of the ware at the stations: the cheapest ones to buy from (`sell`) or the best paying ones
	 * to sell to. Shady offers restricted to the player are left out, as in the market columns. With `hideHostile`, so
	 * are the stations of factions hostile to the player, who don't trade with the player: the Xenon always among
	 * them (libraries/factions.xml:695-698, relations locked at -1, tag "notradeoffer"). Otherwise they are marked.
	 */
	static offers(
		stations: readonly SaveStation[],
		ware: string,
		sell: boolean,
		relations?: SaveRelations,
		hideHostile = true
	): StationOffer[] {
		const found: StationOffer[] = [];
		for (const station of stations) {
			const hostile = TradeRouteFinder.isHostile(station.owner, relations);
			if (hostile && hideHostile) {
				continue;
			}
			for (const offer of station.offers ?? []) {
				if (SupplyDemandDetail.counts(offer, ware, sell)) {
					found.push({ station, price: offer.price, amount: offer.amount, hostile });
				}
			}
		}
		return found.sort((a, b) => (sell ? a.price - b.price : b.price - a.price)).slice(0, SupplyDemandDetail.TOP);
	}

	private static counts(offer: SaveOffer, ware: string, sell: boolean): boolean {
		return offer.ware === ware && offer.sell === sell && !offer.playerOnly && offer.amount > 0;
	}
}
