import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import type { SavegameSummary } from '../../savegame/savegame-model';
import { SavegameStore } from '../../savegame/savegame-store';
import { FactionDetailComponent } from './faction-detail.component';

describe('FactionDetailComponent', () => {
	function render(id: string, withSave = true) {
		const active = signal(
			withSave
				? ({ id: 'x', info: { saveName: 'S', gameTime: 0 }, data: {} } as unknown as SavegameSummary)
				: undefined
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

	it('hides the link for a faction outside the selection, and without a save', () => {
		expect(render('argon').querySelector('a[href*="/forces"]')).toBeNull();
		TestBed.resetTestingModule();
		expect(render('xenon', false).querySelector('a[href*="/forces"]')).toBeNull();
	});
});
