import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SavegameSummary } from '../../savegame/savegame-model';
import { SavegameStore } from '../../savegame/savegame-store';
import FactionForcesPageComponent from './faction-forces-page.component';

describe('FactionForcesPageComponent', () => {
	const SECTOR = 'cluster_01_sector001';

	function render(forces: unknown, status = 'ok', stations: unknown[] = []) {
		const active = signal({
			id: 'x',
			info: { saveName: 'Probe', gameTime: 3600 },
			data: {
				map: {
					sectors: [{ id: SECTOR, owner: 'argon', contested: false, known: false }],
					stations,
					playerShips: {},
				},
				forces,
			},
		} as unknown as SavegameSummary);
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active, status: () => status } }],
		});
		const fixture = TestBed.createComponent(FactionForcesPageComponent);
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	beforeEach(() => {
		localStorage.clear();
	});

	it('shows the empty text for a save without faction forces', () => {
		const page = render({ ships: [], stations: [], jobs: [] });
		expect(page.textContent).toContain('No faction ships or stations in this save.');
		expect(page.querySelector('app-stat-tile')).toBeNull();
	});

	it('offers the factions of the save in a picker', () => {
		const page = render({
			ships: [{ id: 's1', code: 'A', faction: 'khaak', macro: 'm', size: 1, sector: SECTOR }],
			stations: [],
			jobs: [{ id: 'xenon_patrol', faction: 'xenon', waiting: 3 }],
		});
		const options = [...page.querySelectorAll<HTMLOptionElement>('select option')].map((x) => x.value);
		expect(options).toContain('khaak');
		expect(options).toContain('xenon');
	});

	it('shows the hidden note and the jobs when Discovered only hides everything', () => {
		localStorage.setItem('map-discovered-only', 'true');
		const page = render({
			ships: [{ id: 's1', code: 'A', faction: 'xenon', macro: 'xen_n_macro', size: 1, sector: SECTOR }],
			stations: [],
			jobs: [{ id: 'xenon_patrol', faction: 'xenon', waiting: 3 }],
		});
		expect(page.textContent).toContain('1 hidden by Discovered only');
		expect(page.querySelectorAll('app-stat-tile').length).toBe(6);
		const tile = (label: string) =>
			[...page.querySelectorAll('app-stat-tile')].find((x) => x.textContent?.includes(label))!;
		expect(tile('Ships').textContent?.trim()).toBe('Ships0');
		expect(page.querySelectorAll('app-force-ships tbody tr').length).toBe(0);
		const open = (name: string) => {
			[...page.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
				.find((x) => x.textContent?.includes(name))!
				.click();
			TestBed.tick();
		};
		open('Stations');
		expect(page.querySelector('app-force-stations tbody')?.textContent).toContain('No data');
		open('Jobs');
		expect(page.textContent).toContain('Xenon patrol');
		expect(page.querySelectorAll('app-force-jobs tbody tr').length).toBe(1);
		expect(page.textContent).toContain('1 hidden by Discovered only');
	});

	it('shows a dash for a station without stock or builds', () => {
		const page = render(
			{
				ships: [],
				stations: [
					{
						id: 'st1',
						code: 'ST-1',
						faction: 'xenon',
						macro: 'm',
						sector: SECTOR,
						known: true,
						wreck: false,
						stock: {},
						builds: [],
					},
				],
				jobs: [],
			},
			'ok',
			[{ code: 'ST-1', macro: 'm', owner: 'xenon', sector: SECTOR, x: 0, z: 0, known: true, modules: [] }]
		);
		[...page.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
			.find((x) => x.textContent?.includes('Stations'))!
			.click();
		TestBed.tick();
		const cells = [...page.querySelectorAll('app-force-stations tbody tr td')].map((x) => x.textContent?.trim());
		expect(cells.filter((x) => x === '—').length).toBe(2);
	});

	it('shows the reload link when the save was read before the forces data', () => {
		const page = render(undefined, 'reload-needed');
		expect(page.querySelector('a[href="/saves"]')?.textContent).toContain(
			'Reload this save to see the faction forces'
		);
		expect(page.querySelector('app-stat-tile')).toBeNull();
	});
});
