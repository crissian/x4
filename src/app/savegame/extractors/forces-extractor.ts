import { MacroId } from '../../core/macro-id';
import { ElementStack } from '../../core/xml/element-stack';
import { XmlExtractor } from '../../core/xml/xml-extractor';
import { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import { FORCE_FACTIONS, type FactionSelection } from '../forces/force-factions';
import type {
	SaveForceBuild,
	SaveForceJob,
	SaveForceShip,
	SaveForceStation,
	SaveForces,
} from '../forces/save-forces-model';
import { FleetReader, type FleetOwner } from './fleet-reader';
import type { ForceNode, ForceSectorNode } from './forces-nodes';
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
 * Reads the forces of the selected factions: their ships in sectors with fleets and orders, their stations with stock and
 * ship build queues, and the jobs that spawn their ships. Ships waiting in `jobs` are not in a sector and are only
 * counted for their job; wrecked ships are left out.
 */
export class ForcesExtractor implements XmlExtractor<SaveForces> {
	/** The key of the extracted data in the save's data. */
	static readonly KEY = 'forces';
	readonly key = ForcesExtractor.KEY;

	constructor(private readonly selection: FactionSelection = FORCE_FACTIONS) {}

	private readonly ships: SaveForceShip[] = [];
	private readonly stations: SaveForceStation[] = [];
	private readonly jobs: JobEntry[] = [];
	/** component id of a ship waiting in a job -> its ship macro */
	private readonly jobShips = new Map<string, string>();
	/** build -> the component id of the job ship it builds */
	private readonly buildShips = new Map<SaveForceBuild, string>();
	private readonly fleets = new FleetReader<SaveForceShip>((path, up) => this.fleetOwner(path, up));
	/** the open ship `build` of a selected faction's station, with that element's depth */
	private openBuild: { build: SaveForceBuild; depth: number } | undefined;
	private finished = false;
	private readonly stack = new ElementStack<ForceNode>((_name, path, attrs) => this.select(path, attrs));

	open(name: string, path: readonly string[], attrs: () => XmlAttributes): void {
		this.fleets.open(name, path, attrs);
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
				const ship = this.forceShip(path, 1);
				const a = ship ? attrs() : undefined;
				if (ship && a?.['class'] === 'job' && a['job']) {
					ship.job = a['job'];
				}
				break;
			}
			case 'build':
				this.openStationBuild(path, attrs);
				break;
			case 'ware':
				this.openWare(path, attrs);
				break;
		}
	}

	close(name: string, path: readonly string[]): void {
		this.fleets.close(name, path);
		if (name === 'component') {
			this.stack.close(name, path);
		} else if (name === 'build' && this.openBuild?.depth === path.length) {
			this.openBuild = undefined;
		} else if (name === 'universe' && path.length === 2) {
			this.finished = true;
		}
	}

	done(): boolean {
		return this.finished;
	}

	result(): SaveForces {
		this.fleets.apply();
		for (const station of this.stations) {
			station.builds = this.resolveBuilds(station.builds);
		}
		// an idle job's faction is only a guess from its id, so it needs ships or stations of that faction
		const owners = new Set([...this.ships, ...this.stations].map((x) => x.faction));
		return {
			ships: this.ships,
			stations: this.stations,
			jobs: this.jobs.flatMap((x) => {
				const job = this.toJob(x);
				return job && (job.waiting > 0 || owners.has(job.faction)) ? [job] : [];
			}),
		};
	}

	/** Every component gets a node, so a node's depth tells whether an element is directly inside it. */
	private select(path: readonly string[], attrs: () => XmlAttributes): ForceNode {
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
		const sector = this.stack.nearest((n) => n.kind === 'sector')?.value as ForceSectorNode | undefined;
		const owner = a['owner'] ?? '';
		const selected = sector !== undefined && this.selects(owner);
		if (cls.startsWith('ship_')) {
			return { kind: 'ship', force: selected ? this.readShip(a, owner, sector.id) : undefined };
		}
		if (cls === 'station') {
			return { kind: 'station', force: selected ? this.readStation(a, owner, sector.id) : undefined };
		}
		if (cls === 'storage') {
			// station/connections/connection/component class="storage"
			const station = this.ancestor(path, 3);
			if (station?.kind === 'station' && station.force) {
				return { kind: 'storage', station: station.force };
			}
		}
		return { kind: 'other' };
	}

	private readShip(a: XmlAttributes, faction: string, sector: string): SaveForceShip | undefined {
		const size = SHIP_SIZES[a['class'] ?? ''];
		// drones have no size; wrecks are not forces
		if (size === undefined || a['state'] === 'wreck') {
			return undefined;
		}
		const ship: SaveForceShip = {
			id: a['id'] ?? '',
			code: a['code'] ?? '',
			faction,
			macro: MacroId.of(a['macro'] ?? ''),
			size,
			sector,
		};
		if (a['name'] !== undefined) {
			ship.name = a['name'];
		}
		this.ships.push(ship);
		return ship;
	}

	private readStation(a: XmlAttributes, faction: string, sector: string): SaveForceStation {
		const station: SaveForceStation = {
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
		if (a['owner']) {
			job?.owners.push(a['owner']);
		}
		job?.macros.push(macro);
	}

	/** `station/buildtasks/inprogress/build` (building) or `station/buildtasks/queue/build` (waiting) */
	private openStationBuild(path: readonly string[], attrs: () => XmlAttributes): void {
		const list = path[path.length - 2];
		if (path[path.length - 3] !== 'buildtasks' || (list !== 'inprogress' && list !== 'queue')) {
			return;
		}
		const station = this.forceStation(path, 3);
		if (!station) {
			return;
		}
		const a = attrs();
		if (a['type'] !== 'buildship' || !a['component']) {
			return;
		}
		const build: SaveForceBuild = { macro: '', state: list === 'inprogress' ? 'building' : 'waiting', missing: [] };
		station.builds.push(build);
		this.buildShips.set(build, a['component']);
		this.openBuild = { build, depth: path.length };
	}

	/** `build/resources/insufficient/ware` of an open build, or `storage/cargo/ware` of a selected faction's station */
	private openWare(path: readonly string[], attrs: () => XmlAttributes): void {
		if (this.openBuild && path.length === this.openBuild.depth + 3 && path[path.length - 2] === 'insufficient') {
			const ware = attrs()['ware'];
			if (ware) {
				this.openBuild.build.missing.push(ware);
			}
			return;
		}
		const storage = path[path.length - 2] === 'cargo' ? this.ancestor(path, 2) : undefined;
		if (storage?.kind === 'storage') {
			const a = attrs();
			const ware = a['ware'];
			const amount = SavePosition.num(a['amount']);
			if (ware && amount > 0) {
				storage.station.stock[ware] = (storage.station.stock[ware] ?? 0) + amount;
			}
		}
	}

	/** Builds in progress before queued ones, each named by the macro of the job ship it builds; a build whose ship is not in a job is dropped. */
	private resolveBuilds(builds: SaveForceBuild[]): SaveForceBuild[] {
		const named = builds.flatMap((build) => {
			const macro = this.jobShips.get(this.buildShips.get(build) ?? '');
			return macro ? [{ ...build, macro }] : [];
		});
		return [...named.filter((x) => x.state === 'building'), ...named.filter((x) => x.state !== 'building')];
	}

	/** The component that is `up` levels above the current element. */
	private ancestor(path: readonly string[], up: number): ForceNode | undefined {
		return this.stack.nearest((_n, depth) => depth === path.length - up)?.value;
	}

	private forceShip(path: readonly string[], up: number): SaveForceShip | undefined {
		const node = this.ancestor(path, up);
		return node?.kind === 'ship' ? node.force : undefined;
	}

	private forceStation(path: readonly string[], up: number): SaveForceStation | undefined {
		const node = this.ancestor(path, up);
		return node?.kind === 'station' ? node.force : undefined;
	}

	/** The selected faction's ship `up` levels above, and the component id of the ship or station there. */
	private fleetOwner(path: readonly string[], up: number): FleetOwner<SaveForceShip> {
		const ship = this.forceShip(path, up);
		return { ship, id: (ship ?? this.forceStation(path, up))?.id };
	}

	/** Whether the owner's forces are read: any owner for `'all'`, else the listed ones. */
	private selects(owner: string): boolean {
		return !!owner && (this.selection === 'all' || this.selection.includes(owner));
	}

	/** The job if it is a selected faction's: by its waiting ships' owner, else by its id (`masstraffic_` stripped, up to the first `_`). */
	private toJob({ id, owners, macros }: JobEntry): SaveForceJob | undefined {
		const faction = ForcesExtractor.mostCommon(owners) || ForcesExtractor.factionOfJobId(id);
		// the player has no jobs: `player_…` is not a faction prefix
		if (!faction || faction === 'player' || !this.selects(faction)) {
			return undefined;
		}
		const ship = ForcesExtractor.mostCommon(macros);
		return { id, faction, waiting: macros.length, ...(ship ? { ship } : {}) };
	}

	/** `xenon_…`, `argon_…`, `masstraffic_xenon_…` -> the faction */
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
