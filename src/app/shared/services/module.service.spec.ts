import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ModuleService } from './module.service';

describe('ModuleService', () => {
	it('finds a module by the macro id a save names it with', () => {
		const modules = TestBed.inject(ModuleService);
		const habitat = modules.getByMacroId('hab_arg_l_01');
		expect(habitat?.id).toBe('module_arg_hab_l_01');
		expect(habitat?.workForce?.capacity).toBe(1000);
		expect(modules.getByMacroId('no_such_module')).toBeUndefined();
	});
});
