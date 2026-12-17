import { Component, computed, effect, inject, input } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideMap } from '@lucide/angular';
import { EnumLabels } from '../../core/enum-labels';
import { NumberFormats } from '../../core/format/number-formats';
import { HeatMapComponent } from '../../map/heat-map/heat-map.component';
import { SavePageComponent } from '../../shared/components/save-page/save-page.component';
import { StatTileComponent } from '../../shared/components/stat-tile.component';
import { TabItem, TabsComponent } from '../../shared/components/tabs/tabs.component';
import { StationTypes } from '../../shared/services/station-types';
import { FORCE_SIZE_CODES } from '../../savegame/forces/force-strength';
import { FORCE_SIZES, type ForceDiscovery } from '../faction-forces-model';
import { FactionForcesStore, type ForceTab } from '../faction-forces-store';
import { ForceJobsComponent } from './force-jobs.component';
import { ForceShipsComponent } from './force-ships.component';
import { ForceStationsComponent } from './force-stations.component';

/** The ships, stations and jobs of one faction in the active save: a faction picker, summary tiles, a strength map that narrows the page to a sector, then tabs. */
@Component({
	imports: [
		FormField,
		ForceJobsComponent,
		ForceShipsComponent,
		ForceStationsComponent,
		HeatMapComponent,
		LucideMap,
		RouterLink,
		SavePageComponent,
		StatTileComponent,
		TabsComponent,
	],
	templateUrl: './faction-forces-page.component.html',
	providers: [FactionForcesStore],
})
export default class FactionForcesPageComponent {
	protected readonly store = inject(FactionForcesStore);
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);
	/** The sector to narrow to, from `?sector=`. */
	readonly sector = input<string>();
	protected readonly whole = NumberFormats.whole;
	protected readonly factionForm = this.store.factionForm;
	protected readonly discoveryForm = this.store.discoveryForm;

	protected readonly discoveries: { id: ForceDiscovery; label: string }[] = [
		{ id: 'all', label: $localize`All sectors` },
		{ id: 'discovered', label: $localize`Discovered only` },
		{ id: 'undiscovered', label: $localize`Not discovered` },
	];

	protected readonly tabs = computed<TabItem<ForceTab>[]>(() => [
		{ id: 'ships', label: $localize`:forces tab:Ships`, count: this.store.ships().length },
		{ id: 'stations', label: $localize`:forces tab:Stations`, count: this.store.stations().length },
		{ id: 'jobs', label: $localize`:forces tab:Jobs`, count: this.store.jobs().length },
	]);

	/** The ship counts by size, e.g. "Large 3 · Small 12". */
	protected readonly sizeSplit = computed(() =>
		FORCE_SIZES.map((size, i) => ({ size, count: this.store.summary().bySize[i] }))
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

	/** The heat map's values: the strength of the faction by sector on a log scale, as the galaxy map shades it. */
	protected readonly values = computed(
		() => new Map([...this.store.strength()].map(([id, x]) => [id, Math.log1p(x.strength)] as const))
	);
	/** The strongest sector's value, the end of the map's colour scale. */
	protected readonly scale = computed(() => Math.max(Math.log1p(1), ...this.values().values()));
	protected readonly mapLabel = computed(
		() =>
			$localize`Strength of ${this.store.factions().find((x) => x.id === this.store.faction())?.name}:faction: by sector`
	);

	constructor() {
		effect(() => this.store.sector.set(this.sector() || undefined));
		// keep a `?faction=` in the address the same as the picker, so a reload or a bookmark opens what is shown
		let shown: string | undefined;
		effect(() => {
			const faction = this.store.faction();
			const previous = shown;
			shown = faction;
			if (
				previous !== undefined &&
				previous !== faction &&
				(this.sector() || this.route.snapshot.queryParamMap.has('faction'))
			) {
				void this.router.navigate([], {
					relativeTo: this.route,
					queryParams: { faction },
					queryParamsHandling: 'merge',
					replaceUrl: true,
				});
			}
		});
	}

	/** "Hub: strength 31 (S 2 · XL 1, stations 3)", from the real numbers, not the log values the map is given. */
	protected readonly format = (sectorId: string, name: string): string => {
		const forces = this.store.strength().get(sectorId);
		const strength = NumberFormats.whole(forces?.strength ?? 0);
		const ships = (forces?.ships ?? [])
			.flatMap((count, size) => (count ? `${FORCE_SIZE_CODES[size]} ${count}` : []))
			.join(' · ');
		return $localize`${name}:sector:: strength ${strength}:strength: (${ships || '-'}:ships:, stations ${NumberFormats.whole(forces?.stations ?? 0)}:stations:)`;
	};

	/** Shows the sector in the address, so that it can be linked and the back button undoes it; `null` removes it. */
	protected narrowTo(sector: string | null) {
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: { faction: this.store.faction(), sector },
			queryParamsHandling: 'merge',
		});
	}
}
