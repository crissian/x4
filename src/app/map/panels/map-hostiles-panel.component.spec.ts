import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { LazyValue } from '../../core/lazy-value';
import type { SavegameStatus } from '../../savegame/savegame-store';
import { MapSaveTesting } from '../map-save-testing';
import { MapHostilesPanelComponent } from './map-hostiles-panel.component';

describe('MapHostilesPanelComponent', () => {
	afterEach(() => localStorage.removeItem('map-hostile-layers'));

	async function panel(hostiles: object | undefined, status: SavegameStatus = 'ok') {
		const testing = new MapSaveTesting();
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		testing.status = status;
		await testing.load(
			{
				sectors: [{ id: MapSaveTesting.A, owner: 'argon', contested: false, known: true }],
				stations: [MapSaveTesting.station({ owner: 'xenon', macro: 'station_xen_defence_base_01' })],
			},
			hostiles ? { forces: hostiles } : {}
		);
		const fixture = TestBed.createComponent(MapHostilesPanelComponent);
		await fixture.whenStable();
		await LazyValue.settled();
		await fixture.whenStable();
		return fixture.nativeElement as HTMLElement;
	}

	it('shows the reload link instead of ship counts when the save has no hostile data', async () => {
		const element = await panel(undefined, 'reload-needed');
		expect(element.textContent).toContain("Reload this save to see Xenon and Kha'ak ships");
		expect(element.querySelector('a[href="/saves"]')).not.toBeNull();
		expect(element.textContent).toContain('Defence Platform');
	});

	it('links to the Hostile Forces page', async () => {
		const element = await panel({ ships: [], stations: [], jobs: [] });
		const link = element.querySelector<HTMLAnchorElement>('a[href$="/hostiles"]');
		expect(link?.textContent?.trim()).toBe('Details');
		expect(element.textContent).not.toContain('Reload this save');
	});
});
