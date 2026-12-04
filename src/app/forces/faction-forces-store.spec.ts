import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SavegameSummary } from '../savegame/savegame-model';
import { SavegameStore, type SavegameStatus } from '../savegame/savegame-store';
import { FactionForcesStore } from './faction-forces-store';

describe('FactionForcesStore', () => {
	const MAP = { sectors: [], stations: [], playerShips: {} };
	const FORCES = { ships: [], stations: [], jobs: [] };

	function create(data: Record<string, unknown>, query: Record<string, string> = {}, status: SavegameStatus = 'ok') {
		const active = signal({ id: 'x', info: { saveName: 'S', gameTime: 0 }, data } as unknown as SavegameSummary);
		TestBed.configureTestingModule({
			providers: [
				FactionForcesStore,
				{ provide: SavegameStore, useValue: { active, status: () => status } },
				{ provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
			],
		});
		return TestBed.inject(FactionForcesStore);
	}

	beforeEach(() => {
		localStorage.clear();
	});

	const PRESENT = {
		ships: [
			{ id: 's1', code: 'A', faction: 'xenon', macro: 'm', size: 1, sector: 'sec' },
			{ id: 's2', code: 'B', faction: 'khaak', macro: 'm', size: 1, sector: 'sec' },
		],
		stations: [{ id: 'st1', code: 'C', faction: 'argon', sector: 'sec', known: true }],
		jobs: [{ id: 'xenon_patrol', faction: 'xenon', waiting: 1 }],
	};

	it('starts on Xenon, or on the faction in the query param', () => {
		expect(create({ map: MAP, forces: PRESENT }).faction()).toBe('xenon');
		TestBed.resetTestingModule();
		expect(create({ map: MAP, forces: PRESENT }, { faction: 'khaak' }).faction()).toBe('khaak');
		TestBed.resetTestingModule();
		expect(create({ map: MAP, forces: PRESENT }, { faction: 'nobody' }).faction()).toBe('xenon');
	});

	it('offers the factions present in the save, by name', () => {
		const store = create({ map: MAP, forces: PRESENT });
		expect(store.factions().map((x) => x.id)).toEqual(['argon', 'khaak', 'xenon']);
		expect(store.factions().map((x) => x.name)).toEqual([...store.factions().map((x) => x.name)].sort());
		expect(store.factions().every((x) => x.name && x.name !== x.id)).toBe(true);
	});

	it('falls back to Xenon, else the first faction, when the remembered one is absent', () => {
		localStorage.setItem('forces-faction', JSON.stringify('teladi'));
		expect(create({ map: MAP, forces: PRESENT }).faction()).toBe('xenon');
		TestBed.resetTestingModule();
		const onlyKhaak = { ships: [PRESENT.ships[1]], stations: [], jobs: [] };
		expect(create({ map: MAP, forces: onlyKhaak }).faction()).toBe('khaak');
	});

	it('remembers the faction and the grouping', () => {
		const first = create({ map: MAP, forces: PRESENT });
		first.faction.set('khaak');
		first.groupBy.set('fleet');
		TestBed.tick();
		expect(localStorage.getItem('forces-faction')).toBe('"khaak"');
		expect(localStorage.getItem('forces-group-by')).toBe('"fleet"');
		TestBed.resetTestingModule();
		const second = create({ map: MAP, forces: PRESENT });
		expect(second.faction()).toBe('khaak');
		expect(second.groupBy()).toBe('fleet');
	});

	it('shares Discovered only with the map', () => {
		localStorage.setItem('map-discovered-only', 'true');
		expect(create({ map: MAP, forces: FORCES }).discoveredOnly()).toBe(true);
	});

	it('is reload-needed for a save without forces data whose file was not kept', () => {
		expect(create({ map: MAP }, {}, 'reload-needed').status()).toBe('reload-needed');
		TestBed.resetTestingModule();
		expect(create({ forces: FORCES }, {}, 'reload-needed').status()).toBe('reload-needed');
		TestBed.resetTestingModule();
		expect(create({ map: MAP }, {}, 'updating').status()).toBe('loading');
		TestBed.resetTestingModule();
		expect(create({ map: MAP, forces: FORCES }, {}, 'reload-needed').status()).toBe('ready');
	});
});
