import { EnumLabels } from '../../core/enum-labels';
import { NumberFormats } from '../../core/format/number-formats';
import type { GridColumn } from '../../shared/components/data-grid/data-grid.component';
import type { HostileJobRow, HostileShipRow, HostileStationRow } from '../hostile-forces-model';

/** The columns of the Hostile Forces page's ship, station and job tables. */
export class HostileColumns {
	/** The ship sizes by `HostileShipRow.size`. */
	private static readonly SIZES = ['Small', 'Medium', 'Large', 'Extra Large'];

	/** How many stocked wares a station row names. */
	private static readonly STOCK_SHOWN = 4;

	/** `sortable` is false for the fleet grouping, which keeps the fleet order. */
	static ships(sortable: boolean): GridColumn<HostileShipRow>[] {
		const sort = sortable ? {} : { sortable: false };
		return [
			{ key: 'name', caption: $localize`Name`, hideable: false, ...sort },
			{
				key: 'size',
				caption: $localize`Size`,
				type: 'number',
				display: (x) => EnumLabels.label(HostileColumns.SIZES[x.size] ?? ''),
				...sort,
			},
			{ key: 'sectorName', caption: $localize`Sector`, ...sort },
			{ key: 'order', caption: $localize`Order`, ...sort },
			{ key: 'assignment', caption: $localize`Assignment`, value: (x) => x.assignment ?? '', ...sort },
			{ key: 'job', caption: $localize`Job`, value: (x) => x.job ?? '', ...sort },
		];
	}

	static stations(): GridColumn<HostileStationRow>[] {
		return [
			{ key: 'name', caption: $localize`Name`, hideable: false },
			{ key: 'sectorName', caption: $localize`Sector` },
			{
				key: 'stock',
				caption: $localize`Stock`,
				sortable: false,
				value: (x) => HostileColumns.stock(x),
			},
			{
				key: 'builds',
				caption: $localize`Builds`,
				sortable: false,
				value: (x) => HostileColumns.builds(x),
			},
		];
	}

	static jobs(): GridColumn<HostileJobRow>[] {
		return [
			{ key: 'name', caption: $localize`Job`, hideable: false },
			{ key: 'ship', caption: $localize`Ship`, value: (x) => x.ship ?? '' },
			{ key: 'waiting', caption: $localize`Waiting`, type: 'number' },
		];
	}

	/** The stocked wares, e.g. "Ore 1,500 · Silicon 0", or a dash. */
	static stock(row: HostileStationRow): string {
		if (!row.stock.length) {
			return '—';
		}
		const shown = row.stock
			.slice(0, HostileColumns.STOCK_SHOWN)
			.map((x) => `${x.name} ${NumberFormats.whole(x.amount)}`)
			.join(' · ');
		const more = row.stock.length - HostileColumns.STOCK_SHOWN;
		return more > 0 ? $localize`${shown}:wares: +${more}:count: more` : shown;
	}

	/** The queued builds, e.g. "Xenon K ×2 (1 waiting · lacks Energy Cells)", or a dash. */
	static builds(row: HostileStationRow): string {
		if (!row.builds.length) {
			return '—';
		}
		return row.builds
			.map((b) => {
				const parts = [
					$localize`${NumberFormats.whole(b.waiting)}:count: waiting`,
					...(b.missing.length ? [$localize`lacks ${b.missing.join(', ')}:wares:`] : []),
				];
				return `${b.name} ×${b.count} (${parts.join(' · ')})`;
			})
			.join('; ');
	}
}
