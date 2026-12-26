import { LocalStorage } from '../../../core/services/local-storage';
import type { GridColumn, SortState } from './grid-column';

/** The filters by column key, the sorting and the page of a grid. */
export interface GridView {
	filters: Record<string, string>;
	sorts: SortState[];
	page: number;
}

/** The view a user left a grid with, kept in session storage: each tab has its own, gone when the tab closes. */
export class GridViewState {
	/** The saved view, without the filters and sorts the columns no longer offer; null when none was saved. */
	static read<T>(key: string, columns: readonly GridColumn<T>[]): GridView | null {
		return LocalStorage.read<GridView | null>(
			GridViewState.key(key),
			null,
			(value) => GridViewState.parse(value, columns),
			'session'
		);
	}

	static write(key: string, { filters, sorts, page }: GridView) {
		const active = Object.fromEntries(Object.entries(filters).filter(([, x]) => x !== ''));
		LocalStorage.write(GridViewState.key(key), { filters: active, sorts, page }, 'session');
	}

	private static key(key: string): string {
		return `grid-view:${key}`;
	}

	private static parse<T>(value: unknown, columns: readonly GridColumn<T>[]): GridView | undefined {
		const { filters, sorts, page } = value as Partial<GridView>;
		if (typeof filters !== 'object' || !Array.isArray(sorts)) {
			return undefined;
		}
		return {
			filters: Object.fromEntries(
				columns.flatMap((column) => {
					const filter: unknown = filters[column.key];
					const offered = !column.lookup || column.lookup.some((x) => String(x.value) === filter);
					return typeof filter === 'string' && offered ? [[column.key, filter]] : [];
				})
			),
			sorts: sorts.filter(
				(sort) => (sort?.direction === 1 || sort?.direction === -1) && columns.some((x) => x.key === sort.key)
			),
			page: Number.isInteger(page) && page! > 0 ? page! : 0,
		};
	}
}
