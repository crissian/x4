import { Component, computed, inject, input } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { Duration } from '../../core/format/duration';
import { RoutePlanner } from '../../map/route-planner';
import { StationTypeBadgeComponent } from '../../map/station-type-badge.component';
import { FactionLabelComponent } from '../../shared/components/faction-label.component';
import { ListLimit } from '../../shared/components/list-limit';
import { SavePageComponent } from '../../shared/components/save-page/save-page.component';
import { SectorInputComponent } from '../../shared/components/sector-input.component';
import type { StationModule } from '../../shared/services/model/model';
import { ModuleStationFinder } from './module-station-finder';

/** "Stations with this module": where the module stands in the active save, nearest first from a picked sector. */
@Component({
	selector: 'app-module-stations',
	imports: [
		FactionLabelComponent,
		FormField,
		RouterLink,
		SavePageComponent,
		SectorInputComponent,
		StationTypeBadgeComponent,
	],
	templateUrl: './module-stations.component.html',
	providers: [ModuleStationFinder],
})
export class ModuleStationsComponent {
	readonly module = input.required<StationModule>();

	protected readonly finder = inject(ModuleStationFinder);
	protected readonly origin = this.finder.origin;
	protected readonly list = new ListLimit(
		computed(() => this.finder.rows() ?? []),
		20
	);
	/** The travel drive speed and charge the times assume: the map route panel's defaults. */
	protected readonly speed = RoutePlanner.DEFAULT_OPTIONS.speed;
	protected readonly charge = RoutePlanner.DEFAULT_OPTIONS.charge;
	protected readonly duration = Duration.short;

	constructor() {
		this.finder.connect(this.module);
	}
}
