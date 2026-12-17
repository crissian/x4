import type { GridColumn } from './grid-column';
import type { PreparedRow } from './grid-values';

/** Writes `DataGridComponent` rows as CSV for spreadsheets: comma separated, CRLF line ends. */
export class GridCsv {
	/** A field a spreadsheet would run as a formula. */
	private static readonly FORMULA = /^[=+\-@\t\r]/;

	/** A header line with the captions, then a line per row; columns with `exportable: false` are left out. */
	static build<T>(columns: readonly GridColumn<T>[], rows: readonly PreparedRow<T>[]): string {
		const exported = columns.filter((c) => c.exportable !== false);
		const lines = [
			exported.map((c) => GridCsv.field(c.caption)),
			...rows.map((row) => exported.map((c) => GridCsv.field(GridCsv.value(c, row)))),
		];
		return lines.map((x) => x.join(',') + '\r\n').join('');
	}

	/** `Faction forces: Xenon ships` on 17 December 2026 gives `faction-forces-xenon-ships-2026-12-17.csv`. */
	static fileName(name: string, date = new Date()): string {
		const base = name
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, '-')
			.replace(/^-+|-+$/g, '');
		return `${base || 'export'}-${date.toISOString().slice(0, 10)}.csv`;
	}

	/** The export value, else the raw number of a number column (whatever its display), else the cell text. */
	private static value<T>(column: GridColumn<T>, row: PreparedRow<T>): string | number {
		if (column.exportValue) {
			return column.exportValue(row.row);
		}
		const value = row.values[column.key];
		if (column.type === 'number' && typeof value === 'number') {
			return value;
		}
		return row.texts[column.key] ?? '';
	}

	private static field(value: string | number): string {
		if (typeof value === 'number') {
			return Number.isFinite(value) ? String(value) : '';
		}
		const text = GridCsv.FORMULA.test(value) ? `'${value}` : value;
		return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
	}
}
