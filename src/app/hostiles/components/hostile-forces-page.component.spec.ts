import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SavegameSummary } from '../../savegame/savegame-model';
import { SavegameStore } from '../../savegame/savegame-store';
import HostileForcesPageComponent from './hostile-forces-page.component';

describe('HostileForcesPageComponent', () => {
	const SECTOR = 'cluster_01_sector001';

	function render(hostiles: unknown) {
		const active = signal({
			id: 'x',
			info: { saveName: 'Probe', gameTime: 3600 },
			data: {
				map: {
					sectors: [{ id: SECTOR, owner: 'argon', contested: false, known: false }],
					stations: [],
					playerShips: {},
				},
				hostiles,
			},
		} as unknown as SavegameSummary);
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active, status: () => 'ok' } }],
		});
		const fixture = TestBed.createComponent(HostileForcesPageComponent);
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	beforeEach(() => {
		localStorage.clear();
	});

	it("shows the empty text for a save without Xenon or Kha'ak", () => {
		const page = render({ ships: [], stations: [], jobs: [] });
		expect(page.textContent).toContain("No Xenon or Kha'ak ships or stations in this save.");
		expect(page.querySelector('app-stat-tile')).toBeNull();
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
		const jobs = [...page.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((x) =>
			x.textContent?.includes('Jobs')
		)!;
		jobs.click();
		TestBed.tick();
		expect(page.textContent).toContain('Xenon patrol');
	});
});
