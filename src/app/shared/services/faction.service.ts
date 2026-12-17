import { Injectable } from '@angular/core';
import { Factions } from './data/factions-data';
import { EntityStore } from './entity.service';
import { Faction, License } from './model/model';

/** A faction selling an item and the license it asks for. */
export interface LicenseRequirement {
	faction: Faction;
	license?: License;
}

@Injectable({ providedIn: 'root' })
export class FactionService extends EntityStore<Faction> {
	constructor() {
		super(Factions.all as Faction[]);
	}

	/** The name of a faction for lists and pickers: the game leaves `ownerless` nameless; an unknown id names itself. */
	nameOf(id: string): string {
		return this.getEntity(id)?.name || (id === 'ownerless' ? $localize`:faction:Ownerless` : id);
	}

	/** Factions selling the item and the license each one asks for. */
	sellers(owners: readonly Faction[] | undefined, license: string | undefined): LicenseRequirement[] {
		return (owners ?? [])
			.map((owner) => this.getEntity(owner.id) ?? owner)
			.map((faction) => ({
				faction,
				license: license ? faction.licenses?.find((x) => x.type === license) : undefined,
			}));
	}
}
