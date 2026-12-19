import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { SavegameStore } from '../../savegame/savegame-store';
import WrecksPageComponent from './wrecks-page.component';

const ARGON_PRIME = 'cluster_14_sector001';
const THE_VOID = 'cluster_27_sector001';
const NOBODYS = 'cluster_999_sector001';

describe('WrecksPageComponent', () => {
	async function render(discoveredOnly = false, late = false) {
		localStorage.setItem('map-discovered-only', JSON.stringify(discoveredOnly));
		const map = {
			sectors: [
				{ id: ARGON_PRIME, owner: 'argon', contested: false, known: true },
				{ id: THE_VOID, owner: 'xenon', contested: false, known: false },
				{ id: NOBODYS, owner: 'ownerless', contested: false, known: false },
			],
			stations: [],
			playerShips: {},
			wrecks: {
				[ARGON_PRIME]: { xenon: [0, 2, 1, 0, 0], argon: [0, 0, 0, 1, 0] },
				[THE_VOID]: { khaak: [0, 5, 0, 0, 0] },
				[NOBODYS]: { argon: [0, 1, 0, 0, 0] },
			},
		};
		const save = { id: 'x', info: { saveName: 'Save', gameTime: 0 }, data: { map } };
		const active = signal<typeof save | null>(late ? null : save);
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active, status: () => 'ok' } }],
		});
		const fixture = TestBed.createComponent(WrecksPageComponent);
		await fixture.whenStable();
		if (late) {
			active.set(save);
			await fixture.whenStable();
		}
		return fixture.nativeElement as HTMLElement;
	}

	const sectorCells = (element: HTMLElement) =>
		[...element.querySelectorAll('app-sector-map-link a:first-child')].map((x) => x.textContent?.trim());

	it('lists the sectors with wrecks, the most first, with a pin to the map in wrecks mode', async () => {
		const element = await render();
		expect(sectorCells(element)).toEqual(['The Void', 'Argon Prime', NOBODYS]);
		const pin = element.querySelector<HTMLAnchorElement>('app-sector-map-link a[href^="/map"]');
		expect(pin?.getAttribute('href')).toBe(`/map?mode=wrecks&sector=${THE_VOID}`);
		expect(element.textContent).toContain('Allographyne Scrap');
	});

	it('names the owners when the save is read after the page opened', async () => {
		const element = await render(false, true);
		const owners = [...element.querySelectorAll('tbody tr')].map((x) =>
			x.querySelectorAll('td')[1]?.textContent?.trim()
		);
		expect(owners).toEqual(['Xenon', 'Argon Federation', 'None']);
		const filter = element.querySelector<HTMLSelectElement>('select[aria-label*="Owner"]');
		expect([...(filter?.options ?? [])].map((x) => x.text.trim())).toContain('None');
	});

	it('estimates the Raw Scrap of the wrecks and how long it feeds a Scrap Processor', async () => {
		const element = await render();
		const headers = [...element.querySelectorAll('thead th')].map((x) => x.textContent?.trim());
		expect(headers).toContain('Raw Scrap');
		expect(headers).toContain('Processor h');
		const tile = [...element.querySelectorAll('app-stat-tile')].find((x) => x.textContent?.includes('Raw Scrap'));
		expect(tile?.textContent).toMatch(/about [\d.,]+ h of one Scrap Processor$/);
		const rawScrap = [...element.querySelectorAll('tbody tr')].map((x) =>
			x.querySelectorAll('td')[11]?.textContent?.trim()
		);
		// The Void has only Kha'ak wrecks, whose scrap is not known; Argon Prime's give some
		expect(rawScrap[0]).toBe('0');
		expect(Number(rawScrap[1]?.replace(/\D/g, ''))).toBeGreaterThan(0);
	});

	it('leaves out undiscovered sectors with Discovered only', async () => {
		const element = await render(true);
		expect(sectorCells(element)).toEqual(['Argon Prime']);
	});
});
