import { Component, computed, inject } from '@angular/core';
import { NumberFormats } from '../../core/format/number-formats';
import { ActiveSave } from '../../savegame/active-save';
import { FactionLabelComponent } from '../../shared/components/faction-label.component';
import { ListLimit } from '../../shared/components/list-limit';
import { SavePageComponent } from '../../shared/components/save-page/save-page.component';
import { FactionService } from '../../shared/services/faction.service';
import type { Faction } from '../../shared/services/model/model';
import { FactionRelationTable, type RelationCell, type RelationTone } from '../faction-relation-table';

/** How every faction of the active save stands with every other, and which of the player's partners are in conflict. */
@Component({
	imports: [FactionLabelComponent, SavePageComponent],
	templateUrl: './faction-relations-page.component.html',
	styleUrl: './faction-relations-page.component.css',
})
export default class FactionRelationsPageComponent {
	private readonly activeSave = inject(ActiveSave);
	private readonly service = inject(FactionService);

	protected readonly status = this.activeSave.statusOf(this.activeSave.factionRelations);
	protected readonly save = this.activeSave.save;
	protected readonly gameTime = this.activeSave.gameTime;

	private readonly relations = computed(() => this.activeSave.factionRelations() ?? {});
	protected readonly factions = computed(() =>
		FactionRelationTable.factions(
			this.service.getEntities(),
			this.relations(),
			this.activeSave.map()?.stations ?? []
		)
	);
	protected readonly rows = computed(() => FactionRelationTable.rows(this.factions(), this.relations()));
	protected readonly conflicts = computed(() => FactionRelationTable.conflicts(this.factions(), this.relations()));

	protected readonly conflictList = new ListLimit(this.conflicts, 12);

	protected readonly signed = NumberFormats.signedWhole;

	protected readonly legend: { tone: RelationTone; label: string; range: string }[] = [
		{ tone: 'hostile', label: $localize`:faction relation:Hostile`, range: this.range(-30, -10) },
		{ tone: 'neutral', label: $localize`:faction relation:Neutral`, range: this.range(-9, 9) },
		{ tone: 'friendly', label: $localize`:faction relation:Friendly`, range: this.range(10, 30) },
	];
	private readonly toneLabels = new Map(this.legend.map((x) => [x.tone, x.label]));

	/** "Argon Federation – Terran Protectorate: -28, Hostile" */
	protected title(faction: Faction, cell: RelationCell): string {
		return cell.tone
			? `${faction.name} – ${cell.faction.name}: ${this.signed(cell.reputation!)}, ${this.toneLabels.get(cell.tone)}`
			: faction.name;
	}

	private range(from: number, to: number): string {
		return `${this.signed(from)} … ${this.signed(to)}`;
	}

	/** How strongly the tone colours the cell, 0 .. 1. */
	protected strength(cell: RelationCell): number {
		return Math.abs(cell.reputation ?? 0) / 30;
	}
}
