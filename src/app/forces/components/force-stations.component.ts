import { Component, inject } from '@angular/core';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import { SectorMapLinkComponent } from '../../shared/components/sector-map-link.component';
import type { ForceStationRow } from '../faction-forces-model';
import { FactionForcesStore } from '../faction-forces-store';
import { ForceColumns } from './force-columns';

/** The chosen faction's stations with their stock and the ships their yards are building. */
@Component({
	selector: 'app-force-stations',
	imports: [DataGridComponent, SectorMapLinkComponent],
	templateUrl: './force-stations.component.html',
})
export class ForceStationsComponent {
	protected readonly store = inject(FactionForcesStore);
	protected readonly columns = ForceColumns.stations();
	protected readonly trackBy = (row: ForceStationRow) => row.id;
}
