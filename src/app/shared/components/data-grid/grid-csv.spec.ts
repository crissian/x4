import { describe, expect, it } from 'vitest';
import type { GridColumn } from './grid-column';
import { GridCsv } from './grid-csv';
import type { PreparedRow } from './grid-values';

interface Row {
	name: string;
	size: number;
	price: number;
	stock: string[];
}

const prepared = (row: Row, texts: Record<string, string>): PreparedRow<Row> => ({
	row,
	values: { name: row.name, size: row.size, price: row.price, stock: row.stock.slice(0, 1).join(', ') },
	sortValues: {},
	texts,
});

describe('GridCsv', () => {
	const columns: GridColumn<Row>[] = [
		{ key: 'name', caption: 'Name' },
		{
			key: 'size',
			caption: 'Size',
			type: 'number',
			display: (x) => ['Small', 'Large'][x.size],
			exportValue: (x) => ['Small', 'Large'][x.size],
		},
		{ key: 'price', caption: 'Price (Cr)', type: 'number', display: (x) => `+${x.price}` },
		{ key: 'stock', caption: 'Stock', exportValue: (x) => x.stock.join(', ') },
		{ key: 'calculator', caption: 'Calculator', exportable: false },
	];

	it('writes a header and one line per row: numbers raw even when displayed otherwise, text as shown, the export value where there is one', () => {
		const rows = [
			prepared(
				{ name: 'Wharf', size: 1, price: 1234567.5, stock: ['Hull Parts', 'Energy Cells'] },
				{ name: 'Wharf', size: 'Large', price: '1,234,568', stock: 'Hull Parts' }
			),
		];
		expect(GridCsv.build(columns, rows)).toBe(
			'Name,Size,Price (Cr),Stock\r\nWharf,Large,1234567.5,"Hull Parts, Energy Cells"\r\n'
		);
	});

	it('quotes fields with commas, quotes or line breaks and doubles the quotes', () => {
		const rows = [
			prepared(
				{ name: 'The "Big" One', size: 0, price: 0, stock: [] },
				{ name: 'The "Big" One', size: 'Small', price: '0', stock: '' }
			),
			prepared(
				{ name: 'a\nb', size: 0, price: 0, stock: [] },
				{ name: 'a\nb', size: 'Small', price: '0', stock: '' }
			),
		];
		expect(GridCsv.build(columns.slice(0, 1), rows)).toBe('Name\r\n"The ""Big"" One"\r\n"a\nb"\r\n');
	});

	it('neutralises a field a spreadsheet would read as a formula', () => {
		const rows = [
			prepared(
				{ name: '=SUM(A1)', size: 0, price: -5, stock: [] },
				{ name: '=SUM(A1)', size: '', price: '-5', stock: '' }
			),
		];
		expect(GridCsv.build([columns[0], columns[2]], rows)).toBe("Name,Price (Cr)\r\n'=SUM(A1),-5\r\n");
	});

	it('names the file after the grid and the day', () => {
		expect(GridCsv.fileName('Faction forces: Xenon ships', new Date('2026-12-17T10:00:00Z'))).toBe(
			'faction-forces-xenon-ships-2026-12-17.csv'
		);
	});
});
