import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { LucideX } from '@lucide/angular';
import { GAME_VERSIONS } from '../shared/services/constants';
import { MapCanvasComponent } from './canvas/map-canvas.component';
import { MAP_PROVIDERS } from './map-providers';
import { MapStations } from './map-stations';
import { MapStore, PanelTab } from './map-store';
import { MapSaveLayer } from './save/map-save-layer';
import { MapAbandonedPanelComponent } from './panels/map-abandoned-panel.component';
import { MapHostilesPanelComponent } from './panels/map-hostiles-panel.component';
import { MapMiningPanelComponent } from './panels/map-mining-panel.component';
import { MapRoutePanelComponent } from './panels/map-route-panel.component';
import { MapStationsPanelComponent } from './panels/map-stations-panel.component';
import { MapVaultsPanelComponent } from './panels/map-vaults-panel.component';
import { MapVaults } from './map-vaults';
import { SectorInputComponent } from '../shared/components/sector-input.component';
import { SectorWrecks } from '../savegame/map/sector-wrecks';

/** Galaxy map page: map settings, the map and the side panel tabs. */
@Component({
	selector: 'app-map',
	imports: [
		FormField,
		SectorInputComponent,
		LucideX,
		MapCanvasComponent,
		MapRoutePanelComponent,
		MapMiningPanelComponent,
		MapStationsPanelComponent,
		MapAbandonedPanelComponent,
		MapVaultsPanelComponent,
		MapHostilesPanelComponent,
		RouterLink,
	],
	providers: MAP_PROVIDERS,
	templateUrl: './map.component.html',
})
export default class MapComponent {
	private readonly router = inject(Router);
	protected readonly store = inject(MapStore);
	protected readonly save = inject(MapSaveLayer);
	private readonly stations = inject(MapStations);
	private readonly vaults = inject(MapVaults);

	/** Sector to highlight, from the `?sector=` query parameter. */
	readonly sector = input<string>();
	/** Route start and destination, from the `?from=` and `?to=` query parameters. */
	readonly from = input<string>();
	readonly to = input<string>();
	/** A layer to show with its panel, from the `?layer=` query parameter: `vaults`. */
	readonly layer = input<string>();
	/** How to color the sectors, from the `?mode=` query parameter: `forces` or `wrecks`. */
	readonly mode = input<string>();
	/** The faction whose strength forces mode shows, from the `?faction=` query parameter. */
	readonly faction = input<string>();
	/** The wrecks wrecks mode counts, from the `?wrecks=` query parameter: `xenon`, `khaak` or `other`. */
	readonly wrecks = input<string>();
	/** The owner whose stations show, with the Stations tab open, from the `?owner=` query parameter: `player`. */
	readonly owner = input<string>();

	protected readonly gameVersions = GAME_VERSIONS;
	protected readonly wreckGroups = SectorWrecks.GROUPS.map((id) => ({ id, label: SectorWrecks.label(id) }));
	protected readonly versionsOpen = signal(false);
	protected readonly tabs: { id: PanelTab; label: string }[] = [
		{ id: 'route', label: $localize`Route` },
		{ id: 'mining', label: $localize`Mining` },
		{ id: 'stations', label: $localize`Stations` },
		{ id: 'abandoned', label: $localize`Abandoned` },
		{ id: 'vaults', label: $localize`Vaults` },
		{ id: 'hostiles', label: $localize`:map tab, Xenon and Kha'ak:Hostiles` },
	];

	constructor() {
		effect(() => {
			const id = this.sector();
			untracked(() => (id ? this.store.focus(id) : this.store.selected.set(undefined)));
		});

		effect(() => {
			const from = this.from();
			const to = this.to();
			untracked(() => {
				if (from) {
					this.store.setRouteFrom(from);
				}
				if (to) {
					this.store.setRouteTo(to);
				}
				if (from || to) {
					this.store.tab.set('route');
				}
			});
		});

		effect(() => {
			if (this.layer() === 'vaults') {
				untracked(() => {
					this.vaults.layer.set({ show: true });
					this.store.tab.set('vaults');
				});
			}
		});

		effect(() => {
			const owner = this.owner();
			if (owner) {
				untracked(() => {
					this.stations.stationsModel.update((model) => ({ ...model, owner }));
					this.store.tab.set('stations');
				});
			}
		});

		effect(() => {
			const mode = this.mode();
			const faction = this.faction();
			const wrecks = SectorWrecks.GROUPS.find((x) => x === this.wrecks());
			if (mode === 'forces' || mode === 'wrecks' || faction || wrecks) {
				untracked(() =>
					this.store.settings.update((settings) => ({
						...settings,
						...(mode === 'forces' || mode === 'wrecks' ? { mode } : {}),
						...(faction ? { faction } : {}),
						...(wrecks ? { wrecks } : {}),
					}))
				);
			}
		});

		// picking a sector name in the search box selects it
		effect(() => {
			const sector = this.store.sectorByName(this.store.settings().search);
			if (sector && sector.id !== untracked(this.store.selected)) {
				untracked(() => this.router.navigate([], { queryParams: { sector: sector.id }, replaceUrl: true }));
			}
		});
	}

	protected selectTab(tab: PanelTab) {
		this.store.tab.set(tab);
		if (tab === 'mining') {
			this.store.settings.update((settings) => ({ ...settings, mode: 'resource' }));
		}
	}

	protected selectFaction(faction: string) {
		this.store.settings.update((settings) => ({ ...settings, faction }));
	}

	protected clearSelection() {
		this.store.settings.update((settings) => ({ ...settings, search: '' }));
		this.router.navigate([], { queryParams: {}, replaceUrl: true });
	}
}
