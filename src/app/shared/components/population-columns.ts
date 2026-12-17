import { NumberFormats } from '../../core/format/number-formats';
import type { GridColumn } from './data-grid/data-grid.component';

/** The Population and Max population columns of the station tables; blank where nobody lives. */
export class PopulationColumns {
	static of<T extends { population: number; capacity: number }>(): GridColumn<T>[] {
		return [
			{
				key: 'population',
				caption: $localize`Population`,
				type: 'number',
				display: (x) => (x.population ? NumberFormats.whole(x.population) : ''),
			},
			{
				key: 'capacity',
				caption: $localize`Max population`,
				type: 'number',
				display: (x) => (x.capacity ? NumberFormats.whole(x.capacity) : ''),
				title: (x) =>
					x.capacity ? $localize`${Math.round((x.population / x.capacity) * 100)}:percent:% full` : undefined,
			},
		];
	}
}
