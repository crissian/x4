import { Component, inject } from '@angular/core';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import { SectorMapLinkComponent } from '../../shared/components/sector-map-link.component';
import type { HostileStationRow } from '../hostile-forces-model';
import { HostileForcesStore } from '../hostile-forces-store';
import { HostileColumns } from './hostile-columns';

/** The chosen faction's stations with their stock and the ships their yards are building. */
@Component({
	selector: 'app-hostile-stations',
	imports: [DataGridComponent, SectorMapLinkComponent],
	templateUrl: './hostile-stations.component.html',
})
export class HostileStationsComponent {
	protected readonly store = inject(HostileForcesStore);
	protected readonly columns = HostileColumns.stations();
	protected readonly trackBy = (row: HostileStationRow) => row.id;
}
