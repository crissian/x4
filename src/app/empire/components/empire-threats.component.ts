import { Component, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import { FactionLabelComponent } from '../../shared/components/faction-label.component';
import { SectorMapLinkComponent } from '../../shared/components/sector-map-link.component';
import { EmpireStore } from '../empire-store';
import type { EmpireThreatRow } from '../empire-threats';
import { EmpireColumns } from './empire-columns';

/** The hostile warships in and next to the sectors with the player's stations, the strongest first. */
@Component({
	selector: 'app-empire-threats',
	imports: [DataGridComponent, FactionLabelComponent, FormField, RouterLink, SectorMapLinkComponent],
	templateUrl: './empire-threats.component.html',
})
export class EmpireThreatsComponent {
	protected readonly store = inject(EmpireStore);
	protected readonly columns = EmpireColumns.threats();
	protected readonly trackBy = (row: EmpireThreatRow) => row.id;
}
