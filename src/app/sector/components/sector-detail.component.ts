import { Descriptions } from '../../shared/services/descriptions';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { EntityDetailPage } from '../../shared/components/entity-detail-page';
import { DetailComponent, DetailPageComponent } from '../../shared/components/detail-page.component';
import { Router, RouterLink } from '@angular/router';
import { LucideCircleDot, LucideChevronsRight, LucideRoute } from '@lucide/angular';
import { DataGridComponent, GridColumn } from '../../shared/components/data-grid/data-grid.component';
import { TabItem, TabsComponent } from '../../shared/components/tabs/tabs.component';
import { FactionService } from '../../shared/services/faction.service';
import { Planet, Sector, SectorResource } from '../../shared/services/model/model';
import { GAME_VERSIONS } from '../../shared/services/constants';
import { ClusterService, SectorService } from '../../shared/services/universe.service';
import { ModuleService } from '../../shared/services/module.service';
import { WareService } from '../../shared/services/ware.service';
import { PlanetPopulation } from '../planet-population';
import { SectorMapComponent } from './sector-map.component';
import { SectorStationList } from '../sector-station-list';
import { SectorStationsComponent } from './sector-stations.component';
import { FactionLabelComponent } from '../../shared/components/faction-label.component';
import { SectorVaultsComponent } from '../../vaults/sector-vaults.component';
import { ShowOnMapLinkComponent } from '../../shared/components/show-on-map-link.component';
import { TerraformingBodies } from '../../terraforming/terraforming-bodies';
import { ActiveSave } from '../../savegame/active-save';
import { SectorWrecks } from '../../savegame/map/sector-wrecks';
import { WreckScrapService } from '../../savegame/map/wreck-scrap.service';
import { MapSaveMarkers } from '../../map/canvas/map-save-markers';

/** `terraformable`: the game's scripts set the planet or moon up for terraforming */
type PlanetRow = Planet & { moon?: boolean; terraformable?: boolean };
export type SectorTab = 'stations' | 'connections' | 'resources' | 'system';

@Component({
	imports: [
		DetailPageComponent,
		FactionLabelComponent,
		DetailComponent,
		RouterLink,
		DataGridComponent,
		DecimalPipe,
		PercentPipe,
		ShowOnMapLinkComponent,
		LucideCircleDot,
		LucideChevronsRight,
		LucideRoute,
		SectorMapComponent,
		SectorStationsComponent,
		TabsComponent,
		SectorVaultsComponent,
	],
	templateUrl: './sector-detail.component.html',
})
export class SectorDetailComponent extends EntityDetailPage<Sector> {
	protected readonly service = inject(SectorService);
	protected readonly description = Descriptions.of('sectors', this.id);
	private readonly clusters = inject(ClusterService);
	private readonly factions = inject(FactionService);
	private readonly wares = inject(WareService);
	private readonly router = inject(Router);

	/** The `tab` query parameter: the selected tab, kept in the URL so links can open it. */
	readonly tab = input<string>();
	/** The `station` query parameter: the code of the selected station. */
	readonly station = input<string>();

	/** Stations in the sector, from the active save or the game start data: the list and the tab's count. */
	protected readonly stations = new SectorStationList(this.id);

	protected readonly tabs = computed(() => {
		const tabs: TabItem<SectorTab>[] = [
			{ id: 'stations', label: $localize`Stations`, count: this.stations.count() ?? undefined },
			{ id: 'connections', label: $localize`Connections` },
			{ id: 'resources', label: $localize`Resources` },
		];
		return this.cluster() ? [...tabs, { id: 'system' as const, label: $localize`System` }] : tabs;
	});
	protected readonly activeTab = computed(() =>
		SectorDetailComponent.pickTab(
			this.tab(),
			this.tabs().map((x) => x.id),
			this.stations.count()
		)
	);

	/**
	 * The tab to show: the one in the URL when the page has it, else Stations when the sector has stations (or
	 * while they load), else Connections.
	 */
	static pickTab(requested: string | undefined, available: readonly SectorTab[], stations: number | null): SectorTab {
		const found = available.find((x) => x === requested);
		if (found) {
			return found;
		}
		return stations === 0 ? 'connections' : 'stations';
	}

	/** Keeps the selected tab or station in the URL, so the page can be shared as it is. */
	protected query(params: { tab?: SectorTab; station?: string }) {
		void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
	}

	protected readonly versions = GAME_VERSIONS;
	protected readonly jumpGate = $localize`jump gate`;
	protected readonly accelerator = $localize`accelerator`;
	protected readonly trackRow = (row: unknown) => row;

	protected readonly cluster = computed(() => this.clusters.getEntity(this.entity()?.cluster ?? ''));
	/** The system's description, unless it is the sector's. */
	protected readonly clusterDescription = Descriptions.of('clusters', () => this.cluster()?.id);
	protected readonly owner = computed(() => this.factions.getEntity(this.entity()?.owner ?? ''));

	protected readonly gates = computed(() =>
		(this.entity()?.gates ?? []).flatMap((x) => {
			const sector = this.service.getEntity(x.sector);
			return sector ? [{ type: x.type, sector }] : [];
		})
	);
	protected readonly highways = computed(() =>
		(this.entity()?.highways ?? []).flatMap((x) => this.service.getEntity(x) ?? [])
	);
	protected readonly neighbours = computed(() =>
		(this.cluster()?.sectors ?? []).filter((x) => x !== this.id()).flatMap((x) => this.service.getEntity(x) ?? [])
	);

	/** Planets followed by their moons. */
	protected readonly planets = computed(() => {
		const cluster = this.cluster()?.id ?? '';
		const bodies = this.terraformingBodies();
		const result: PlanetRow[] = [];
		(this.cluster()?.planets ?? []).forEach((planet, index) => {
			result.push({ ...planet, terraformable: bodies?.has(cluster, index) });
			result.push(
				...(planet.moons ?? []).map((x, moon) => ({
					...x,
					moon: true,
					terraformable: bodies?.has(cluster, index, moon),
				}))
			);
		});
		return result;
	});
	private readonly terraformingBodies = signal<TerraformingBodies | undefined>(undefined);

	/** Total amount the sector holds per ware. */
	protected readonly totals = computed(() => {
		const totals = new Map<string, number>();
		for (const r of this.entity()?.resources ?? []) {
			totals.set(r.ware, (totals.get(r.ware) ?? 0) + r.count * r.yieldAmount);
		}
		return [...totals].map(([id, amount]) => ({ id, ware: this.wares.getEntity(id), amount }));
	});

	private readonly saveMap = inject(ActiveSave).map;
	private readonly scrap = inject(WreckScrapService);
	private readonly modules = inject(ModuleService);
	/**
	 * The ship wrecks of the active save in the sector, with the raw scrap wares salvaging them gives and about how
	 * much Raw Scrap that is (Kha'ak wrecks left out), with the hours it keeps one Scrap Processor module busy.
	 */
	protected readonly wrecks = computed(() => {
		const byOwner = this.saveMap()?.wrecks[this.id()];
		const summary = SectorWrecks.summary(byOwner);
		if (!summary) {
			return undefined;
		}
		const name = (id: string) => this.factions.getEntity(id)?.name ?? id;
		const wares = new Set(Object.keys(byOwner ?? {}).map((x) => SectorWrecks.scrapWare(x)));
		const scrap = [SectorWrecks.RAW_SCRAP, SectorWrecks.RAW_KHAAK_SCRAP].filter((x) => wares.has(x));
		const rawScrap = this.scrap.scrap.units(byOwner);
		return {
			total: summary.total,
			sizes: MapSaveMarkers.sizeSplit(summary.bySize),
			split: SectorWrecks.split(summary, name),
			scrap: scrap.map((id) => ({ id, name: this.wares.getEntity(id)?.name ?? id })),
			rawScrap,
			rawScrapName: this.wares.getEntity(SectorWrecks.RAW_SCRAP)?.name ?? SectorWrecks.RAW_SCRAP,
			hours: this.scrap.scrap.hours(rawScrap),
			processor: this.modules.getEntity(this.scrap.scrap.processor ?? '')?.name ?? '',
		};
	});

	protected readonly resourceColumns: GridColumn<SectorResource>[] = [
		{ key: 'ware', caption: $localize`Ware`, value: (x) => this.wares.getEntity(x.ware)?.name ?? x.ware },
		{ key: 'count', caption: $localize`Areas`, type: 'number' },
		{ key: 'size', caption: $localize`Size` },
		{ key: 'radius', caption: $localize`Radius (km)`, type: 'number', value: (x) => x.radius / 1000 },
		{ key: 'yield', caption: $localize`Yield` },
		{ key: 'yieldAmount', caption: $localize`Amount per area`, type: 'number' },
		{ key: 'speed', caption: $localize`Gather speed` },
		{ key: 'respawnDelay', caption: $localize`Respawn (min)`, type: 'number' },
	];

	private readonly allPlanetColumns: GridColumn<PlanetRow>[] = [
		{ key: 'name', caption: $localize`Name`, display: (x) => (x.moon ? '↳ ' : '') + (x.name ?? '-') },
		{ key: 'class', caption: $localize`Class` },
		{ key: 'geology', caption: $localize`Geology` },
		{ key: 'atmosphere', caption: $localize`Atmosphere` },
		{
			key: 'population',
			caption: $localize`Population`,
			display: (x) => PlanetPopulation.label(x),
		},
		{ key: 'settlements', caption: $localize`Settlements` },
		{
			key: 'terraforming',
			caption: $localize`Terraforming`,
			value: (x) => (x.terraformable ? $localize`Terraformable` : ''),
			link: (x) => (x.terraformable ? ['/terraforming'] : undefined),
			queryParams: () => ({ planet: this.cluster()?.id }),
		},
	];

	/** The columns, the terraforming one only when a planet or moon of the system can be terraformed. */
	protected readonly planetColumns = computed(() =>
		this.planets().some((x) => x.terraformable)
			? this.allPlanetColumns
			: this.allPlanetColumns.filter((x) => x.key !== 'terraforming')
	);

	constructor() {
		super();
		TerraformingBodies.load().then((x) => this.terraformingBodies.set(x));
	}
}
