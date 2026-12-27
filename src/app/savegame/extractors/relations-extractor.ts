import { XmlExtractor } from '../../core/xml/xml-extractor';
import { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import { SaveRelations } from '../map/save-map-model';
import { RelationSums } from './relation-sums';

const PLAYER_FACTION = 'player';

/** Reads the player faction's relations (relation plus booster) from savegame/universe/factions. */
export class RelationsExtractor implements XmlExtractor<SaveRelations> {
	/** The key of the extracted data in the save's data. */
	static readonly KEY = 'relations';
	readonly key = RelationsExtractor.KEY;
	private readonly sums = new RelationSums();
	private inPlayer = false;
	private finished = false;

	open(name: string, path: readonly string[], attrs: () => XmlAttributes): void {
		if (path.length === 4 && name === 'faction') {
			this.inPlayer = path[3] === 'faction' && attrs()['id'] === PLAYER_FACTION;
			return;
		}
		if (this.inPlayer && path.length === 6 && path[4] === 'relations') {
			this.sums.add(name, attrs);
		}
	}

	close(name: string, path: readonly string[]): void {
		if (name === 'faction' && path.length === 4 && this.inPlayer) {
			this.inPlayer = false;
			this.finished = true;
		}
	}

	done(): boolean {
		return this.finished;
	}

	result(): SaveRelations {
		return this.sums.result();
	}
}
