import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { MacroId } from '../../core/macro-id';
import { LocalStorage } from '../../core/services/local-storage';
import { SaveStationNames } from '../../map/save/save-station-names';
import { TravelOrigin } from '../../map/travel-origin';
import { ActiveSave } from '../../savegame/active-save';
import type { SaveStation } from '../../savegame/map/save-map-model';
import { StationTrade } from '../../savegame/map/station-trade';
import type { StationTypeInfo } from '../../shared/services/constants';
import { FactionService } from '../../shared/services/faction.service';
import type { Faction, Sector, StationModule } from '../../shared/services/model/model';
import { StationTypes } from '../../shared/services/station-types';
import { SectorService } from '../../shared/services/universe.service';

/** A table row: a station holding the module. */
export interface ModuleStationRow {
	/** station code */
	id: string;
	name: string;
	type: StationTypeInfo;
	owner: string;
	faction?: Faction;
	sectorId: string;
	sector?: Sector;
	known: boolean;
	/** how many of the module the station has */
	count: number;
	/** set when a from sector is picked and the station's sector can be reached */
	jumps?: number;
	/** seconds */
	time?: number;
}

export interface ModuleStationsModel {
	/** also list the stations the player has not discovered */
	undiscovered: boolean;
}

/**
 * The stations of the active save holding a module, nearest first from a sector the player picks. The player's own
 * stations, wrecks and construction sites are left out. Provided by the card.
 */
@Injectable()
export class ModuleStationFinder {
	private readonly activeSave = inject(ActiveSave);
	private readonly stationNames = inject(SaveStationNames);
	private readonly factions = inject(FactionService);
	private readonly sectorService = inject(SectorService);

	private readonly source = signal<Signal<StationModule | undefined>>(signal(undefined));
	readonly origin = new TravelOrigin();
	readonly status = this.activeSave.status;

	readonly model = LocalStorage.persistedSignal<ModuleStationsModel>(
		'module-stations',
		{ undiscovered: false },
		{
			parse: (x) =>
				typeof (x as ModuleStationsModel)?.undiscovered === 'boolean' ? (x as ModuleStationsModel) : undefined,
		}
	);
	readonly form = form(this.model);

	private readonly stations = computed<{ station: SaveStation; count: number }[]>(() => {
		const module = this.source()();
		if (!module) {
			return [];
		}
		const macro = MacroId.of(module.macro);
		return (this.activeSave.map()?.stations ?? [])
			.filter((x) => !x.state && x.owner !== 'player')
			.map((station) => ({
				station,
				count: StationTrade.modules(station)
					.filter((x) => x.id.toLowerCase() === macro)
					.reduce((sum, x) => sum + x.count, 0),
			}))
			.filter((x) => x.count > 0);
	});
	/** How many of the stations the player has not discovered. */
	readonly undiscovered = computed(() => this.stations().filter((x) => !x.station.known).length);

	/** The rows, nearest first (or by owner and sector without a from sector); null while loading. */
	readonly rows = computed<ModuleStationRow[] | null>(() => {
		const namer = this.stationNames.namer();
		if (!namer) {
			return null;
		}
		const all = this.model().undiscovered;
		return this.stations()
			.filter((x) => all || x.station.known)
			.map(({ station, count }) => ({
				id: station.code,
				name: namer.name(station),
				type: StationTypes.info(namer.type(station)),
				owner: station.owner,
				faction: this.factions.getEntity(station.owner),
				sectorId: station.sector,
				sector: this.sectorService.getEntity(station.sector),
				known: station.known,
				count,
				...this.origin.to(station.sector),
			}))
			.sort(this.origin.from() ? ModuleStationFinder.byTime : ModuleStationFinder.byPlace);
	});

	/** Lists the stations holding the given module (the card's input). */
	connect(module: Signal<StationModule | undefined>): void {
		this.source.set(module);
	}

	/** Reachable first, by time, then by name. */
	private static byTime(a: ModuleStationRow, b: ModuleStationRow): number {
		return (a.time ?? Infinity) - (b.time ?? Infinity) || a.name.localeCompare(b.name);
	}

	private static byPlace(a: ModuleStationRow, b: ModuleStationRow): number {
		return (
			(a.faction?.name ?? a.owner).localeCompare(b.faction?.name ?? b.owner) ||
			(a.sector?.name ?? a.sectorId).localeCompare(b.sector?.name ?? b.sectorId) ||
			a.name.localeCompare(b.name)
		);
	}
}
