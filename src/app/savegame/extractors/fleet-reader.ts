import type { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import { FleetLinks, type FleetMember } from './fleet-links';
import { OrderReader, type OrderedShip } from './ship-order-reader';

/** The component `up` levels above the current element, as far as fleets go: the ship read there, and the id of the ship or station read there. */
export interface FleetOwner<T> {
	ship?: T;
	id?: string;
}

/**
 * Reads the orders, commanders and subordinate groups of the ships an extractor keeps, while the save streams.
 * The extractor passes it every element it opens and closes; `owner` tells which of the extractor's ships or
 * stations is the component `up` levels above the current element.
 */
export class FleetReader<T extends FleetMember & OrderedShip> {
	private readonly links = new FleetLinks<T>();
	/** the ship whose `connection connection="commander"` is open, with that element's depth */
	private commanderOf: { ship: T; depth: number } | undefined;

	constructor(private readonly owner: (path: readonly string[], up: number) => FleetOwner<T> | undefined) {}

	open(name: string, path: readonly string[], attrs: () => XmlAttributes): void {
		const parent = path[path.length - 2];
		switch (name) {
			case 'subordinate': {
				const ship = this.owner(path, 1)?.ship;
				if (ship) {
					this.links.setGroup(ship, attrs()['group']);
				}
				break;
			}
			case 'group': {
				const commander = parent === 'subordinates' ? this.owner(path, 2)?.id : undefined;
				if (commander) {
					const a = attrs();
					// sic: the save spells it with a double m
					this.links.addGroup(commander, a['index'], a['assignmment'] ?? a['assignment']);
				}
				break;
			}
			case 'order': {
				const ship = parent === 'orders' ? this.owner(path, 2)?.ship : undefined;
				if (ship) {
					OrderReader.add(ship, attrs());
				}
				break;
			}
			case 'connection':
				if (parent === 'connections') {
					this.openConnection(path, attrs());
				}
				break;
			case 'connected':
				if (this.commanderOf?.depth === path.length - 1) {
					this.links.setCommander(this.commanderOf.ship, attrs()['connection']);
					this.commanderOf = undefined;
				}
				break;
		}
	}

	close(name: string, path: readonly string[]): void {
		if (name === 'connection' && this.commanderOf?.depth === path.length) {
			this.commanderOf = undefined;
		}
	}

	/** Sets the commander and assignment of every linked ship whose commander was seen. */
	apply(): void {
		this.links.apply();
	}

	/** `component/connections/connection` of a ship or station: its fleet links. */
	private openConnection(path: readonly string[], a: XmlAttributes): void {
		const kind = a['connection'];
		if (kind === 'subordinates') {
			const id = this.owner(path, 2)?.id;
			if (id) {
				this.links.addSubordinates(id, a['id']);
			}
		} else if (kind === 'commander') {
			const ship = this.owner(path, 2)?.ship;
			this.commanderOf = ship ? { ship, depth: path.length } : undefined;
		}
	}
}
