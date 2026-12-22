import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { LayoutService } from '../services/layout-service';
import { ImportPlanResultComponent } from './import-plan-result.component';

describe('import plan result filter', () => {
	beforeEach(() => {
		localStorage.clear();
		const service = TestBed.inject(LayoutService);
		service.saveLayout({ name: 'Warf - Food', config: [{ moduleId: 'module_arg_prod_foodrations_01', count: 2 }] });
		service.saveLayout({ name: 'Warf 10x10', config: [{ moduleId: 'module_gen_prod_hullparts_01', count: 4 }] });
	});

	function setup() {
		const fixture = TestBed.createComponent(ImportPlanResultComponent);
		fixture.componentInstance.result.set({ error: null, layouts: ['Warf - Food', 'Warf 10x10'] });
		fixture.detectChanges();
		const element = fixture.nativeElement as HTMLElement;
		const links = () => Array.from(element.querySelectorAll('button.link-button')).map((x) => x.textContent?.trim());
		return { fixture, links };
	}

	it('lists the imported plans that match the plan or ware name', () => {
		const { fixture, links } = setup();
		expect(links()).toEqual(['Warf - Food', 'Warf 10x10']);

		fixture.componentInstance.search.set({ text: 'hull parts' });
		fixture.detectChanges();
		expect(links()).toEqual(['Warf 10x10']);
	});

	it('clears the filter when another import comes in', () => {
		const { fixture } = setup();
		fixture.componentInstance.search.set({ text: 'food' });
		fixture.componentInstance.result.set({ error: null, layouts: ['Warf - Food'] });
		expect(fixture.componentInstance.search().text).toBe('');
	});
});
