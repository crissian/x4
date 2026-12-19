import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LazyValue } from '../../core/lazy-value';
import { SaveStationNames } from '../../map/save/save-station-names';
import type { SaveStation } from '../../savegame/map/save-map-model';
import { SavegameStore } from '../../savegame/savegame-store';
import { SectorDetailComponent, SectorTab } from './sector-detail.component';

const ARGON_PRIME = 'cluster_14_sector001';

describe('SectorDetailComponent', () => {
	beforeEach(() => {
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe = vi.fn();
				disconnect = vi.fn();
			}
		);
	});
	afterEach(() => vi.unstubAllGlobals());

	it('shows the stations when the station names already loaded, as after the map', async () => {
		const station: SaveStation = {
			code: 'ABC-123',
			macro: 'station_gen_factory_01',
			owner: 'argon',
			sector: ARGON_PRIME,
			x: 0,
			z: 0,
			known: true,
			modules: [],
		};
		const active = signal({
			id: 'x',
			data: { map: { sectors: [], stations: [station], playerShips: {}, wrecks: {} } },
		});
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active } }],
		});
		const names = TestBed.inject(SaveStationNames);
		TestBed.tick();
		await LazyValue.settled();
		expect(names.namer()).toBeDefined();

		const fixture = TestBed.createComponent(SectorDetailComponent);
		fixture.componentRef.setInput('id', ARGON_PRIME);
		await fixture.whenStable();
		const element = fixture.nativeElement as HTMLElement;
		expect(element.querySelector('app-sector-stations li')?.textContent).toContain('ARG Factory');
		expect(element.querySelector('app-sector-station-details')?.textContent).toContain('ABC-123');
		expect(element.querySelector('[role=tab]')?.textContent).toContain('1');
	});

	it('shows the wrecks of the save in the Resources tab, with the scrap they give', async () => {
		const wrecks = { [ARGON_PRIME]: { xenon: [0, 2, 1, 0, 0], khaak: [0, 1, 0, 0, 0] } };
		const active = signal({ id: 'x', data: { map: { sectors: [], stations: [], playerShips: {}, wrecks } } });
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active } }],
		});
		const fixture = TestBed.createComponent(SectorDetailComponent);
		fixture.componentRef.setInput('id', ARGON_PRIME);
		fixture.componentRef.setInput('tab', 'resources');
		await fixture.whenStable();
		const text = (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ');
		expect(text).toContain("4 ship wrecks in your save (S 3, M 1): Xenon 3, Kha'ak 1");
		expect(text).toContain('Salvaging them gives: Raw Scrap, Allographyne Scrap');
		expect(text).toMatch(
			/About [\d,]+ Raw Scrap, worth what the ships took to build: enough for [\d.]+ h of one Scrap Processor\. New wrecks/
		);
	});
});

describe('SectorDetailComponent.pickTab', () => {
	const all: SectorTab[] = ['stations', 'connections', 'resources', 'system'];
	const pick = SectorDetailComponent.pickTab;

	it('opens Stations when the sector has stations, or while they load', () => {
		expect(pick(undefined, all, 4)).toBe('stations');
		expect(pick(undefined, all, null)).toBe('stations');
	});

	it('opens Connections when the sector has no stations', () => {
		expect(pick(undefined, all, 0)).toBe('connections');
	});

	it('keeps the tab from the URL, unless the page has no such tab', () => {
		expect(pick('resources', all, 4)).toBe('resources');
		expect(pick('stations', all, 0)).toBe('stations');
		expect(pick('system', ['stations', 'connections', 'resources'], 0)).toBe('connections');
		expect(pick('bogus', all, 2)).toBe('stations');
	});
});
