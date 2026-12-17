import { Injectable, Signal, WritableSignal, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { ActivatedRoute } from '@angular/router';
import { LocalStorage } from '../core/services/local-storage';
import { SaveStationNames } from '../map/save/save-station-names';
import { ActiveSave, type ActiveSaveStatus } from '../savegame/active-save';
import { ForceStrength, type SectorStrength } from '../savegame/forces/force-strength';
import { FleetAssignments } from '../shared/services/data/fleet-assignments-data';
import { ShipOrders } from '../shared/services/data/ship-orders-data';
import { FactionService } from '../shared/services/faction.service';
import { ModuleService } from '../shared/services/module.service';
import { ShipListService } from '../shared/services/ship-list.service';
import { SectorService } from '../shared/services/universe.service';
import { WareService } from '../shared/services/ware.service';
import type {
	ForceDiscovery,
	ForceGroupBy,
	ForceJobRow,
	ForceLookups,
	ForceSelection,
	ForceShipGroup,
	ForceShipRow,
	ForceStationRow,
	ForceSummary as Summary,
} from './faction-forces-model';
import { ForceShips } from './force-ships';
import { ForceStations } from './force-stations';
import { ForceSummary } from './force-summary';

export type ForceTab = 'ships' | 'stations' | 'jobs';

const DEFAULT_FACTION = 'xenon';
const GROUPINGS: readonly ForceGroupBy[] = ['sector', 'order', 'fleet'];

/**
 * State of the Faction Forces page: the ships, stations and jobs of the factions in the active save, the chosen
 * faction and grouping (remembered), the Discovered only choice (shared with the map) and the summary. Provided by the page.
 */
@Injectable()
export class FactionForcesStore {
	private static readonly ORDERS = new Map(ShipOrders.all.map((x) => [x.id, x.name]));
	private static readonly ASSIGNMENTS = new Map(FleetAssignments.all.map((x) => [x.id, x.name]));

	private readonly activeSave = inject(ActiveSave);
	private readonly models = inject(ShipListService);
	private readonly sectorService = inject(SectorService);
	private readonly wares = inject(WareService);
	private readonly modules = inject(ModuleService);
	private readonly stationNames = inject(SaveStationNames);
	private readonly factionService = inject(FactionService);

	readonly save = this.activeSave.save;
	readonly gameTime = this.activeSave.gameTime;
	private readonly map = this.activeSave.map;
	private readonly forces = this.activeSave.forces;

	private readonly mapStatus = this.activeSave.statusOf(this.map);
	private readonly forcesStatus = this.activeSave.statusOf(this.forces);
	/** Ready once the save has both the map data (sectors, stations) and the forces data; reload or loading on either wins. */
	readonly status: Signal<ActiveSaveStatus> = computed(() => {
		const statuses = [this.mapStatus(), this.forcesStatus()];
		return (['none', 'reload-needed', 'loading'] as const).find((x) => statuses.includes(x)) ?? 'ready';
	});

	/** The factions present in the data (ships, stations or jobs), sorted by name. */
	readonly factions: Signal<{ id: string; name: string }[]> = computed(() => {
		const data = this.forces();
		const ids = new Set([
			...(data?.ships ?? []).map((x) => x.faction),
			...(data?.stations ?? []).map((x) => x.faction),
			...(data?.jobs ?? []).map((x) => x.faction),
		]);
		return [...ids]
			.map((id) => ({ id, name: this.factionService.getEntity(id)?.name ?? id }))
			.sort((a, b) => a.name.localeCompare(b.name));
	});
	/** The faction the choice last fell back to, which is not remembered over the user's choice. */
	private fallback: string | undefined;
	/**
	 * The chosen faction, remembered. One that the save does not have falls back to Xenon, else to the first
	 * faction present; while there is no data the choice is kept as it is.
	 */
	readonly faction: WritableSignal<string> = linkedSignal<{ id: string }[], string>({
		source: this.factions,
		computation: (present, previous) => {
			const wanted =
				previous?.value ??
				LocalStorage.read<string>('forces-faction', DEFAULT_FACTION, (x) =>
					typeof x === 'string' && x ? x : undefined
				);
			this.fallback = undefined;
			if (!present.length || present.some((x) => x.id === wanted)) {
				return wanted;
			}
			this.fallback = present.some((x) => x.id === DEFAULT_FACTION) ? DEFAULT_FACTION : present[0].id;
			return this.fallback;
		},
	});
	readonly groupBy: WritableSignal<ForceGroupBy> = LocalStorage.persistedSignal<ForceGroupBy>(
		'forces-group-by',
		'sector',
		{ parse: (value) => GROUPINGS.find((x) => x === value) }
	);
	/** The same choice as the map's, so the two pages agree. */
	readonly discoveredOnly: WritableSignal<boolean> = LocalStorage.persistedSignal('map-discovered-only', false, {
		parse: (value) => (typeof value === 'boolean' ? value : undefined),
	});
	/** Not discovered is the page's own choice: the map has no such filter. */
	private readonly undiscoveredOnly: WritableSignal<boolean> = LocalStorage.persistedSignal(
		'forces-undiscovered-only',
		false,
		{ parse: (value) => (typeof value === 'boolean' ? value : undefined) }
	);
	/** Read from the two choices above, and written back to them. */
	readonly discovery: WritableSignal<ForceDiscovery> = linkedSignal<ForceDiscovery>(() =>
		this.undiscoveredOnly() ? 'undiscovered' : this.discoveredOnly() ? 'discovered' : 'all'
	);
	readonly tab = signal<ForceTab>('ships');
	readonly factionForm = form(this.faction);
	readonly groupByForm = form(this.groupBy);
	readonly discoveryForm = form(this.discovery);

	/** The sector the page is narrowed to (`?sector=`, set by the page, not remembered). */
	readonly sector = signal<string | undefined>(undefined);
	readonly sectorName: Signal<string | undefined> = computed(() => {
		const id = this.sector();
		return id ? (this.sectorService.getEntity(id)?.name ?? id) : undefined;
	});

	/** The faction's forces everywhere, for the strength map. */
	private readonly galaxy = computed<ForceSelection>(() => this.select(undefined));
	/** The faction's forces in the sector, if there is one; jobs are never narrowed. */
	private readonly filtered = computed<ForceSelection>(() => {
		const sector = this.sector();
		return sector ? this.select(sector) : this.galaxy();
	});
	/** The strength of the faction in each sector, not narrowed by the sector. */
	readonly strength: Signal<Map<string, SectorStrength>> = computed(() =>
		ForceStrength.bySector(this.galaxy().forces.ships, this.galaxy().forces.stations)
	);

	readonly ships = computed<ForceShipRow[]>(() => ForceShips.rows(this.filtered().forces.ships, this.lookups()));
	readonly stations = computed<ForceStationRow[]>(() =>
		ForceStations.rows(this.filtered().forces.stations, this.map()?.stations ?? [], this.lookups())
	);
	readonly jobs = computed<ForceJobRow[]>(() => ForceStations.jobs(this.filtered().forces.jobs, this.lookups()));
	readonly groups = computed<ForceShipGroup[]>(() => ForceShips.group(this.ships(), this.groupBy(), this.stations()));
	/** The ships in group order, one list for the table. */
	readonly shipRows = computed<ForceShipRow[]>(() => ForceShips.flatten(this.groups(), this.groupBy()));
	readonly summary = computed<Summary>(() => ForceSummary.build(this.filtered(), this.ships(), this.stations()));
	/** The save has no ships, stations or jobs of any faction. */
	readonly empty = computed(() => {
		const data = this.forces();
		return !data || (!data.ships.length && !data.stations.length && !data.jobs.length);
	});

	private readonly lookups = computed<ForceLookups>(() => {
		const namer = this.stationNames.namer();
		return {
			shipName: (macro) => this.models.getEntity(macro)?.name ?? macro,
			sectorName: (id) => this.sectorService.getEntity(id)?.name ?? id,
			orderName: (id) => FactionForcesStore.ORDERS.get(id) ?? id,
			assignmentName: (id) => FactionForcesStore.ASSIGNMENTS.get(id) ?? id,
			stationName: (station) => namer?.name(station) ?? station.name ?? station.code,
			stationType: (station) => namer?.type(station) ?? 'other',
			wareName: (id) => this.wares.getEntity(id)?.name ?? id,
			jobName: (id) => FactionForcesStore.jobName(id),
			habitatCapacity: (id) => this.modules.getByMacroId(id)?.workForce?.capacity ?? 0,
		};
	});

	constructor() {
		effect(() => {
			const discovery = this.discovery();
			this.undiscoveredOnly.set(discovery === 'undiscovered');
			this.discoveredOnly.set(discovery === 'discovered');
		});
		// remember only a choice of a faction this save has, not a fallback
		effect(() => {
			const faction = this.faction();
			if (faction === this.fallback) {
				return;
			}
			this.fallback = undefined;
			if (this.factions().some((x) => x.id === faction)) {
				LocalStorage.write('forces-faction', faction);
			}
		});
		const requested = inject(ActivatedRoute).snapshot.queryParamMap.get('faction');
		const present = this.factions();
		if (requested && (!present.length || present.some((x) => x.id === requested))) {
			this.faction.set(requested);
		}
	}

	private select(sector: string | undefined): ForceSelection {
		return ForceSummary.filter(
			this.forces() ?? { ships: [], stations: [], jobs: [] },
			this.faction(),
			this.map()?.sectors ?? [],
			this.discovery(),
			sector
		);
	}

	/** A readable name of a job from its id: "xenon_fighter_escort_s_patrol" gives "Xenon fighter escort s patrol". */
	private static jobName(id: string): string {
		const words = id.replaceAll('_', ' ').trim();
		return words.charAt(0).toUpperCase() + words.slice(1);
	}
}
