import { describe, expect, it } from 'vitest';
import { SectorWrecks } from './sector-wrecks';

describe('SectorWrecks', () => {
	it('adds the wrecks up by size and by Xenon, Kha’ak and the rest', () => {
		expect(
			SectorWrecks.summary({
				xenon: [0, 2, 0, 1, 0],
				khaak: [0, 0, 1, 0, 0],
				argon: [0, 1, 0, 0, 0],
				player: [0, 0, 1, 0, 0],
			})
		).toEqual({ total: 6, bySize: [0, 3, 2, 1, 0], xenon: 3, khaak: 1, other: 2 });
	});

	it('counts the wrecks of a group', () => {
		const summary = { total: 6, bySize: [0, 3, 2, 1, 0], xenon: 3, khaak: 1, other: 2 };
		expect(SectorWrecks.GROUPS.map((x) => SectorWrecks.count(summary, x))).toEqual([6, 3, 1, 2]);
		expect(SectorWrecks.count(undefined, 'all')).toBe(0);
	});

	it('has no summary without wrecks', () => {
		expect(SectorWrecks.summary(undefined)).toBeUndefined();
		expect(SectorWrecks.summary({ argon: [0, 0, 0, 0, 0] })).toBeUndefined();
	});

	it('splits the wrecks into the named groups that have any', () => {
		const name = (faction: string) => faction.toUpperCase();
		expect(SectorWrecks.split({ total: 6, bySize: [0, 6, 0, 0, 0], xenon: 3, khaak: 0, other: 3 }, name)).toBe(
			'XENON 3, other 3'
		);
		expect(SectorWrecks.split({ total: 1, bySize: [0, 1, 0, 0, 0], xenon: 0, khaak: 1, other: 0 }, name)).toBe(
			'KHAAK 1'
		);
	});

	it('gives Allographyne Scrap for Kha’ak wrecks and Raw Scrap for the others', () => {
		expect(SectorWrecks.scrapWare('khaak')).toBe('rawkhaakscrap');
		expect(SectorWrecks.scrapWare('xenon')).toBe('rawscrap');
		expect(SectorWrecks.scrapWare('player')).toBe('rawscrap');
	});

	it('counts a scrap source from three wrecks on', () => {
		expect(
			SectorWrecks.scrapWares({ xenon: [0, 1, 0, 0, 0], argon: [0, 0, 1, 1, 0], khaak: [0, 2, 0, 0, 0] })
		).toEqual(['rawscrap']);
		expect(SectorWrecks.scrapWares({ khaak: [0, 2, 1, 0, 0] })).toEqual(['rawkhaakscrap']);
		expect(SectorWrecks.scrapWares(undefined)).toEqual([]);
	});
});
