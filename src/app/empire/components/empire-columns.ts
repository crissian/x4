import { EnumLabels } from '../../core/enum-labels';
import { Duration } from '../../core/format/duration';
import { JumpTexts } from '../../core/format/jump-texts';
import { NumberFormats } from '../../core/format/number-formats';
import { FORCE_SIZE_CODES } from '../../savegame/forces/force-strength';
import type { GridColumn, SortState } from '../../shared/components/data-grid/data-grid.component';
import { PopulationColumns } from '../../shared/components/population-columns';
import { EmpireBalance, type EmpireBalanceRow } from '../empire-balance';
import type { EmpireShipRow, EmpireStationRow } from '../empire-model';
import type { EmpireThreatRow } from '../empire-threats';

/** The columns of the empire page's ship, station, production balance and threat tables. */
export class EmpireColumns {
	/** The production balance opens with the largest shortage first. */
	static readonly BALANCE_SORT: SortState = { key: 'net', direction: 1 };

	/** How many stored wares a station row names. */
	private static readonly STORAGE_SHOWN = 3;

	/** How many stations a threat row names. */
	private static readonly THREATENED_SHOWN = 3;

	static ships(): GridColumn<EmpireShipRow>[] {
		return [
			{ key: 'label', caption: $localize`Name`, hideable: false },
			{ key: 'code', caption: $localize`Code` },
			{
				key: 'modelName',
				caption: $localize`Ship`,
				link: (x) => (x.model ? ['/ships', x.modelId] : undefined),
			},
			{ key: 'size', caption: $localize`Size`, display: (x) => (x.size ? EnumLabels.label(x.size) : '') },
			{
				key: 'purpose',
				caption: $localize`Role`,
				display: (x) => (x.purpose ? EnumLabels.label(x.purpose) : ''),
			},
			{ key: 'sectorName', caption: $localize`Sector` },
			{
				key: 'order',
				caption: $localize`Order`,
				title: (x) =>
					[x.orderId, x.defaultOrder ? $localize`Default order: ${x.defaultOrder}:order:` : '']
						.filter(Boolean)
						.join(' · ') || undefined,
			},
			{
				key: 'assignment',
				caption: $localize`Assignment`,
				value: (x) => x.assignment ?? '',
				title: (x) => x.assignmentId,
			},
			{ key: 'commander', caption: $localize`Commander`, value: (x) => x.commander ?? '' },
			{ key: 'fleet', caption: $localize`Fleet`, hidden: true },
			{
				key: 'subordinates',
				caption: $localize`Subordinates`,
				type: 'number',
				display: (x) => (x.subordinates ? NumberFormats.whole(x.subordinates) : ''),
			},
		];
	}

	static stations(): GridColumn<EmpireStationRow>[] {
		return [
			{ key: 'name', caption: $localize`Name`, hideable: false },
			{ key: 'code', caption: $localize`Code` },
			{ key: 'sectorName', caption: $localize`Sector` },
			{ key: 'modules', caption: $localize`Modules`, type: 'number' },
			{ key: 'products', caption: $localize`Products`, value: (x) => x.products.join(', ') },
			{
				key: 'stalled',
				caption: $localize`Stalled lines`,
				type: 'number',
				value: (x) => x.stalledLines,
				display: (x) =>
					x.stalledLines
						? `${NumberFormats.whole(x.stalledLines)}: ${x.stalled.map((item) => item.name).join(', ')}`
						: '',
				exportValue: (x) => x.stalled.map((item) => `${item.name} ${item.lines}`).join('; '),
				dot: (x) => (x.stalledLines ? { tone: 'red', level: 3 } : undefined),
				title: (x) => EmpireColumns.stalled(x),
			},
			{
				key: 'storage',
				caption: $localize`Storage`,
				type: 'number',
				value: (x) => x.storage.reduce((sum, item) => sum + item.amount, 0),
				display: (x) => EmpireColumns.storage(x),
				exportValue: (x) => x.storage.map((item) => `${item.name} ${item.amount}`).join('; '),
				title: (x) => x.storage.map((item) => `${item.name}: ${NumberFormats.whole(item.amount)}`).join('\n'),
			},
			...PopulationColumns.of<EmpireStationRow>(),
			{ key: 'money', caption: $localize`Money (Cr)`, type: 'number' },
			{
				key: 'ships',
				caption: $localize`Ships`,
				type: 'number',
				display: (x) => (x.ships ? NumberFormats.whole(x.ships) : ''),
			},
			{
				key: 'calculator',
				caption: $localize`Station Calculator`,
				value: (x) => x.layout?.rows.length ?? 0,
				sortable: false,
				filterable: false,
				exportable: false,
			},
		];
	}

	static balance(): GridColumn<EmpireBalanceRow>[] {
		// rounded away from zero, so the net of a rounded flow matches it
		const rounded = (value: number) => Math.sign(value) * Math.round(Math.abs(value));
		const perHour = (value: number) => NumberFormats.whole(rounded(value));
		return [
			{ key: 'name', caption: $localize`Ware`, hideable: false, link: (x) => ['/wares', x.id] },
			{
				key: 'produced',
				caption: $localize`Produced/h`,
				type: 'number',
				display: (x) => perHour(x.produced),
				exportValue: (x) => rounded(x.produced),
			},
			{
				key: 'consumed',
				caption: $localize`Consumed/h`,
				type: 'number',
				display: (x) => perHour(x.consumed),
				exportValue: (x) => rounded(x.consumed),
			},
			{
				key: 'net',
				caption: $localize`Net/h`,
				type: 'number',
				display: (x) => (x.net > 0 ? '+' : '') + perHour(x.net),
				exportValue: (x) => rounded(x.net),
				bar: (x) => EmpireBalance.share(x),
				dot: (x) => (x.net < 0 ? { tone: 'red', level: 3 } : undefined),
			},
			{ key: 'stations', caption: $localize`Stations`, type: 'number' },
			{
				key: 'mined',
				caption: $localize`Mined`,
				lookup: [
					{ value: true, label: $localize`Mined or collected` },
					{ value: false, label: $localize`Produced` },
				],
			},
			{
				key: 'chain',
				caption: $localize`Production Chain`,
				sortable: false,
				filterable: false,
				exportable: false,
			},
		];
	}

	static threats(): GridColumn<EmpireThreatRow>[] {
		return [
			{ key: 'sectorName', caption: $localize`Sector`, hideable: false },
			{ key: 'faction', caption: $localize`Faction`, value: (x) => x.faction.name },
			{ key: 'strength', caption: $localize`Strength`, type: 'number' },
			{
				key: 'shipTotal',
				caption: $localize`Ships`,
				type: 'number',
				display: (x) => EmpireColumns.sizes(x),
				link: () => ['/forces'],
				queryParams: (x) => ({ faction: x.faction.id, sector: x.sector }),
			},
			{
				key: 'orders',
				caption: $localize`Orders`,
				value: (x) => x.orders.map((o) => `${o.name} ${NumberFormats.whole(o.count)}`).join(', '),
			},
			{
				key: 'jumps',
				caption: $localize`Distance`,
				type: 'number',
				display: (x) => JumpTexts.away(x.jumps),
			},
			{
				key: 'stations',
				caption: $localize`Your stations nearby`,
				value: (x) => x.stations.map((s) => s.name).join(', '),
				sortValue: (x) => x.stations.length,
				display: (x) => EmpireColumns.threatened(x),
				exportValue: (x) => x.stations.map((s) => s.name).join('; '),
				title: (x) => x.stations.map((s) => `${s.name}: ${JumpTexts.away(s.jumps)}`).join('\n'),
			},
		];
	}

	/** The ship counts by size, the largest first, e.g. "XL 1, S 12". */
	private static sizes(row: EmpireThreatRow): string {
		return row.ships
			.map((count, size) => (count ? `${FORCE_SIZE_CODES[size]} ${NumberFormats.whole(count)}` : ''))
			.filter(Boolean)
			.reverse()
			.join(', ');
	}

	/** The nearest stations, e.g. "Ore Refinery, Wharf, Depot +2 more". */
	private static threatened(row: EmpireThreatRow): string {
		return EmpireColumns.withMore(
			row.stations.map((x) => x.name),
			EmpireColumns.THREATENED_SHOWN
		);
	}

	/** One line per ware the station's production waits for. */
	private static stalled(row: EmpireStationRow): string | undefined {
		if (!row.stalledLines) {
			return undefined;
		}
		return [
			$localize`Production lines waiting for wares at save time`,
			...row.stalled.map(
				(x) =>
					`${x.name}: ` +
					$localize`lines: ${x.lines}:INTERPOLATION:, waiting ${Duration.hoursMinutes(x.seconds)}:INTERPOLATION_1:`
			),
		].join('\n');
	}

	/** The largest stored wares, e.g. "Energy Cells 9,000, Water 120 +2 more". */
	private static storage(row: EmpireStationRow): string {
		return EmpireColumns.withMore(
			row.storage.map((item) => `${item.name} ${NumberFormats.whole(item.amount)}`),
			EmpireColumns.STORAGE_SHOWN
		);
	}

	private static withMore(items: readonly string[], limit: number): string {
		const shown = items.slice(0, limit).join(', ');
		const more = items.length - limit;
		return more > 0 ? $localize`${shown}:wares: +${more}:count: more` : shown;
	}
}
