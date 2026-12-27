import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { SavegameStore } from '../../savegame/savegame-store';
import FactionRelationsPageComponent from './faction-relations-page.component';

const RELATIONS = {
	player: { argon: 1, terran: 1 },
	argon: { player: 1, terran: -0.671 },
	terran: { player: 1, argon: -0.671 },
	teladi: {},
};

describe('FactionRelationsPageComponent', () => {
	async function render(data: object) {
		const save = { id: 'x', info: { saveName: 'Save', gameTime: 0 }, data };
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: SavegameStore, useValue: { active: signal(save), status: () => 'reload-needed' } },
			],
		});
		const fixture = TestBed.createComponent(FactionRelationsPageComponent);
		await fixture.whenStable();
		return fixture.nativeElement as HTMLElement;
	}
	const map = { sectors: [], stations: [{ owner: 'argon' }, { owner: 'terran' }], playerShips: {} };
	const texts = (element: HTMLElement, selector: string) =>
		[...element.querySelectorAll(selector)].map((x) => x.textContent?.replace(/\s+/g, ' ').trim());

	it('shows the grid of the factions in the save', async () => {
		const element = await render({ factionRelations: RELATIONS, map });
		expect(texts(element, 'thead th')).toEqual(['', 'PL', 'ARG', 'TER']);
		expect(texts(element, 'tbody tr:nth-child(2) td')).toEqual(['+30', '', '-28']);
		const cell = element.querySelector('tbody tr:nth-child(2) td:last-child')!;
		expect(cell.getAttribute('title')).toBe('Argon Federation – Terran Protectorate: -28, Hostile');
		expect(cell.getAttribute('data-tone')).toBe('hostile');
	});

	it('lists the conflicts between factions open to the player', async () => {
		const element = await render({ factionRelations: RELATIONS, map });
		expect(texts(element, '[data-conflicts] li')).toEqual(['Argon Federation – Terran Protectorate -28']);
	});

	it('shows the worst conflicts first and all of them on request', async () => {
		const ids = ['argon', 'antigone', 'paranid', 'split', 'teladi', 'terran'];
		const factionRelations = Object.fromEntries(
			ids.map((id) => [id, Object.fromEntries(ids.map((x) => [x, -0.1]))])
		);
		const element = await render({
			factionRelations: { ...factionRelations, player: {} },
			map: { ...map, stations: ids.map((owner) => ({ owner })) },
		});
		expect(texts(element, '[data-conflicts] li')).toHaveLength(12);
		const button = element.querySelector<HTMLButtonElement>('button')!;
		expect(button.textContent?.trim()).toBe('Show all 15 conflicts');
		button.click();
		await new Promise((resolve) => setTimeout(resolve));
		expect(texts(element, '[data-conflicts] li')).toHaveLength(15);
	});

	it('asks to reload a save read before the relations were', async () => {
		const element = await render({ map });
		expect(element.textContent).toContain('Reload this save to see the faction relations');
	});
});
