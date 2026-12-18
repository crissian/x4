import { Component, computed, inject, input } from '@angular/core';
import { SectorWrecks } from '../../savegame/map/sector-wrecks';
import { FactionService } from '../../shared/services/faction.service';
import { MapSaveLayer } from '../save/map-save-layer';
import { MapSaveSectors } from '../save/map-save-sectors';
import { MapSaveMarkers } from './map-save-markers';

/** The save facts of one sector in its tooltip: contested, undiscovered, what the player has there and the wrecks. */
@Component({
	selector: 'app-map-save-sector-info',
	templateUrl: './map-save-sector-info.html',
})
export class MapSaveSectorInfo {
	readonly sector = input.required<string>();

	private readonly sectors = inject(MapSaveSectors);
	private readonly save = inject(MapSaveLayer);
	private readonly factions = inject(FactionService);

	protected readonly contested = computed(() => this.sectors.contested().has(this.sector()));
	protected readonly unknown = computed(() => this.sectors.unknown().has(this.sector()));
	protected readonly presence = computed(() => this.sectors.presence().get(this.sector()));
	protected readonly wrecks = computed(() => {
		const summary = this.save.wrecks().get(this.sector());
		const name = (id: string) => this.factions.getEntity(id)?.name ?? id;
		return summary && { total: summary.total, split: SectorWrecks.split(summary, name) };
	});
	protected readonly any = computed(() => this.contested() || this.unknown() || !!this.presence() || !!this.wrecks());
	protected readonly sizeSplit = MapSaveMarkers.sizeSplit;
}
