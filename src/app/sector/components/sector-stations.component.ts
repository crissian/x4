import { Component, ElementRef, computed, input, model, viewChild, viewChildren } from '@angular/core';
import { StationTypeBadgeComponent } from '../../map/station-type-badge.component';
import { ShowOnMapLinkComponent } from '../../shared/components/show-on-map-link.component';
import { SectorStationList } from '../sector-station-list';
import { SectorStationDetailsComponent } from './sector-station-details.component';
import { FactionLabelComponent } from '../../shared/components/faction-label.component';

/** The stations of a sector grouped by owner, as a list with a panel for the selected station. */
@Component({
	selector: 'app-sector-stations',
	imports: [FactionLabelComponent, SectorStationDetailsComponent, ShowOnMapLinkComponent, StationTypeBadgeComponent],
	templateUrl: './sector-stations.component.html',
	styleUrl: './sector-stations.component.css',
})
export class SectorStationsComponent {
	/** The sector's stations, which the page builds so its Stations tab can show their count. */
	readonly stations = input.required<SectorStationList>();
	/** Code (or game start id) of the selected station; the first station when unset or unknown. */
	readonly selected = model<string>();

	private readonly rowButtons = viewChildren<ElementRef<HTMLButtonElement>>('row');
	private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

	protected readonly groups = computed(() => this.stations().groups());
	/** The rows in list order. */
	readonly rows = computed(() => this.groups()?.flatMap((x) => x.stations) ?? []);
	/** The selected station's row: the first one unless the selection names another. */
	readonly current = computed(() => {
		const rows = this.rows();
		return rows.find((x) => x.id === this.selected()) ?? rows[0];
	});

	/** Selects a row; on narrow screens, where the panel sits under the list, scrolls the panel into view. */
	select(id: string): void {
		this.selected.set(id);
		if (globalThis.matchMedia?.('(max-width: 1023px)').matches) {
			this.panel()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}

	/** Arrow keys, Home and End move the selection between the rows and focus the selected one. */
	protected keydown(event: KeyboardEvent): void {
		const rows = this.rows();
		const index = rows.indexOf(this.current());
		const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: rows.length - 1 }[event.key];
		if (target == null || target < 0 || target >= rows.length) {
			return;
		}
		event.preventDefault();
		this.selected.set(rows[target].id);
		this.rowButtons()[target]?.nativeElement.focus();
	}
}
