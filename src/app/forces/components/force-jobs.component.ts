import { Component, inject } from '@angular/core';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import type { HostileJobRow } from '../hostile-forces-model';
import { HostileForcesStore } from '../hostile-forces-store';
import { HostileColumns } from './hostile-columns';

/** The jobs of the chosen faction that spawn ships, with how many ships wait in each. */
@Component({
	selector: 'app-hostile-jobs',
	imports: [DataGridComponent],
	templateUrl: './hostile-jobs.component.html',
})
export class HostileJobsComponent {
	protected readonly store = inject(HostileForcesStore);
	protected readonly columns = HostileColumns.jobs();
	protected readonly trackBy = (row: HostileJobRow) => row.id;
}
