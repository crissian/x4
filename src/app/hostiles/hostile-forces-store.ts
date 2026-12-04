import { Injectable, Signal, WritableSignal, computed, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { ActivatedRoute } from '@angular/router';
import { LocalStorage } from '../core/services/local-storage';
import { SaveStationNames } from '../map/save/save-station-names';
import { ActiveSave, type ActiveSaveStatus } from '../savegame/active-save';
import type { SaveHostiles } from '../savegame/hostiles/save-hostiles-model';
import { FleetAssignments } from '../shared/services/data/fleet-assignments-data';
import { ShipOrders } from '../shared/services/data/ship-orders-data';
import { ShipListService } from '../shared/services/ship-list.service';
import { SectorService } from '../shared/services/universe.service';
import { WareService } from '../shared/services/ware.service';
import type {
	HostileFaction,
	HostileGroupBy,
	HostileJobRow,
	HostileLookups,
	HostileShipGroup,
	HostileShipRow,
	HostileStationRow,
	HostileSummary as Summary,
} from './hostile-forces-model';
import { HostileShips } from './hostile-ships';
import { HostileStations } from './hostile-stations';
import { HostileSummary } from './hostile-summary';

export type HostileTab = 'ships' | 'stations' | 'jobs';

const FACTIONS: readonly HostileFaction[] = ['xenon', 'khaak'];
const GROUPINGS: readonly HostileGroupBy[] = ['sector', 'order', 'fleet'];

/**
 * State of the Hostile Forces page: the Xenon or Kha'ak ships, stations and jobs of the active save, the chosen
 * faction and grouping (remembered), the Discovered only choice (shared with the map) and the summary. Provided by the page.
 */
@Injectable()
export class HostileForcesStore {
	private static readonly ORDERS = new Map(ShipOrders.all.map((x) => [x.id, x.name]));
	private static readonly ASSIGNMENTS = new Map(FleetAssignments.all.map((x) => [x.id, x.name]));

	private readonly activeSave = inject(ActiveSave);
	private readonly models = inject(ShipListService);
	private readonly sectorService = inject(SectorService);
	private readonly wares = inject(WareService);
	private readonly stationNames = inject(SaveStationNames);

	readonly save = this.activeSave.save;
	readonly gameTime = this.activeSave.gameTime;
	private readonly map = this.activeSave.map;
	private readonly hostiles = this.activeSave.hostiles;

	private readonly mapStatus = this.activeSave.statusOf(this.map);
	private readonly hostilesStatus = this.activeSave.statusOf(this.hostiles);
	/** Ready once the save has both the map data (sectors, stations) and the hostiles data; reload or loading on either wins. */
	readonly status: Signal<ActiveSaveStatus> = computed(() => {
		const statuses = [this.mapStatus(), this.hostilesStatus()];
		return (['none', 'reload-needed', 'loading'] as const).find((x) => statuses.includes(x)) ?? 'ready';
	});

	readonly faction: WritableSignal<HostileFaction> = LocalStorage.persistedSignal<HostileFaction>(
		'hostiles-faction',
		'xenon',
		{ parse: (value) => FACTIONS.find((x) => x === value) }
	);
	readonly groupBy: WritableSignal<HostileGroupBy> = LocalStorage.persistedSignal<HostileGroupBy>(
		'hostiles-group-by',
		'sector',
		{ parse: (value) => GROUPINGS.find((x) => x === value) }
	);
	/** The same choice as the map's, so the two pages agree. */
	readonly discoveredOnly: WritableSignal<boolean> = LocalStorage.persistedSignal('map-discovered-only', false, {
		parse: (value) => (typeof value === 'boolean' ? value : undefined),
	});
	readonly tab = signal<HostileTab>('ships');
	readonly factionForm = form(this.faction);
	readonly groupByForm = form(this.groupBy);
	readonly discoveredOnlyForm = form(this.discoveredOnly);

	private readonly filtered = computed<{ hostiles: SaveHostiles; hidden: number }>(() =>
		HostileSummary.filter(
			this.hostiles() ?? { ships: [], stations: [], jobs: [] },
			this.faction(),
			this.map()?.sectors ?? [],
			this.discoveredOnly()
		)
	);

	readonly ships = computed<HostileShipRow[]>(() =>
		HostileShips.rows(this.filtered().hostiles.ships, this.lookups())
	);
	readonly stations = computed<HostileStationRow[]>(() =>
		HostileStations.rows(this.filtered().hostiles.stations, this.map()?.stations ?? [], this.lookups())
	);
	readonly jobs = computed<HostileJobRow[]>(() =>
		HostileStations.jobs(this.filtered().hostiles.jobs, this.lookups())
	);
	readonly groups = computed<HostileShipGroup[]>(() =>
		HostileShips.group(this.ships(), this.groupBy(), this.stations())
	);
	readonly summary = computed<Summary>(() =>
		HostileSummary.build(
			this.filtered().hostiles,
			this.ships(),
			this.stations(),
			this.filtered().hidden,
			this.lookups()
		)
	);
	/** The save has no ships, stations or jobs of either faction. */
	readonly empty = computed(() => {
		const data = this.hostiles();
		return !data || (!data.ships.length && !data.stations.length && !data.jobs.length);
	});

	private readonly lookups = computed<HostileLookups>(() => {
		const namer = this.stationNames.namer();
		return {
			shipName: (macro) => this.models.getEntity(macro)?.name ?? macro,
			sectorName: (id) => this.sectorService.getEntity(id)?.name ?? id,
			orderName: (id) => HostileForcesStore.ORDERS.get(id) ?? id,
			assignmentName: (id) => HostileForcesStore.ASSIGNMENTS.get(id) ?? id,
			stationName: (station) => namer?.name(station) ?? station.name ?? station.code,
			stationType: (station) => namer?.type(station) ?? 'other',
			wareName: (id) => this.wares.getEntity(id)?.name ?? id,
			jobName: (id) => HostileForcesStore.jobName(id),
		};
	});

	constructor() {
		const requested = inject(ActivatedRoute).snapshot.queryParamMap.get('faction');
		const faction = FACTIONS.find((x) => x === requested);
		if (faction) {
			this.faction.set(faction);
		}
	}

	/** A readable name of a job from its id: "xenon_fighter_escort_s_patrol" gives "Xenon fighter escort s patrol". */
	private static jobName(id: string): string {
		const words = id.replaceAll('_', ' ').trim();
		return words.charAt(0).toUpperCase() + words.slice(1);
	}
}
