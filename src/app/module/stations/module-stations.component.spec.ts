import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LazyValue } from '../../core/lazy-value';
import { SavegameStore } from '../../savegame/savegame-store';
import { ModuleService } from '../../shared/services/module.service';
import { ModuleStationsComponent } from './module-stations.component';

const ARGON_PRIME = 'cluster_14_sector001';

describe('ModuleStationsComponent', () => {
	async function setup(known?: boolean[]) {
		localStorage.removeItem('ship-sellers-from');
		localStorage.removeItem('module-stations');
		const stations = known?.map((x, i) => ({
			code: `AAA-${i}`,
			macro: 'station',
			owner: 'argon',
			sector: ARGON_PRIME,
			x: 0,
			z: 0,
			known: x,
			name: `Station ${i}`,
			modules: ['prod_gen_hullparts'],
		}));
		const map = { sectors: [], stations, playerShips: {}, wrecks: {} };
		const active = signal(stations ? { id: 'x', data: { map } } : null);
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active } }],
		});
		const fixture = TestBed.createComponent(ModuleStationsComponent);
		fixture.componentRef.setInput('module', TestBed.inject(ModuleService).getEntity('module_gen_prod_hullparts_01'));
		await fixture.whenStable();
		TestBed.tick();
		await LazyValue.settled();
		await fixture.whenStable();
		return { fixture, element: fixture.nativeElement as HTMLElement };
	}

	it('asks for a save without one', async () => {
		const { element } = await setup();
		expect(element.querySelector('a[href="/saves"]')).not.toBeNull();
		expect(element.querySelector('table')).toBeNull();
	});

	it('links each station to its place on the sector page', async () => {
		const { element } = await setup([true]);
		const link = element.querySelector(`a[href="/sectors/${ARGON_PRIME}?station=AAA-0"]`);
		expect(link?.textContent).toBe('Station 0');
		// stations share names, so the code tells them apart
		expect(link?.closest('td')?.textContent).toContain('AAA-0');
	});

	it('shows the undiscovered stations when ticked', async () => {
		const { fixture, element } = await setup([false]);
		expect(element.querySelector('table')).toBeNull();
		expect(element.textContent).toContain('No discovered station');
		element.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
		await fixture.whenStable();
		expect(element.querySelectorAll('tbody tr').length).toBe(1);
	});

	it('shows the first stations of a long list until expanded', async () => {
		const { fixture, element } = await setup(Array.from({ length: 25 }, () => true));
		expect(element.querySelectorAll('tbody tr').length).toBe(20);
		[...element.querySelectorAll('button')].find((x) => x.textContent?.includes('Show all 25'))!.click();
		await fixture.whenStable();
		expect(element.querySelectorAll('tbody tr').length).toBe(25);
	});
});
