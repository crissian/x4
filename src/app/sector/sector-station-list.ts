import { computed, inject } from '@angular/core';
import { SaveStationNames } from '../map/save/save-station-names';
import { ActiveSave } from '../savegame/active-save';
import type { SaveStation } from '../savegame/map/save-map-model';
import type { StationTypeInfo } from '../shared/services/constants';
import { FactionService } from '../shared/services/faction.service';
import { StationTypes } from '../shared/services/station-types';
import { WareService } from '../shared/services/ware.service';
import type { Faction } from '../shared/services/model/model';

export interface SectorStationRow {
	id: string;
	owner: string;
	name: string;
	type: StationTypeInfo;
	player: boolean;
	wreck: boolean;
	known: boolean;
	/** name of the ware a save factory produces */
	product?: string;
	/** ware id of `product` when the site data has the ware */
	productLink?: string;
	/** the save station, whose offers and modules the panel shows */
	save?: SaveStation;
}

export interface SectorStationGroup {
	owner: string;
	faction: Faction | undefined;
	stations: SectorStationRow[];
}

/**
 * The stations of a sector grouped by owner: those of the active save when it has map data, else the stations the
 * game creates at the start. The naming tables and game start stations load lazily. The sector page builds it, so
 * the Stations tab can show the count while the list shows the rows. Create it in an injection context.
 */
export class SectorStationList {
	private readonly factions = inject(FactionService);
	private readonly stationNames = inject(SaveStationNames);
	private readonly wares = inject(WareService);

	private readonly saveMap = inject(ActiveSave).map;
	private readonly godStations = this.stationNames.godStations(() => !this.saveMap());

	/** The list comes from the active save. */
	readonly fromSave = computed(() => !!this.saveMap());
	/** Owner groups (by faction name, the player first), or null while loading. */
	readonly groups = computed<SectorStationGroup[] | null>(() => {
		const rows = this.fromSave() ? this.saveRows() : this.gameStartRows();
		return rows && this.group(rows);
	});
	/** The number of stations, or null while loading. */
	readonly count = computed(() => this.groups()?.reduce((sum, x) => sum + x.stations.length, 0) ?? null);

	/** @param sector the sector's id */
	constructor(readonly sector: () => string) {}

	private saveRows(): SectorStationRow[] | null {
		const namer = this.stationNames.namer();
		if (!namer) {
			return null;
		}
		const sector = this.sector();
		return (this.saveMap()?.stations ?? [])
			.filter((x) => x.sector === sector)
			.map((x: SaveStation) => ({
				id: x.code,
				owner: x.owner,
				...this.product(x),
				name: namer.name(x),
				type: StationTypes.info(namer.type(x)),
				player: x.owner === 'player',
				wreck: x.state === 'wreck',
				known: x.known,
				save: x,
			}));
	}

	private product(x: SaveStation): Pick<SectorStationRow, 'product' | 'productLink'> {
		const ware = x.product ? this.wares.getEntity(x.product) : undefined;
		return x.product ? { product: ware?.name ?? x.product, productLink: ware?.id } : {};
	}

	private gameStartRows(): SectorStationRow[] | null {
		const stations = this.godStations();
		if (!stations) {
			return null;
		}
		const sector = this.sector();
		return stations
			.filter((x) => x.sector === sector)
			.map((x) => ({
				id: x.id,
				owner: x.owner ?? '',
				name: this.stationNames.gameStart(x.owner, x.type),
				type: StationTypes.info(x.type),
				player: false,
				wreck: false,
				known: true,
			}));
	}

	private group(rows: SectorStationRow[]): SectorStationGroup[] {
		const groups = new Map<string, SectorStationGroup>();
		for (const row of rows) {
			const group = groups.get(row.owner) ?? {
				owner: row.owner,
				// The game data has a "player" faction; the player's group gets its own heading instead.
				faction: row.owner === 'player' ? undefined : this.factions.getEntity(row.owner),
				stations: [],
			};
			group.stations.push(row);
			groups.set(row.owner, group);
		}
		const result = [...groups.values()];
		for (const group of result) {
			group.stations.sort((a, b) => a.type.label.localeCompare(b.type.label) || a.name.localeCompare(b.name));
		}
		const rank = (x: SectorStationGroup) => (x.owner === 'player' ? 0 : 1);
		return result.sort(
			(a, b) => rank(a) - rank(b) || (a.faction?.name ?? a.owner).localeCompare(b.faction?.name ?? b.owner)
		);
	}
}
