import { Injectable, computed, inject } from '@angular/core';
import { ActiveSave } from '../savegame/active-save';
import { BlueprintRules } from '../shared/services/data/blueprint-rules-data';

/** Which blueprints the player of the active save still lacks. */
@Injectable({ providedIn: 'root' })
export class BlueprintOwnership {
	private readonly blueprints = inject(ActiveSave).blueprints;
	/** undefined without a save, or for one read before its blueprints were */
	private readonly owned = computed(() => {
		const ids = this.blueprints();
		return ids && new Set(ids);
	});
	private readonly notForPlayer = new Set(BlueprintRules.notForPlayer);

	/** The save lacks the blueprint of this id. False when that is unknown, or when the player can never own it. */
	isMissing(id: string): boolean {
		const owned = this.owned();
		return !!id && !!owned && !owned.has(id) && !this.notForPlayer.has(id);
	}
}
