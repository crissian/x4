import type { SaveMap } from '../savegame/map/save-map-model';
import { SectorWrecks, type WreckSummary } from '../savegame/map/sector-wrecks';

/** A sector of the save with ship wrecks: the wrecks by size and by owner group, and the scrap they give. */
export interface WreckRow {
	/** sector id */
	id: string;
	name: string;
	/** owner in the save; '' when nobody owns it */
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
}

/** The rows of the wrecks page: one per sector of the save that holds ship wrecks in space. */
export class WreckRows {
	/**
	 * @param name the sector's name
	 * @param wareName a ware's name
	 */
	static of(map: SaveMap, name: (sector: string) => string, wareName: (ware: string) => string): WreckRow[] {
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
			return [WreckRows.row(id, name(id), sector?.owner, sector?.known ?? false, summary, scrap)];
		});
	}

	/** The wrecks of all rows added up. */
	static total(rows: readonly WreckRow[]): Pick<WreckRow, 'total' | 'xenon' | 'khaak' | 'other'> {
		return rows.reduce(
			(sum, x) => ({
				total: sum.total + x.total,
				xenon: sum.xenon + x.xenon,
				khaak: sum.khaak + x.khaak,
				other: sum.other + x.other,
			}),
			{ total: 0, xenon: 0, khaak: 0, other: 0 }
		);
	}

	private static row(
		id: string,
		name: string,
		owner: string | undefined,
		known: boolean,
		summary: WreckSummary,
		scrap: string[]
	): WreckRow {
		const [, s, m, l, xl] = summary.bySize;
		return {
			id,
			name,
			owner: owner === 'ownerless' ? '' : (owner ?? ''),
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
