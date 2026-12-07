import { Component, inject } from '@angular/core';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import type { ForceJobRow } from '../faction-forces-model';
import { FactionForcesStore } from '../faction-forces-store';
import { ForceColumns } from './force-columns';

/** The jobs of the chosen faction that spawn ships, with how many ships wait in each. */
@Component({
	selector: 'app-force-jobs',
	imports: [DataGridComponent],
	templateUrl: './force-jobs.component.html',
})
export class ForceJobsComponent {
	protected readonly store = inject(FactionForcesStore);
	protected readonly columns = ForceColumns.jobs();
	protected readonly trackBy = (row: ForceJobRow) => row.id;
}
