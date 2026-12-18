import { Component, computed, inject } from '@angular/core';
import { LocalStorage } from '../../core/services/local-storage';
import { MapStations } from '../map-stations';
import { FORCE_SIZE_CODES, FORCE_STRENGTH_WEIGHTS } from '../../savegame/forces/force-strength';
import { SectorWrecks } from '../../savegame/map/sector-wrecks';
import { MapStore } from '../map-store';
import { MapVaults } from '../map-vaults';
import { StationTypeBadgeComponent } from '../station-type-badge.component';
import { MapSaveLegend } from './map-save-legend';

/** Collapsible legend of the sector colors, connections and markers. */
@Component({
	selector: 'app-map-legend',
	imports: [StationTypeBadgeComponent, MapSaveLegend],
	templateUrl: './map-legend.component.html',
})
export class MapLegendComponent {
	protected readonly store = inject(MapStore);
	/** Remembered between visits; at first starts collapsed on narrow screens, where it would cover much of the map. */
	protected readonly open = LocalStorage.persistedSignal(
		'map-legend-open',
		!globalThis.matchMedia?.('(max-width: 639px)').matches,
		{
			parse: (value) => (typeof value === 'boolean' ? value : undefined),
		}
	);
	protected readonly hideLabel = $localize`Hide`;
	protected readonly legendLabel = $localize`Legend`;
	protected readonly stations = inject(MapStations);
	protected readonly vaults = inject(MapVaults);
	protected readonly gradients = {
		sunlight: 'linear-gradient(to right, hsl(230 85% 22%), hsl(140 85% 43%), hsl(50 85% 65%))',
		security: 'linear-gradient(to right, hsl(0 75% 45%), hsl(60 75% 45%), hsl(120 75% 45%))',
		resource: 'linear-gradient(to right, rgb(20 184 166 / 0.2), rgb(20 184 166 / 0.95))',
		forces: 'linear-gradient(to right, rgb(239 68 68 / 0.2), rgb(239 68 68 / 0.95))',
		wrecks: 'linear-gradient(to right, rgb(245 158 11 / 0.2), rgb(245 158 11 / 0.95))',
	};
	/** The group of wrecks wrecks mode counts, e.g. "Xenon wrecks". */
	protected readonly wrecksLabel = computed(() => SectorWrecks.label(this.store.settings().wrecks));
	/** "Weight: S 1 · M 3 · L 10 · XL 30". */
	protected readonly weightsLabel = $localize`Weight: ${FORCE_SIZE_CODES.map((code, i) => `${code} ${FORCE_STRENGTH_WEIGHTS[i]}`).join(' · ')}:weights:`;
	protected readonly forcesFactionName = computed(() => {
		const id = this.store.forcesFaction();
		return this.store.forceFactions().find((x) => x.id === id)?.name ?? id;
	});
}
