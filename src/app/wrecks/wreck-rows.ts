import type { SaveMap } from '../savegame/map/save-map-model';
import { SectorWrecks, type WreckSummary } from '../savegame/map/sector-wrecks';
import type { WreckScrap } from '../savegame/map/wreck-scrap';

/** A sector of the save with ship wrecks: the wrecks by size and by owner group, and the scrap they give. */
export interface WreckRow {
	/** sector id */
	id: string;
	name: string;
	/** owner in the save; `ownerless` when nobody owns it */
	owner: string;
	known: boolean;
	total: number;
	s: number;
	m: number;
	l: number;
	xl: number;
	xenon: number;
	khaak: number;
	other: number;
	/** the names of the raw scrap wares salvaging the wrecks gives */
	scrap: string;
	/** about how much Raw Scrap the wrecks give, the Kha'ak ones left out, see `WreckScrap` */
	rawScrap: number;
	/** the hours that Raw Scrap keeps one Scrap Processor module busy */
	hours: number;
}

/** The rows of the wrecks page: one per sector of the save that holds ship wrecks in space. */
export class WreckRows {
	/**
	 * @param name the sector's name
	 * @param wareName a ware's name
	 * @param estimate how much Raw Scrap the wrecks give
	 */
	static of(
		map: SaveMap,
		name: (sector: string) => string,
		wareName: (ware: string) => string,
		estimate: WreckScrap
	): WreckRow[] {
		const sectors = new Map(map.sectors.map((x) => [x.id, x]));
		return Object.entries(map.wrecks).flatMap(([id, byOwner]) => {
			const summary = SectorWrecks.summary(byOwner);
			if (!summary) {
				return [];
			}
			const sector = sectors.get(id);
			const wares = new Set(Object.keys(byOwner).map((x) => SectorWrecks.scrapWare(x)));
			const scrap = [SectorWrecks.RAW_SCRAP, SectorWrecks.RAW_KHAAK_SCRAP]
				.filter((x) => wares.has(x))
				.map(wareName);
			const rawScrap = estimate.units(byOwner);
			return [
				{
					...WreckRows.row(id, name(id), sector?.owner, sector?.known ?? false, summary, scrap),
					rawScrap,
					hours: estimate.hours(rawScrap),
				},
			];
		});
	}

	/** The wrecks of all rows and their Raw Scrap added up. */
	static total(
		rows: readonly WreckRow[]
	): Pick<WreckRow, 'total' | 'xenon' | 'khaak' | 'other' | 'rawScrap' | 'hours'> {
		return rows.reduce(
			(sum, x) => ({
				total: sum.total + x.total,
				xenon: sum.xenon + x.xenon,
				khaak: sum.khaak + x.khaak,
				other: sum.other + x.other,
				rawScrap: sum.rawScrap + x.rawScrap,
				hours: sum.hours + x.hours,
			}),
			{ total: 0, xenon: 0, khaak: 0, other: 0, rawScrap: 0, hours: 0 }
		);
	}

	private static row(
		id: string,
		name: string,
		owner: string | undefined,
		known: boolean,
		summary: WreckSummary,
		scrap: string[]
	): Omit<WreckRow, 'rawScrap' | 'hours'> {
		const [, s, m, l, xl] = summary.bySize;
		return {
			id,
			name,
			owner: owner ?? 'ownerless',
			known,
			total: summary.total,
			s,
			m,
			l,
			xl,
			xenon: summary.xenon,
			khaak: summary.khaak,
			other: summary.other,
			scrap: scrap.join(', '),
		};
	}
}
