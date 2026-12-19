import { Injectable, inject } from '@angular/core';
import { ModuleService } from '../../shared/services/module.service';
import { ShipService } from '../../shared/services/ship.service';
import { WareService } from '../../shared/services/ware.service';
import { WreckScrap } from './wreck-scrap';

/** The Raw Scrap estimate of the game data, worked out once. */
@Injectable({ providedIn: 'root' })
export class WreckScrapService {
	private readonly ships = inject(ShipService);
	private readonly wares = inject(WareService);
	private readonly modules = inject(ModuleService);
	private value?: WreckScrap;

	get scrap(): WreckScrap {
		this.value ??= new WreckScrap(
			this.ships.getEntities(),
			(id) => this.wares.getEntity(id)?.price.avg ?? 0,
			this.modules.getEntities()
		);
		return this.value;
	}
}
