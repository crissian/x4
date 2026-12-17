import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FileDownload } from '../../core/file-download';
import { OneSidedHeatColors } from '../../map/heat-map/one-sided-heat-colors';
import type { SavegameSummary } from '../../savegame/savegame-model';
import { SavegameStore } from '../../savegame/savegame-store';
import { ShipListService } from '../../shared/services/ship-list.service';
import FactionForcesPageComponent from './faction-forces-page.component';

describe('FactionForcesPageComponent', () => {
	const SECTOR = 'cluster_01_sector001';

	function render(forces: unknown, status = 'ok', stations: unknown[] = [], sector?: string) {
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
		fixture.componentRef.setInput('sector', sector);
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
		expect(page.querySelector('app-force-ships tbody')?.textContent).toContain('No data');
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

	it('offers Not discovered, which keeps the ships of an undiscovered sector', () => {
		const page = render({
			ships: [{ id: 's1', code: 'A', faction: 'xenon', macro: 'xen_n_macro', size: 1, sector: SECTOR }],
			stations: [],
			jobs: [],
		});
		const select = page.querySelector<HTMLSelectElement>('#forces-discovery')!;
		expect([...select.options].map((x) => x.value)).toEqual(['all', 'discovered', 'undiscovered']);
		select.value = 'undiscovered';
		select.dispatchEvent(new Event('change'));
		TestBed.tick();
		expect(page.textContent).not.toContain('hidden by');
		const tile = [...page.querySelectorAll('app-stat-tile')].find((x) => x.textContent?.includes('Ships'))!;
		expect(tile.textContent?.trim()).toMatch(/^Ships1\D/);
	});

	it('lists the ship and station codes and exports each table as CSV, named after the faction', async () => {
		const page = render(
			{
				ships: [{ id: 's1', code: 'GLS-815', faction: 'xenon', macro: 'xen_n_macro', size: 1, sector: SECTOR }],
				stations: [
					{
						id: 'st1',
						code: 'XST-001',
						faction: 'xenon',
						macro: 'm',
						sector: SECTOR,
						known: true,
						wreck: false,
						stock: { energycells: 1500, ore: 20, silicon: 3, hullparts: 4, claytronics: 5 },
						builds: [],
					},
				],
				jobs: [{ id: 'xenon_patrol', faction: 'xenon', waiting: 3 }],
			},
			'ok',
			[{ code: 'XST-001', macro: 'm', owner: 'xenon', sector: SECTOR, x: 0, z: 0, known: true, modules: [] }]
		);
		const save = vi.spyOn(FileDownload, 'save').mockImplementation(() => undefined);
		const exportTable = async () => {
			[...page.querySelectorAll('button')].find((x) => x.textContent?.includes('Export CSV'))!.click();
			const [blob, name] = save.mock.calls.at(-1)!;
			return { name, lines: (await blob.text()).split('\r\n') };
		};
		expect(page.querySelector('app-force-ships tbody')?.textContent).toContain('GLS-815');
		const ships = await exportTable();
		expect(ships.name).toMatch(/^forces-xenon-ships-/);
		expect(ships.lines[0]).toContain('Code');
		expect(ships.lines[1]).toContain('GLS-815');

		const open = (name: string) => {
			[...page.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
				.find((x) => x.textContent?.includes(name))!
				.click();
			TestBed.tick();
		};
		open('Stations');
		expect(page.querySelector('app-force-stations tbody')?.textContent).toContain('XST-001');
		const stations = await exportTable();
		expect(stations.name).toMatch(/^forces-xenon-stations-/);
		// the export names every stocked ware, not only the first four
		expect(stations.lines[1]).toContain('XST-001');
		expect(stations.lines[1].split('; ').length).toBe(5);
		open('Jobs');
		expect((await exportTable()).name).toMatch(/^forces-xenon-jobs-/);
		save.mockRestore();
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

	it('lists a fleet in one table, the commander as text in the fleet column', () => {
		localStorage.setItem('forces-group-by', JSON.stringify('fleet'));
		const page = render({
			ships: [
				{ id: 's1', code: 'A', faction: 'xenon', macro: 'ship_xen_xl_carrier_01_a', size: 3, sector: SECTOR },
				{ id: 's2', code: 'B', faction: 'xenon', macro: 'm', size: 0, sector: SECTOR, commander: 's1' },
			],
			stations: [],
			jobs: [],
		});
		const shipName = TestBed.inject(ShipListService).getEntity('ship_xen_xl_carrier_01_a')!.name;
		expect(page.querySelectorAll('app-force-ships app-data-grid').length).toBe(1);
		expect(page.querySelector('app-force-ships h3')).toBeNull();
		const headers = [...page.querySelectorAll('app-force-ships thead th')].map((x) => x.textContent?.trim());
		expect(headers[0]).toBe('Fleet');
		const rows = [...page.querySelectorAll('app-force-ships tbody tr')];
		expect(rows.length).toBe(2);
		for (const row of rows) {
			const cell = row.querySelector('td')!;
			expect(cell.textContent?.trim()).toBe(`${shipName} (A)`);
			expect(cell.querySelector('a')).toBeNull();
		}
	});

	it('pages the ships in one grid instead of showing every row', () => {
		const ships = Array.from({ length: 60 }, (_, i) => ({
			id: `s${i}`,
			code: `C${i}`,
			faction: 'xenon',
			macro: 'm',
			size: 1,
			sector: SECTOR,
		}));
		const page = render({ ships, stations: [], jobs: [] });
		expect(page.querySelectorAll('app-force-ships app-data-grid').length).toBe(1);
		expect(page.querySelector('app-force-ships select[class~="input"]')).not.toBeNull();
		expect(page.querySelectorAll('app-force-ships tbody tr').length).toBeLessThan(60);
	});

	it('shows the other faction in the tiles and tables when the picker changes', () => {
		const page = render({
			ships: [
				{ id: 's1', code: 'A', faction: 'xenon', macro: 'm', size: 1, sector: SECTOR },
				{ id: 's2', code: 'B', faction: 'khaak', macro: 'm', size: 1, sector: SECTOR },
				{ id: 's3', code: 'C', faction: 'khaak', macro: 'm', size: 1, sector: SECTOR },
			],
			stations: [],
			jobs: [],
		});
		const ships = () =>
			[...page.querySelectorAll('app-stat-tile')]
				.find((x) => x.textContent?.includes('Ships'))!
				.textContent?.trim();
		expect(ships()).toMatch(/^Ships1\D/);
		expect(page.querySelectorAll('app-force-ships tbody tr').length).toBe(1);
		const select = page.querySelector<HTMLSelectElement>('#forces-faction')!;
		select.value = 'khaak';
		select.dispatchEvent(new Event('input'));
		select.dispatchEvent(new Event('change'));
		TestBed.tick();
		expect(ships()).toMatch(/^Ships2\D/);
		expect(page.querySelectorAll('app-force-ships tbody tr').length).toBe(2);
	});

	it('shows the reload link when the save was read before the forces data', () => {
		const page = render(undefined, 'reload-needed');
		expect(page.querySelector('a[href="/saves"]')?.textContent).toContain(
			'Reload this save to see the faction forces'
		);
		expect(page.querySelector('app-stat-tile')).toBeNull();
	});

	it('links to the galaxy map colored by the chosen faction', () => {
		localStorage.setItem('forces-faction', JSON.stringify('khaak'));
		const page = render({
			ships: [
				{ id: 's1', code: 'A', faction: 'khaak', macro: 'm', size: 1, sector: SECTOR },
				{ id: 's2', code: 'B', faction: 'xenon', macro: 'm', size: 1, sector: SECTOR },
			],
			stations: [],
			jobs: [],
		});
		const href = page.querySelector<HTMLAnchorElement>('a[href^="/map"]')?.getAttribute('href');
		expect(href).toContain('mode=forces');
		expect(href).toContain('faction=khaak');
	});

	it('links to the galaxy map with the faction it fell back to', () => {
		localStorage.setItem('forces-faction', JSON.stringify('argon'));
		const page = render({
			ships: [{ id: 's1', code: 'A', faction: 'khaak', macro: 'm', size: 1, sector: SECTOR }],
			stations: [],
			jobs: [],
		});
		const href = page.querySelector<HTMLAnchorElement>('a[href^="/map"]')?.getAttribute('href');
		expect(href).toContain('mode=forces');
		expect(href).toContain('faction=khaak');
	});

	describe('strength map', () => {
		const OTHER = 'cluster_01_sector002';
		const FORCES = {
			ships: [
				{ id: 's1', code: 'A', faction: 'xenon', macro: 'm', size: 1, sector: SECTOR },
				{ id: 's2', code: 'B', faction: 'xenon', macro: 'm', size: 3, sector: OTHER },
				{ id: 's3', code: 'C', faction: 'khaak', macro: 'm', size: 0, sector: SECTOR },
			],
			stations: [],
			jobs: [{ id: 'xenon_patrol', faction: 'xenon', waiting: 3 }],
		};
		const jobsTab = (page: HTMLElement) =>
			[...page.querySelectorAll('[role="tab"]')].find((x) => x.textContent?.includes('Jobs'))!.textContent;

		it('shows the strength of the faction above the tabs', () => {
			const page = render(FORCES);
			const map = page.querySelector('app-heat-map')!;
			expect(map.compareDocumentPosition(page.querySelector('app-tabs')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
			expect(map.querySelector('[role="region"]')?.getAttribute('aria-label')).toContain('Xenon');
			const cell = (id: string) => map.querySelector(`[data-sector="${id}"]`)?.getAttribute('aria-label');
			expect(cell(SECTOR)).toContain('strength 3');
			expect(cell(SECTOR)).toContain('M 1');
			expect(cell(OTHER)).toContain('strength 30');
			expect(cell(OTHER)).toContain('XL 1');
		});

		it('shades the map on the same log scale as the galaxy map', () => {
			const page = render({
				ships: [
					{ id: 's1', code: 'A', faction: 'xenon', macro: 'm', size: 0, sector: SECTOR },
					{ id: 's2', code: 'B', faction: 'xenon', macro: 'm', size: 3, sector: OTHER },
				],
				stations: [],
				jobs: [],
			});
			const cell = (id: string) => page.querySelector(`[data-sector="${id}"]`)!;
			// strengths 1 and 30: the weak sector is at log1p(1) / log1p(30), which a linear scale would not give
			const max = Math.log1p(30);
			expect(cell(SECTOR).getAttribute('aria-label')).toContain('strength 1 ');
			expect(cell(SECTOR).getAttribute('fill')).toBe(OneSidedHeatColors.fill(Math.log1p(1), max));
			expect(cell(SECTOR).getAttribute('fill')).not.toBe(OneSidedHeatColors.fill(1, 30));
			expect(cell(OTHER).getAttribute('fill')).toBe(OneSidedHeatColors.fill(max, max));
		});

		it('navigates to the sector, keeping the faction, when a sector is clicked', () => {
			const page = render(FORCES);
			const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
			page.querySelector(`[data-sector="${OTHER}"]`)!.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Enter' })
			);
			expect(navigate).toHaveBeenCalledOnce();
			expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ faction: 'xenon', sector: OTHER });
		});

		it('keeps ?faction= in the address the same as the picker', () => {
			const page = render(FORCES, 'ok', [], OTHER);
			const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
			const select = page.querySelector<HTMLSelectElement>('#forces-faction')!;
			select.value = 'khaak';
			select.dispatchEvent(new Event('input'));
			select.dispatchEvent(new Event('change'));
			TestBed.tick();
			expect(navigate).toHaveBeenCalledOnce();
			expect(navigate.mock.calls[0][1]).toMatchObject({
				queryParams: { faction: 'khaak' },
				queryParamsHandling: 'merge',
				replaceUrl: true,
			});
		});

		it('leaves the address alone when the picker changes and it carries no faction or sector', () => {
			const page = render(FORCES);
			const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
			const select = page.querySelector<HTMLSelectElement>('#forces-faction')!;
			select.value = 'khaak';
			select.dispatchEvent(new Event('input'));
			select.dispatchEvent(new Event('change'));
			TestBed.tick();
			expect(navigate).not.toHaveBeenCalled();
		});

		it('names the chip for the screen reader', () => {
			const page = render(FORCES, 'ok', [], OTHER);
			expect(page.querySelector('[data-sector-chip]')?.getAttribute('aria-label')).toBe('Show every sector');
		});

		it('narrows the tables to the sector, shows a chip that removes it, and keeps the jobs', () => {
			const page = render(FORCES, 'ok', [], OTHER);
			expect(page.querySelectorAll('app-force-ships tbody tr').length).toBe(1);
			expect(jobsTab(page)).toContain('1');
			const chip = page.querySelector<HTMLButtonElement>('[data-sector-chip]')!;
			expect(chip.textContent).toContain('×');
			expect(page.querySelector('app-heat-map')!.querySelectorAll('[data-sector]').length).toBe(2);
			const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
			chip.click();
			expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ faction: 'xenon', sector: null });
		});

		it('shows no chip and every ship without a sector', () => {
			const page = render(FORCES);
			expect(page.querySelector('[data-sector-chip]')).toBeNull();
			expect(page.querySelectorAll('app-force-ships tbody tr').length).toBe(2);
		});
	});
});
