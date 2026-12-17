import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FactionService } from './faction.service';

describe('FactionService', () => {
	it('names a faction, the nameless ownerless one and unknown ids included', () => {
		const factions = TestBed.inject(FactionService);
		expect(factions.nameOf('argon')).toBe('Argon Federation');
		expect(factions.getEntity('ownerless')?.name).toBe('');
		expect(factions.nameOf('ownerless')).toBe('Ownerless');
		expect(factions.nameOf('modfaction')).toBe('modfaction');
	});
});
