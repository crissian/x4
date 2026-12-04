import { MacroId } from '../../core/macro-id';
import { ElementStack } from '../../core/xml/element-stack';
import { XmlExtractor } from '../../core/xml/xml-extractor';
import { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import type {
	SaveHostileBuild,
	SaveHostileJob,
	SaveHostileShip,
	SaveHostileStation,
	SaveHostiles,
} from '../hostiles/save-hostiles-model';
import { FleetLinks } from './fleet-links';
import type { HostileNode, HostileSectorNode } from './hostiles-nodes';
import { OrderReader } from './ship-order-reader';
import { SavePosition } from './save-position';

/** ship class -> size index */
const SHIP_SIZES: Record<string, number> = { ship_s: 0, ship_m: 1, ship_l: 2, ship_xl: 3 };

/** A job while the save streams: the owners and macros of its waiting ship components. */
interface JobEntry {
	id: string;
	owners: string[];
	macros: string[];
}

/**
 * Reads the Xenon and Kha'ak forces: their ships in sectors with fleets and orders, their stations with stock and
 * ship build queues, and the jobs that spawn their ships. Ships waiting in `jobs` are not in a sector and are only
 * counted for their job; wrecked ships are left out.
 */
export class HostilesExtractor implements XmlExtractor<SaveHostiles> {
	/** The key of the extracted data in the save's data. */
	static readonly KEY = 'hostiles';
	/** The factions whose forces are read. */
	static readonly FACTIONS = ['xenon', 'khaak'];
	readonly key = HostilesExtractor.KEY;

	private readonly ships: SaveHostileShip[] = [];
	private readonly stations: SaveHostileStation[] = [];
	private readonly jobs: JobEntry[] = [];
	/** component id of a ship waiting in a job -> its ship macro */
	private readonly jobShips = new Map<string, string>();
	/** build -> the component id of the job ship it builds */
	private readonly buildShips = new Map<SaveHostileBuild, string>();
	private readonly fleets = new FleetLinks<SaveHostileShip>();
	/** the ship whose `connection connection="commander"` is open, with that element's depth */
	private commanderOf: { ship: SaveHostileShip; depth: number } | undefined;
	/** the open ship `build` of a hostile station, with that element's depth */
	private openBuild: { build: SaveHostileBuild; depth: number } | undefined;
	private finished = false;
	private readonly stack = new ElementStack<HostileNode>((_name, path, attrs) => this.select(path, attrs));

	open(name: string, path: readonly string[], attrs: () => XmlAttributes): void {
		switch (name) {
			case 'component':
				this.stack.open(name, path, attrs);
				break;
			case 'job':
				if (path.length === 4 && path[2] === 'jobs') {
					this.jobs.push({ id: attrs()['id'] ?? '', owners: [], macros: [] });
				}
				break;
			case 'source': {
				const ship = this.hostileShip(path, 1);
				const a = ship ? attrs() : undefined;
				if (ship && a?.['class'] === 'job' && a['job']) {
					ship.job = a['job'];
				}
				break;
			}
			case 'subordinate': {
				const ship = this.hostileShip(path, 1);
				if (ship) {
					this.fleets.setGroup(ship, attrs()['group']);
				}
				break;
			}
			case 'group': {
				const commander = path[path.length - 2] === 'subordinates' ? this.hostileId(path, 2) : undefined;
				if (commander) {
					const a = attrs();
					// sic: the save spells it with a double m
					this.fleets.addGroup(commander, a['index'], a['assignmment'] ?? a['assignment']);
				}
				break;
			}
			case 'order': {
				const ship = path[path.length - 2] === 'orders' ? this.hostileShip(path, 2) : undefined;
				if (ship) {
					OrderReader.add(ship, attrs());
				}
				break;
			}
			case 'connection':
				if (path[path.length - 2] === 'connections') {
					this.openConnection(path, attrs());
				}
				break;
			case 'connected':
				if (this.commanderOf?.depth === path.length - 1) {
					this.fleets.setCommander(this.commanderOf.ship, attrs()['connection']);
					this.commanderOf = undefined;
				}
				break;
			case 'build':
				this.openStationBuild(path, attrs());
				break;
			case 'ware':
				this.openWare(path, attrs());
				break;
		}
	}

	close(name: string, path: readonly string[]): void {
		if (name === 'component') {
			this.stack.close(name, path);
		} else if (name === 'connection' && this.commanderOf?.depth === path.length) {
			this.commanderOf = undefined;
		} else if (name === 'build' && this.openBuild?.depth === path.length) {
			this.openBuild = undefined;
		} else if (name === 'universe' && path.length === 2) {
			this.finished = true;
		}
	}

	done(): boolean {
		return this.finished;
	}

	result(): SaveHostiles {
		this.fleets.apply();
		for (const station of this.stations) {
			station.builds = this.resolveBuilds(station.builds);
		}
		return {
			ships: this.ships,
			stations: this.stations,
			jobs: this.jobs.flatMap((x) => {
				const job = HostilesExtractor.toJob(x);
				return job ? [job] : [];
			}),
		};
	}

	/** Every component gets a node, so a node's depth tells whether an element is directly inside it. */
	private select(path: readonly string[], attrs: () => XmlAttributes): HostileNode {
		if (path[2] === 'jobs') {
			// jobs/job/waiting/ship/component: a ship the job still wants, not in a sector
			if (path.length === 7 && path[4] === 'waiting' && path[5] === 'ship') {
				this.addJobShip(attrs());
			}
			return { kind: 'other' };
		}
		const a = attrs();
		const cls = a['class'] ?? '';
		if (cls === 'sector') {
			return { kind: 'sector', id: MacroId.of(a['macro'] ?? '') };
		}
		const sector = this.stack.nearest((n) => n.kind === 'sector')?.value as HostileSectorNode | undefined;
		const owner = a['owner'] ?? '';
		const hostile = sector !== undefined && HostilesExtractor.FACTIONS.includes(owner);
		if (cls.startsWith('ship_')) {
			return { kind: 'ship', hostile: hostile ? this.readShip(a, owner, sector.id) : undefined };
		}
		if (cls === 'station') {
			return { kind: 'station', hostile: hostile ? this.readStation(a, owner, sector.id) : undefined };
		}
		if (cls === 'storage') {
			// station/connections/connection/component class="storage"
			const station = this.ancestor(path, 3);
			if (station?.kind === 'station' && station.hostile) {
				return { kind: 'storage', station: station.hostile };
			}
		}
		return { kind: 'other' };
	}

	private readShip(a: XmlAttributes, faction: string, sector: string): SaveHostileShip | undefined {
		const size = SHIP_SIZES[a['class'] ?? ''];
		// drones have no size; wrecks are not forces
		if (size === undefined || a['state'] === 'wreck') {
			return undefined;
		}
		const ship: SaveHostileShip = {
			id: a['id'] ?? '',
			code: a['code'] ?? '',
			faction,
			macro: MacroId.of(a['macro'] ?? ''),
			size,
			sector,
		};
		this.ships.push(ship);
		return ship;
	}

	private readStation(a: XmlAttributes, faction: string, sector: string): SaveHostileStation {
		const station: SaveHostileStation = {
			id: a['id'] ?? '',
			code: a['code'] ?? '',
			faction,
			macro: MacroId.of(a['macro'] ?? ''),
			sector,
			known: a['knownto'] === 'player',
			wreck: a['state'] === 'wreck',
			stock: {},
			builds: [],
		};
		this.stations.push(station);
		return station;
	}

	private addJobShip(a: XmlAttributes): void {
		const job = this.jobs[this.jobs.length - 1];
		const macro = MacroId.of(a['macro'] ?? '');
		if (a['id']) {
			this.jobShips.set(a['id'], macro);
		}
		job?.owners.push(a['owner'] ?? '');
		job?.macros.push(macro);
	}

	/** `component/connections/connection` of a hostile ship or station: its fleet links. */
	private openConnection(path: readonly string[], a: XmlAttributes): void {
		const kind = a['connection'];
		if (kind === 'subordinates') {
			const id = this.hostileId(path, 2);
			if (id) {
				this.fleets.addSubordinates(id, a['id']);
			}
		} else if (kind === 'commander') {
			const ship = this.hostileShip(path, 2);
			this.commanderOf = ship ? { ship, depth: path.length } : undefined;
		}
	}

	/** `station/buildtasks/inprogress/build` (building) or `station/buildtasks/queue/build` (waiting) */
	private openStationBuild(path: readonly string[], a: XmlAttributes): void {
		const list = path[path.length - 2];
		if (path[path.length - 3] !== 'buildtasks' || (list !== 'inprogress' && list !== 'queue')) {
			return;
		}
		const station = this.hostileStation(path, 3);
		if (!station || a['type'] !== 'buildship' || !a['component']) {
			return;
		}
		const build: SaveHostileBuild = { macro: '', state: list === 'inprogress' ? 'building' : 'waiting', missing: [] };
		station.builds.push(build);
		this.buildShips.set(build, a['component']);
		this.openBuild = { build, depth: path.length };
	}

	/** `build/resources/insufficient/ware` of an open build, or `storage/cargo/ware` of a hostile station */
	private openWare(path: readonly string[], a: XmlAttributes): void {
		if (this.openBuild && path.length === this.openBuild.depth + 3 && path[path.length - 2] === 'insufficient') {
			if (a['ware']) {
				this.openBuild.build.missing.push(a['ware']);
			}
			return;
		}
		const storage = path[path.length - 2] === 'cargo' ? this.ancestor(path, 2) : undefined;
		if (storage?.kind === 'storage') {
			const ware = a['ware'];
			const amount = SavePosition.num(a['amount']);
			if (ware && amount > 0) {
				storage.station.stock[ware] = (storage.station.stock[ware] ?? 0) + amount;
			}
		}
	}

	/** Builds in progress before queued ones, each named by the macro of the job ship it builds; a build whose ship is not in a job is dropped. */
	private resolveBuilds(builds: SaveHostileBuild[]): SaveHostileBuild[] {
		const named = builds.flatMap((build) => {
			const macro = this.jobShips.get(this.buildShips.get(build) ?? '');
			return macro ? [{ ...build, macro }] : [];
		});
		return [...named.filter((x) => x.state === 'building'), ...named.filter((x) => x.state !== 'building')];
	}

	/** The component that is `up` levels above the current element. */
	private ancestor(path: readonly string[], up: number): HostileNode | undefined {
		return this.stack.nearest((_n, depth) => depth === path.length - up)?.value;
	}

	private hostileShip(path: readonly string[], up: number): SaveHostileShip | undefined {
		const node = this.ancestor(path, up);
		return node?.kind === 'ship' ? node.hostile : undefined;
	}

	private hostileStation(path: readonly string[], up: number): SaveHostileStation | undefined {
		const node = this.ancestor(path, up);
		return node?.kind === 'station' ? node.hostile : undefined;
	}

	/** The component id of the hostile ship or station `up` levels above. */
	private hostileId(path: readonly string[], up: number): string | undefined {
		return (this.hostileShip(path, up) ?? this.hostileStation(path, up))?.id;
	}

	/** The job if it is a hostile faction's: by its waiting ships' owner, else by its id prefix. */
	private static toJob({ id, owners, macros }: JobEntry): SaveHostileJob | undefined {
		const faction = HostilesExtractor.mostCommon(owners) ?? HostilesExtractor.factionOfJobId(id);
		if (!faction || !HostilesExtractor.FACTIONS.includes(faction)) {
			return undefined;
		}
		const ship = HostilesExtractor.mostCommon(macros);
		return { id, faction, waiting: macros.length, ...(ship ? { ship } : {}) };
	}

	/** `xenon_…`, `khaak_…`, `masstraffic_xenon_…` -> the faction */
	private static factionOfJobId(id: string): string | undefined {
		const name = id.startsWith('masstraffic_') ? id.slice('masstraffic_'.length) : id;
		return name.split('_')[0] || undefined;
	}

	/** The value seen most often, the first seen on a tie. */
	private static mostCommon(values: string[]): string | undefined {
		const counts = new Map<string, number>();
		let best: string | undefined;
		for (const value of values) {
			const count = (counts.get(value) ?? 0) + 1;
			counts.set(value, count);
			if (best === undefined || count > (counts.get(best) ?? 0)) {
				best = value;
			}
		}
		return best;
	}
}
