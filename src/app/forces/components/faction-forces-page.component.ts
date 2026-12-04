import { Component, computed, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { LucideMap } from '@lucide/angular';
import { EnumLabels } from '../../core/enum-labels';
import { NumberFormats } from '../../core/format/number-formats';
import { SavePageComponent } from '../../shared/components/save-page/save-page.component';
import { StatTileComponent } from '../../shared/components/stat-tile.component';
import { TabItem, TabsComponent } from '../../shared/components/tabs/tabs.component';
import { StationTypes } from '../../shared/services/station-types';
import { HOSTILE_SIZES } from '../hostile-forces-model';
import { HostileForcesStore, type HostileTab } from '../hostile-forces-store';
import { HostileJobsComponent } from './hostile-jobs.component';
import { HostileShipsComponent } from './hostile-ships.component';
import { HostileStationsComponent } from './hostile-stations.component';

/** The Xenon and Kha'ak ships, stations and jobs of the active save: summary tiles, then tabs. */
@Component({
	imports: [
		FormField,
		HostileJobsComponent,
		HostileShipsComponent,
		HostileStationsComponent,
		LucideMap,
		RouterLink,
		SavePageComponent,
		StatTileComponent,
		TabsComponent,
	],
	templateUrl: './hostile-forces-page.component.html',
	providers: [HostileForcesStore],
})
export default class HostileForcesPageComponent {
	protected readonly store = inject(HostileForcesStore);
	protected readonly whole = NumberFormats.whole;
	protected readonly factionForm = this.store.factionForm;
	protected readonly discoveredForm = this.store.discoveredOnlyForm;

	protected readonly tabs = computed<TabItem<HostileTab>[]>(() => [
		{ id: 'ships', label: $localize`:hostiles tab:Ships`, count: this.store.ships().length },
		{ id: 'stations', label: $localize`:hostiles tab:Stations`, count: this.store.stations().length },
		{ id: 'jobs', label: $localize`:hostiles tab:Jobs`, count: this.store.jobs().length },
	]);

	/** The ship counts by size, e.g. "Large 3 · Small 12". */
	protected readonly sizeSplit = computed(() =>
		HOSTILE_SIZES.map((size, i) => ({ size, count: this.store.summary().bySize[i] }))
			.filter((x) => x.count)
			.map((x) => `${EnumLabels.label(x.size)} ${x.count}`)
			.join(' · ')
	);
	/** The most common orders, e.g. "Patrol 42 · Mining 31". */
	protected readonly orders = computed(() =>
		this.store
			.summary()
			.topOrders.map((x) => `${x.name} ${NumberFormats.whole(x.count)}`)
			.join(' · ')
	);
	/** The stations by type, e.g. "Shipyard 2 · Wharf 3 · Defence 11". */
	protected readonly stationTypes = computed(() =>
		this.store
			.summary()
			.stations.map((x) => `${StationTypes.info(x.type).label} ${NumberFormats.whole(x.count)}`)
			.join(' · ')
	);
	protected readonly buildsWaiting = computed(
		() => $localize`${NumberFormats.whole(this.store.summary().buildsWaiting)}:count: waiting`
	);
}
