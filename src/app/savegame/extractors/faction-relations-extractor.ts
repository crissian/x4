import { XmlExtractor } from '../../core/xml/xml-extractor';
import { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import { SaveFactionRelations } from '../map/save-map-model';
import { RelationSums } from './relation-sums';

/** The game keeps a hundred stand-in factions for visitors, `visitor001` and so on. */
const VISITOR = /^visitor\d+$/;

/**
 * Reads the relations of every faction to every other from savegame/universe/factions, without inactive factions
 * and the visitor stand-ins. The save lists each relation at both factions, with the same value.
 */
export class FactionRelationsExtractor implements XmlExtractor<SaveFactionRelations> {
	/** The key of the extracted data in the save's data. */
	static readonly KEY = 'factionRelations';
	readonly key = FactionRelationsExtractor.KEY;
	private readonly factions = new Map<string, RelationSums>();
	private current?: RelationSums;
	private finished = false;

	open(name: string, path: readonly string[], attrs: () => XmlAttributes): void {
		if (path.length === 4 && name === 'faction' && path[2] === 'factions') {
			const { id, active } = attrs();
			this.current = undefined;
			if (id && active !== '0' && !VISITOR.test(id)) {
				this.current = new RelationSums();
				this.factions.set(id, this.current);
			}
		} else if (path.length === 6 && path[4] === 'relations') {
			this.current?.add(name, attrs);
		}
	}

	close(name: string, path: readonly string[]): void {
		if (name === 'faction' && path.length === 4) {
			this.current = undefined;
		} else if (name === 'factions' && path.length === 3) {
			this.finished = true;
		}
	}

	done(): boolean {
		return this.finished;
	}

	result(): SaveFactionRelations {
		return Object.fromEntries(
			[...this.factions].map(([id, sums]) => [
				id,
				Object.fromEntries(Object.entries(sums.result()).filter(([other]) => this.factions.has(other))),
			])
		);
	}
}
