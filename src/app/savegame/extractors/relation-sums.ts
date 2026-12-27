import { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import { SaveRelations } from '../map/save-map-model';

/** Adds up one faction's `relations/relation` and `relations/booster` elements: the relation the game shows is their sum. */
export class RelationSums {
	private readonly sums: SaveRelations = {};

	/** An element in `faction/relations`; all but relations and boosters are ignored. */
	add(name: string, attrs: () => XmlAttributes): void {
		if (name !== 'relation' && name !== 'booster') {
			return;
		}
		const a = attrs();
		const faction = a['faction'];
		const value = Number(a['relation']);
		if (faction && Number.isFinite(value)) {
			this.sums[faction] = (this.sums[faction] ?? 0) + value;
		}
	}

	result(): SaveRelations {
		return Object.fromEntries(
			Object.entries(this.sums).map(([faction, sum]) => [faction, Math.max(-1, Math.min(1, sum))])
		);
	}
}
