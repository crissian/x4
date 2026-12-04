import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SavegameSummary } from '../savegame/savegame-model';
import { SavegameStore, type SavegameStatus } from '../savegame/savegame-store';
import { HostileForcesStore } from './hostile-forces-store';

describe('HostileForcesStore', () => {
	const MAP = { sectors: [], stations: [], playerShips: {} };
	const HOSTILES = { ships: [], stations: [], jobs: [] };

	function create(data: Record<string, unknown>, query: Record<string, string> = {}, status: SavegameStatus = 'ok') {
		const active = signal({ id: 'x', info: { saveName: 'S', gameTime: 0 }, data } as unknown as SavegameSummary);
		TestBed.configureTestingModule({
			providers: [
				HostileForcesStore,
				{ provide: SavegameStore, useValue: { active, status: () => status } },
				{ provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
			],
		});
		return TestBed.inject(HostileForcesStore);
	}

	beforeEach(() => {
		localStorage.clear();
	});

	it('starts on Xenon, or on the faction in the query param', () => {
		expect(create({ map: MAP, hostiles: HOSTILES }).faction()).toBe('xenon');
		TestBed.resetTestingModule();
		expect(create({ map: MAP, hostiles: HOSTILES }, { faction: 'khaak' }).faction()).toBe('khaak');
		TestBed.resetTestingModule();
		expect(create({ map: MAP, hostiles: HOSTILES }, { faction: 'argon' }).faction()).toBe('xenon');
	});

	it('remembers the faction and the grouping', () => {
		const first = create({ map: MAP, hostiles: HOSTILES });
		first.faction.set('khaak');
		first.groupBy.set('fleet');
		TestBed.tick();
		TestBed.resetTestingModule();
		const second = create({ map: MAP, hostiles: HOSTILES });
		expect(second.faction()).toBe('khaak');
		expect(second.groupBy()).toBe('fleet');
	});

	it('shares Discovered only with the map', () => {
		localStorage.setItem('map-discovered-only', 'true');
		expect(create({ map: MAP, hostiles: HOSTILES }).discoveredOnly()).toBe(true);
	});

	it('is reload-needed for a save without hostiles data whose file was not kept', () => {
		expect(create({ map: MAP }, {}, 'reload-needed').status()).toBe('reload-needed');
		TestBed.resetTestingModule();
		expect(create({ hostiles: HOSTILES }, {}, 'reload-needed').status()).toBe('reload-needed');
		TestBed.resetTestingModule();
		expect(create({ map: MAP }, {}, 'updating').status()).toBe('loading');
		TestBed.resetTestingModule();
		expect(create({ map: MAP, hostiles: HOSTILES }, {}, 'reload-needed').status()).toBe('ready');
	});
});
