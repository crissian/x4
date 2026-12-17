import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import type { SavegameSummary } from '../../savegame/savegame-model';
import { SavegameStore } from '../../savegame/savegame-store';
import { FactionDetailComponent } from './faction-detail.component';

describe('FactionDetailComponent', () => {
	const FORCES = {
		ships: [
			{ id: 's1', code: 'A', faction: 'xenon', macro: 'm', size: 1, sector: 'sec' },
			{ id: 's2', code: 'B', faction: 'player', macro: 'm', size: 1, sector: 'sec' },
		],
		stations: [],
		jobs: [{ id: 'argon_patrol', faction: 'argon', waiting: 1 }],
	};

	function render(id: string, data: Record<string, unknown> | null = { forces: FORCES }) {
		const active = signal(
			data ? ({ id: 'x', info: { saveName: 'S', gameTime: 0 }, data } as unknown as SavegameSummary) : undefined
		);
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: SavegameStore, useValue: { active, status: () => 'ok' } }],
		});
		const fixture = TestBed.createComponent(FactionDetailComponent);
		fixture.componentRef.setInput('id', id);
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	it('links to the forces page for a faction in the read selection', () => {
		const link = render('xenon').querySelector<HTMLAnchorElement>('a[href*="/forces"]');
		expect(link?.textContent?.trim()).toBe('Their forces in your save');
		expect(link?.getAttribute('href')).toContain('faction=xenon');
	});

	it('links every faction, the player included, and hides the link without a save', () => {
		expect(render('argon').querySelector('a[href*="/forces"]')?.getAttribute('href')).toContain('faction=argon');
		TestBed.resetTestingModule();
		const own = render('player').querySelector('a[href*="/forces"]');
		expect(own?.getAttribute('href')).toContain('faction=player');
		expect(own?.textContent?.trim()).toBe('Your forces');
		TestBed.resetTestingModule();
		expect(render('xenon', null).querySelector('a[href*="/forces"]')).toBeNull();
	});

	it('hides the link for a selected faction that the save has no forces of', () => {
		expect(render('khaak').querySelector('a[href*="/forces"]')).toBeNull();
		TestBed.resetTestingModule();
		expect(render('xenon', {}).querySelector('a[href*="/forces"]')).toBeNull();
	});
});
