import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { SavegameStore } from '../../savegame/savegame-store';
import { Sectors } from '../../shared/services/data/sectors-data';
import type { Sector } from '../../shared/services/model/model';
import { EmpireStore } from '../empire-store';
import EmpirePageComponent from './empire-page.component';

const [home, other] = Sectors.all as Sector[];

describe('EmpirePageComponent threats', () => {
	beforeEach(() => localStorage.clear());

	const ship = (id: string, faction: string, sector: string, macro: string, size: number) => ({
		id,
		code: id,
		faction,
		macro,
		size,
		sector,
	});
	const map = {
		sectors: [
			{ id: home.id, known: true },
			{ id: other.id, known: false },
		],
		stations: ['A', 'B'].map((code, i) => ({
			code,
			name: `Station ${code}`,
			owner: 'player',
			sector: [home, other][i].id,
			modules: [],
		})),
		playerShips: {},
	};
	const forces = {
		ships: [
			ship('1', 'xenon', home.id, 'ship_xen_s_fighter_01_a', 0),
			ship('2', 'xenon', home.id, 'ship_xen_m_miner_01_a', 1),
			ship('3', 'argon', home.id, 'ship_arg_l_destroyer_01_a', 2),
			ship('4', 'khaak', other.id, 'ship_kha_m_fighter_01_a', 1),
		],
		stations: [],
		jobs: [],
	};

	async function render(data: object) {
		const save = { id: 'x', info: { saveName: 'Save', gameTime: 0, money: 0 }, data };
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: SavegameStore, useValue: { active: signal(save), status: () => 'reload-needed' } },
			],
		});
		const fixture = TestBed.createComponent(EmpirePageComponent);
		fixture.debugElement.injector.get(EmpireStore).tab.set('threats');
		await fixture.whenStable();
		return { fixture, element: fixture.nativeElement as HTMLElement };
	}
	const rows = (element: HTMLElement) => element.querySelectorAll('app-empire-threats tbody tr');
	const empire = { ships: [], stations: [] };

	it('lists only hostile warships, in the sectors the player has discovered until told otherwise', async () => {
		const { fixture, element } = await render({
			map,
			empire,
			forces,
			relations: { xenon: -1, khaak: -1, argon: 1 },
		});
		expect(rows(element)).toHaveLength(1);
		expect(rows(element)[0].textContent).toContain('S 1');
		expect(rows(element)[0].textContent).not.toContain('M 1');
		element.querySelector<HTMLInputElement>('#empire-threats-discovered')!.click();
		await fixture.whenStable();
		expect(rows(element)).toHaveLength(2);
	});

	it('says so when there is no threat', async () => {
		const { element } = await render({ map, empire, forces, relations: {} });
		expect(element.textContent).toContain('No hostile warships near your stations.');
	});

	it('asks to reload a save read before the forces were', async () => {
		const { element } = await render({ map, empire });
		expect(element.textContent).toContain('Reload this save to see the threats to your stations');
	});
});
