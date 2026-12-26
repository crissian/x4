import { beforeEach, describe, expect, it } from 'vitest';
import type { GridColumn } from './grid-column';
import { GridLookups } from './grid-lookups';
import { GridViewState } from './grid-view-state';

const COLUMNS: GridColumn<unknown>[] = [
	{ key: 'name', caption: 'Name' },
	{ key: 'size', caption: 'Size', lookup: GridLookups.of(['small', 'large']) },
];

describe('GridViewState', () => {
	beforeEach(() => {
		localStorage.clear();
		sessionStorage.clear();
	});

	it('keeps the view of a grid in the session', () => {
		const view = { filters: { size: 'small' }, sorts: [{ key: 'name', direction: -1 as const }], page: 2 };
		GridViewState.write('k', { ...view, filters: { ...view.filters, name: '' } });
		expect(GridViewState.read('k', COLUMNS)).toEqual(view);
		expect(GridViewState.read('other', COLUMNS)).toBeNull();
		expect(localStorage.length).toBe(0);
	});

	it('drops what the columns no longer offer', () => {
		GridViewState.write('k', {
			filters: { size: 'huge', gone: 'x', name: 'a' },
			sorts: [{ key: 'gone', direction: 1 }],
			page: 0,
		});
		expect(GridViewState.read('k', COLUMNS)).toEqual({ filters: { name: 'a' }, sorts: [], page: 0 });
	});

	it('ignores stored values that are not a view', () => {
		for (const value of ['1', '[]', '{"filters":{}}', 'no json']) {
			sessionStorage.setItem('grid-view:k', value);
			expect(GridViewState.read('k', COLUMNS)).toBeNull();
		}
	});
});
