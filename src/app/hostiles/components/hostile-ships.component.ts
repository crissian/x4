import { Component, computed, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import { SectorMapLinkComponent } from '../../shared/components/sector-map-link.component';
import type { HostileShipRow } from '../hostile-forces-model';
import { HostileForcesStore } from '../hostile-forces-store';
import { HostileColumns } from './hostile-columns';

/** The chosen faction's ships, one table per group (sector, order or fleet). */
@Component({
	selector: 'app-hostile-ships',
	imports: [DataGridComponent, FormField, SectorMapLinkComponent],
	templateUrl: './hostile-ships.component.html',
})
export class HostileShipsComponent {
	protected readonly store = inject(HostileForcesStore);
	protected readonly groupForm = this.store.groupByForm;
	protected readonly trackBy = (row: HostileShipRow) => row.id;
	/** Fleets keep their order, so their tables do not sort. */
	protected readonly columns = computed(() => HostileColumns.ships(this.store.groupBy() !== 'fleet'));
}
