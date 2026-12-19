import { Component, computed, inject, type WritableSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { LucideMap } from '@lucide/angular';
import { LocalStorage } from '../../core/services/local-storage';
import { MapSaveMarkers } from '../../map/canvas/map-save-markers';
import { ActiveSave } from '../../savegame/active-save';
import { SectorWrecks } from '../../savegame/map/sector-wrecks';
import { WreckScrapService } from '../../savegame/map/wreck-scrap.service';
import { DataGridComponent } from '../../shared/components/data-grid/data-grid.component';
import type { GridColumn, GridGroup, SortState } from '../../shared/components/data-grid/grid-column';
import { GridLookups } from '../../shared/components/data-grid/grid-lookups';
import { SavePageComponent } from '../../shared/components/save-page/save-page.component';
import { SectorMapLinkComponent } from '../../shared/components/sector-map-link.component';
import { StatTileComponent } from '../../shared/components/stat-tile.component';
import { NumberFormats } from '../../core/format/number-formats';
import { SectorService } from '../../shared/services/universe.service';
import { ModuleService } from '../../shared/services/module.service';
import { WareService } from '../../shared/services/ware.service';
import { WreckRow, WreckRows } from '../wreck-rows';

/** The sectors of the active save with ship wrecks, to pick where to salvage: by size, by owner and on the map. */
@Component({
	imports: [
		DataGridComponent,
		FormField,
		LucideMap,
		RouterLink,
		SavePageComponent,
		SectorMapLinkComponent,
		StatTileComponent,
	],
	templateUrl: './wrecks-page.component.html',
})
export default class WrecksPageComponent {
	private readonly activeSave = inject(ActiveSave);
	private readonly sectors = inject(SectorService);
	private readonly wares = inject(WareService);
	private readonly scrap = inject(WreckScrapService);
	private readonly modules = inject(ModuleService);

	protected readonly status = this.activeSave.status;
	protected readonly save = this.activeSave.save;
	protected readonly gameTime = this.activeSave.gameTime;

	/** The same choice as the map's, so the two pages agree. */
	protected readonly discoveredOnly: WritableSignal<boolean> = LocalStorage.persistedSignal(
		'map-discovered-only',
		false,
		{ parse: (value) => (typeof value === 'boolean' ? value : undefined) }
	);
	protected readonly discoveredOnlyForm = form(this.discoveredOnly);

	private readonly allRows = computed(() => {
		const map = this.activeSave.map();
		return map
			? WreckRows.of(
					map,
					(id) => this.sectors.getEntity(id)?.name ?? id,
					(id) => this.wareName(id),
					this.scrap.scrap
				)
			: [];
	});
	protected readonly rows = computed(() =>
		this.discoveredOnly() ? this.allRows().filter((x) => x.known) : this.allRows()
	);
	protected readonly totals = computed(() => WreckRows.total(this.rows()));
	protected readonly sizeSplit = computed(() =>
		MapSaveMarkers.sizeSplit([
			0,
			...(['s', 'm', 'l', 'xl'] as const).map((size) => this.rows().reduce((sum, x) => sum + x[size], 0)),
		])
	);

	protected readonly rawScrapName = this.wareName(SectorWrecks.RAW_SCRAP);
	private readonly processorName =
		this.modules.getEntity(this.scrap.scrap.processor ?? '')?.name ?? $localize`Scrap Processor`;
	/** How the Raw Scrap is estimated. */
	private readonly rawScrapHint = $localize`A wreck gives ${this.rawScrapName}:rawScrap: worth what its ship took to build: the average of the ships of its size. Kha'ak wrecks are left out, their scrap is not known.`;
	/** "About 12 h of one Scrap Processor" under the Raw Scrap tile. */
	protected readonly processorHours = computed(() => {
		const hours = NumberFormats.format(this.totals().hours, { maximumFractionDigits: 1 });
		return $localize`about ${hours}:hours: h of one ${this.processorName}:processor:`;
	});
	protected readonly whole = NumberFormats.whole;

	private wareName(id: string): string {
		return this.wares.getEntity(id)?.name ?? id;
	}

	/** The pin opens the map colored by the wrecks. */
	protected readonly mapParams = { mode: 'wrecks' };
	protected readonly sort: SortState = { key: 'total', direction: -1 };
	protected readonly trackBy = (row: WreckRow) => row.id;
	protected readonly groups: GridGroup[] = [
		{ key: 'size', label: $localize`:wrecks by ship size:By size` },
		{
			key: 'salvage',
			label: $localize`:what salvaging the wrecks gives:Salvage, about`,
			hint: this.rawScrapHint,
		},
		{
			key: 'owner',
			label: $localize`:wrecks by the owner of the ship:By owner`,
			hint: $localize`Kha'ak wrecks give ${this.wareName(SectorWrecks.RAW_KHAAK_SCRAP)}:khaakScrap:, all others ${this.wareName(SectorWrecks.RAW_SCRAP)}:rawScrap:.`,
		},
	];
	private readonly factionLookup = GridLookups.factions();
	/** The owners of the rows, once the save is read: a direct load builds the page before its data is there. Sectors
	 * nobody owns read "None", as on the sector page. */
	private readonly ownerLookup = computed(() => {
		const owners = new Set(this.allRows().map((x) => x.owner));
		return this.factionLookup
			.filter((x) => owners.has(String(x.value)))
			.map((x) => (x.value === 'ownerless' ? { ...x, label: $localize`None` } : x));
	});
	protected readonly columns = computed<GridColumn<WreckRow>[]>(() => [
		{ key: 'name', caption: $localize`Sector`, hideable: false },
		{
			key: 'owner',
			caption: $localize`Owner`,
			lookup: this.ownerLookup(),
		},
		{ key: 'total', caption: $localize`:number of wrecks:Wrecks`, type: 'number' },
		{ key: 's', caption: 'S', type: 'number', group: 'size' },
		{ key: 'm', caption: 'M', type: 'number', group: 'size' },
		{ key: 'l', caption: 'L', type: 'number', group: 'size' },
		{ key: 'xl', caption: 'XL', type: 'number', group: 'size' },
		{ key: 'xenon', caption: $localize`:wrecks of Xenon ships:Xenon`, type: 'number', group: 'owner' },
		{ key: 'khaak', caption: $localize`:wrecks of Kha'ak ships:Kha'ak`, type: 'number', group: 'owner' },
		{ key: 'other', caption: $localize`:wrecks of all other ships:Other`, type: 'number', group: 'owner' },
		{ key: 'scrap', caption: $localize`:the scrap salvaging gives:Scrap` },
		{
			key: 'rawScrap',
			caption: this.rawScrapName,
			type: 'number',
			group: 'salvage',
			title: () => this.rawScrapHint,
		},
		{
			key: 'hours',
			caption: $localize`:hours of one scrap processor module:Processor h`,
			type: 'number',
			format: { maximumFractionDigits: 1 },
			group: 'salvage',
			title: () =>
				$localize`Hours the ${this.rawScrapName}:rawScrap: keeps one ${this.processorName}:processor: busy`,
		},
	]);
}
