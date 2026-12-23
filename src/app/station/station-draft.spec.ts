import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_STATION_SETTINGS } from './components/station-calculator.model';
import { StationDraft, StationDrafts } from './station-draft';

const EMPTY_ROW = { moduleId: '', count: 1 };
const isModule = (id: string) => id !== 'gone';
const read = () => StationDrafts.read(isModule);
const store = (value: unknown) => sessionStorage.setItem(StationDrafts.KEY, JSON.stringify(value));

describe('StationDrafts', () => {
	beforeEach(() => {
		localStorage.clear();
		sessionStorage.clear();
	});

	it('reads back what was written', () => {
		const draft: StationDraft = {
			rows: [{ moduleId: 'known', count: 7 }],
			settings: { ...DEFAULT_STATION_SETTINGS, sunlight: 50, isHq: true, partialWorkforce: 600 },
			name: 'Hull parts',
			link: StationDrafts.linkKey('a'),
		};
		StationDrafts.write(draft);
		expect(read()).toEqual(draft);
		expect(localStorage.length).toBe(0);
	});

	it.each(['{broken', 'null', '5', '{"rows":"x"}'])('ignores the unreadable draft %s', (json) => {
		sessionStorage.setItem(StationDrafts.KEY, json);
		expect(read()).toBeUndefined();
	});

	it('drops unknown modules and keeps unpicked rows', () => {
		const known = { moduleId: 'known', count: 2 };
		const gone = { moduleId: 'gone', count: 3 };
		store({ rows: [known, gone, EMPTY_ROW] });
		expect(read()?.rows).toEqual([known, EMPTY_ROW]);
		store({ rows: [gone] });
		expect(read()?.rows).toEqual([EMPTY_ROW]);
	});

	it('replaces empty or wrong values', () => {
		store({ rows: [{ moduleId: 'known', count: null }, null], settings: { sunlight: null, isHq: 'yes', storageHours: 4 } });
		expect(read()).toEqual({
			rows: [{ moduleId: 'known', count: 0 }],
			settings: { ...DEFAULT_STATION_SETTINGS, storageHours: 4 },
			name: '',
			link: undefined,
		});
	});

	it('tells layout links apart', () => {
		expect(StationDrafts.linkKey()).toBeUndefined();
		expect(StationDrafts.linkKey(undefined, '50')).toBeUndefined();
		const keys = [
			StationDrafts.linkKey('a'),
			StationDrafts.linkKey('a', '50'),
			StationDrafts.linkKey('a', undefined, '50'),
			StationDrafts.linkKey('a', undefined, undefined, '1'),
		];
		expect(new Set(keys).size).toBe(4);
	});
});
