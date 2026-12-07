import { Component, computed, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import { SectorMapLinkComponent } from '../../shared/components/sector-map-link.component';
import type { ForceShipRow } from '../faction-forces-model';
import { FactionForcesStore } from '../faction-forces-store';
import { ForceColumns } from './force-columns';

/** The chosen faction's ships, one paged table, ordered by sector, order or fleet. */
@Component({
	selector: 'app-force-ships',
	imports: [DataGridComponent, FormField, SectorMapLinkComponent],
	templateUrl: './force-ships.component.html',
})
export class ForceShipsComponent {
	protected readonly store = inject(FactionForcesStore);
	protected readonly groupForm = this.store.groupByForm;
	protected readonly trackBy = (row: ForceShipRow) => row.id;
	/** The fleet order is the tree order, so it does not sort. */
	protected readonly columns = computed(() =>
		ForceColumns.ships(this.store.groupBy() !== 'fleet', this.store.groupBy() === 'fleet')
	);
}
