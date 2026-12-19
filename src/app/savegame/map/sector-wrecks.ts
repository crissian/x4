import type { SizeCounts } from './save-map-model';

/** The ship wrecks of one sector, added up. */
export interface WreckSummary {
	total: number;
	/** [xs, s, m, l, xl] */
	bySize: number[];
	/** wrecks of Xenon ships */
	xenon: number;
	/** wrecks of Kha'ak ships, the source of Allographyne Scrap */
	khaak: number;
	/** wrecks of all other ships */
	other: number;
}

/** Which wrecks to count: all of them, or those of Xenon, of Kha'ak or of every other owner. */
export type WreckGroup = 'all' | 'xenon' | 'khaak' | 'other';

/** Sums up the ship wrecks of a sector and tells which raw scrap they give. */
export class SectorWrecks {
	static readonly RAW_SCRAP = 'rawscrap';
	static readonly RAW_KHAAK_SCRAP = 'rawkhaakscrap';
	/** The wrecks a sector needs to count as a scrap source: a lone wreck or two is not worth sending a tug for. */
	static readonly MIN_SCRAP_WRECKS = 3;

	/** The sum of the wrecks by owner, or undefined when there are none. */
	static summary(byOwner: Readonly<Record<string, SizeCounts>> | undefined): WreckSummary | undefined {
		const summary: WreckSummary = { total: 0, bySize: [0, 0, 0, 0, 0], xenon: 0, khaak: 0, other: 0 };
		for (const [owner, counts] of Object.entries(byOwner ?? {})) {
			const count = counts.reduce((a, b) => a + b, 0);
			counts.forEach((x, i) => (summary.bySize[i] += x));
			summary.total += count;
			if (owner === 'xenon' || owner === 'khaak') {
				summary[owner] += count;
			} else {
				summary.other += count;
			}
		}
		return summary.total ? summary : undefined;
	}

	static readonly GROUPS: readonly WreckGroup[] = ['all', 'xenon', 'khaak', 'other'];

	/** The name of a group, e.g. for a picker. */
	static label(group: WreckGroup): string {
		switch (group) {
			case 'all':
				return $localize`:wrecks of every owner:All wrecks`;
			case 'xenon':
				return $localize`:wrecks of Xenon ships:Xenon wrecks`;
			case 'khaak':
				return $localize`:wrecks of Kha'ak ships:Kha'ak wrecks`;
			case 'other':
				return $localize`:wrecks of all other ships:Other wrecks`;
		}
	}

	/** The wrecks of the group in the summary. */
	static count(summary: WreckSummary | undefined, group: WreckGroup): number {
		return summary ? (group === 'all' ? summary.total : summary[group]) : 0;
	}

	/** The non-zero groups of the wrecks, e.g. "Xenon 5, Kha'ak 2, other 3"; `name` gives a faction's name. */
	static split(summary: WreckSummary, name: (faction: string) => string): string {
		return [
			summary.xenon ? `${name('xenon')} ${summary.xenon}` : '',
			summary.khaak ? `${name('khaak')} ${summary.khaak}` : '',
			summary.other ? $localize`:wrecks of the other factions:other ${summary.other}:count:` : '',
		]
			.filter((x) => x)
			.join(', ');
	}

	/** The raw scrap a wreck of the owner's ship gives when processed. */
	/** A raw scrap ware: salvaged from wrecks by tugs, not mined. */
	static isScrap(ware: string): boolean {
		return ware === SectorWrecks.RAW_SCRAP || ware === SectorWrecks.RAW_KHAAK_SCRAP;
	}

	static scrapWare(owner: string): string {
		return owner === 'khaak' ? SectorWrecks.RAW_KHAAK_SCRAP : SectorWrecks.RAW_SCRAP;
	}

	/** The raw scrap wares the sector has enough wrecks of to count as a source. */
	static scrapWares(byOwner: Readonly<Record<string, SizeCounts>> | undefined): string[] {
		const counts = new Map<string, number>();
		for (const [owner, sizes] of Object.entries(byOwner ?? {})) {
			const ware = SectorWrecks.scrapWare(owner);
			counts.set(ware, (counts.get(ware) ?? 0) + sizes.reduce((a, b) => a + b, 0));
		}
		return [...counts].filter(([, count]) => count >= SectorWrecks.MIN_SCRAP_WRECKS).map(([ware]) => ware);
	}
}
