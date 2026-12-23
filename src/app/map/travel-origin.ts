import { computed, inject } from '@angular/core';
import { form } from '@angular/forms/signals';
import { LocalStorage } from '../core/services/local-storage';
import { ActiveSave } from '../savegame/active-save';
import type { Sector } from '../shared/services/model/model';
import { SectorService } from '../shared/services/universe.service';
import { RoutePlanner, TravelTimes } from './route-planner';

export interface TravelOriginModel {
	/** the from sector's name, as typed */
	from: string;
}

/**
 * The sector the player travels from, picked on the cards that sort stations by travel time and remembered for all
 * of them. Create it in an injection context.
 */
export class TravelOrigin {
	/** named after the ship page's card, which had it first */
	private static readonly KEY = 'ship-sellers-from';

	private readonly activeSave = inject(ActiveSave);
	private readonly sectorService = inject(SectorService);

	readonly model = LocalStorage.persistedSignal<TravelOriginModel>(
		TravelOrigin.KEY,
		{ from: '' },
		{ parse: (x) => (typeof (x as TravelOriginModel)?.from === 'string' ? (x as TravelOriginModel) : undefined) }
	);
	readonly form = form(this.model);

	/** The sectors to pick from and route through: the save's, else all, by name. */
	readonly sectors = computed<Sector[]>(() =>
		this.activeSave.map()
			? this.activeSave.sectors()
			: [...this.sectorService.getEntities()].sort((a, b) => a.name.localeCompare(b.name))
	);
	/** The picked from sector, when the text names one. */
	readonly from = computed(() => {
		const key = this.model().from.trim().toLowerCase();
		return key ? this.sectors().find((x) => x.name.toLowerCase() === key) : undefined;
	});
	/** The travel times from the picked sector; undefined without one. */
	readonly travel = computed<TravelTimes | undefined>(() => {
		const from = this.from();
		return from ? RoutePlanner.travelTimes(this.sectors(), from.id, RoutePlanner.DEFAULT_OPTIONS) : undefined;
	});

	/** The jumps and seconds to a sector; both undefined without a from sector or a route. */
	to(sector: string): { jumps?: number; time?: number } {
		const travel = this.travel();
		const time = travel?.time.get(sector);
		return { time, jumps: time != null ? travel!.route(sector)?.jumps : undefined };
	}
}
