import { EnumLabels } from '../../core/enum-labels';
import { NumberFormats } from '../../core/format/number-formats';
import type { GridColumn } from '../../shared/components/data-grid/data-grid.component';
import { PopulationColumns } from '../../shared/components/population-columns';
import { FORCE_SIZES, type ForceJobRow, ForceShipRow, ForceStationRow } from '../faction-forces-model';

/** The columns of the Faction Forces page's ship, station and job tables. */
export class ForceColumns {
	/** How many stocked wares a station row names. */
	private static readonly STOCK_SHOWN = 4;

	/** `sortable` is false and `fleet` true for the fleet grouping, which keeps the fleet order. */
	static ships(sortable: boolean, fleet = false): GridColumn<ForceShipRow>[] {
		const sort = sortable ? {} : { sortable: false };
		const fleetColumn: GridColumn<ForceShipRow>[] = fleet
			? [{ key: 'fleet', caption: $localize`Fleet`, value: (x) => x.fleet ?? '', ...sort }]
			: [];
		return [
			...fleetColumn,
			{ key: 'name', caption: $localize`Name`, hideable: false, ...sort },
			{ key: 'code', caption: $localize`Code`, ...sort },
			{
				key: 'size',
				caption: $localize`Size`,
				type: 'number',
				display: (x) => EnumLabels.label(FORCE_SIZES[x.size] ?? ''),
				exportValue: (x) => EnumLabels.label(FORCE_SIZES[x.size] ?? ''),
				...sort,
			},
			{ key: 'sectorName', caption: $localize`Sector`, ...sort },
			{ key: 'order', caption: $localize`Order`, ...sort },
			{ key: 'assignment', caption: $localize`Assignment`, value: (x) => x.assignment ?? '', ...sort },
			{ key: 'job', caption: $localize`Job`, value: (x) => x.job ?? '', ...sort },
		];
	}

	static stations(): GridColumn<ForceStationRow>[] {
		return [
			{ key: 'name', caption: $localize`Name`, hideable: false },
			{ key: 'code', caption: $localize`Code` },
			{ key: 'sectorName', caption: $localize`Sector` },
			{
				key: 'stock',
				caption: $localize`Stock`,
				sortable: false,
				value: (x) => ForceColumns.stock(x),
				exportValue: (x) => x.stock.map((w) => `${w.name} ${w.amount}`).join('; '),
			},
			...PopulationColumns.of<ForceStationRow>(),
			{
				key: 'builds',
				caption: $localize`Builds`,
				sortable: false,
				value: (x) => ForceColumns.builds(x),
			},
		];
	}

	static jobs(): GridColumn<ForceJobRow>[] {
		return [
			{ key: 'name', caption: $localize`Job`, hideable: false },
			{ key: 'ship', caption: $localize`Ship`, value: (x) => x.ship ?? '' },
			{ key: 'waiting', caption: $localize`Waiting`, type: 'number' },
		];
	}

	/** The stocked wares, e.g. "Ore 1,500 · Silicon 0", or a dash. */
	static stock(row: ForceStationRow): string {
		if (!row.stock.length) {
			return '—';
		}
		const shown = row.stock
			.slice(0, ForceColumns.STOCK_SHOWN)
			.map((x) => `${x.name} ${NumberFormats.whole(x.amount)}`)
			.join(' · ');
		const more = row.stock.length - ForceColumns.STOCK_SHOWN;
		return more > 0 ? $localize`${shown}:wares: +${more}:count: more` : shown;
	}

	/** The queued builds, e.g. "Xenon K ×2 (1 waiting · lacks Energy Cells)", or a dash. */
	static builds(row: ForceStationRow): string {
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
