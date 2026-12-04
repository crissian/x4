import type { SaveHostileShip } from '../savegame/hostiles/save-hostiles-model';
import type {
	HostileGroupBy,
	HostileLookups,
	HostileShipGroup,
	HostileShipRow,
	HostileStationRow,
} from './hostile-forces-model';

/** Builds and groups the ship rows of the Hostile Forces page. */
export class HostileShips {
	static rows(ships: readonly SaveHostileShip[], lookups: HostileLookups): HostileShipRow[] {
		return ships.map((s) => {
			const defaultOrder = s.defaultOrder ? lookups.orderName(s.defaultOrder) : '';
			return {
				id: s.id,
				name: lookups.shipName(s.macro),
				macro: s.macro,
				size: s.size,
				sector: s.sector,
				sectorName: lookups.sectorName(s.sector),
				order: s.order ? lookups.orderName(s.order) : defaultOrder,
				defaultOrder,
				commanderId: s.commander,
				assignment: s.assignment ? lookups.assignmentName(s.assignment) : undefined,
				job: s.job ? lookups.jobName(s.job) : undefined,
				depth: 0,
			};
		});
	}

	static group(
		rows: readonly HostileShipRow[],
		by: HostileGroupBy,
		stations: readonly HostileStationRow[]
	): HostileShipGroup[] {
		switch (by) {
			case 'sector':
				return HostileShips.bySector(rows);
			case 'order':
				return HostileShips.byOrder(rows);
			default:
				return HostileShips.byFleet(rows, stations);
		}
	}

	private static byName(a: HostileShipRow, b: HostileShipRow): number {
		return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
	}

	private static bySector(rows: readonly HostileShipRow[]): HostileShipGroup[] {
		const groups = new Map<string, HostileShipGroup>();
		for (const row of rows) {
			let group = groups.get(row.sector);
			if (!group) {
				group = { key: row.sector, label: row.sectorName, sector: row.sector, rows: [] };
				groups.set(row.sector, group);
			}
			group.rows.push(row);
		}
		for (const group of groups.values()) {
			group.rows.sort((a, b) => b.size - a.size || HostileShips.byName(a, b));
		}
		return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key));
	}

	private static byOrder(rows: readonly HostileShipRow[]): HostileShipGroup[] {
		const groups = new Map<string, HostileShipGroup>();
		for (const row of rows) {
			let group = groups.get(row.order);
			if (!group) {
				group = { key: row.order, label: row.order, rows: [] };
				groups.set(row.order, group);
			}
			group.rows.push(row);
		}
		return [...groups.values()].sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label));
	}

	private static byFleet(
		rows: readonly HostileShipRow[],
		stations: readonly HostileStationRow[]
	): HostileShipGroup[] {
		const byId = new Map(rows.map((r) => [r.id, r]));
		const stationById = new Map(stations.map((s) => [s.id, s]));
		const children = new Map<string, HostileShipRow[]>();
		const roots: HostileShipRow[] = [];
		for (const row of rows) {
			if (row.commanderId !== undefined && byId.has(row.commanderId)) {
				const list = children.get(row.commanderId) ?? [];
				list.push(row);
				children.set(row.commanderId, list);
			} else {
				roots.push(row);
			}
		}
		for (const list of children.values()) {
			list.sort(HostileShips.byName);
		}

		const rootIds = new Set(roots.map((r) => r.id));
		const visited = new Set<string>();
		const walk = (row: HostileShipRow, depth: number, out: HostileShipRow[]): void => {
			if (visited.has(row.id)) {
				return;
			}
			visited.add(row.id);
			out.push({ ...row, depth });
			for (const child of children.get(row.id) ?? []) {
				walk(child, depth + 1, out);
			}
		};

		const fleets: HostileShipGroup[] = [];
		const stationGroups = new Map<string, HostileShipGroup>();
		const unknown: HostileShipRow[] = [];
		const lone: HostileShipRow[] = [];
		for (const root of [...roots].sort(HostileShips.byName)) {
			if (root.commanderId !== undefined && stationById.has(root.commanderId)) {
				const station = stationById.get(root.commanderId)!;
				let group = stationGroups.get(station.id);
				if (!group) {
					group = { key: `station:${station.id}`, label: station.name, sector: station.sector, rows: [] };
					stationGroups.set(station.id, group);
				}
				walk(root, 0, group.rows);
			} else if (children.has(root.id)) {
				const out: HostileShipRow[] = [];
				walk(root, 0, out);
				fleets.push({ key: root.id, label: root.name, sector: root.sector, rows: out });
			} else if (root.commanderId === undefined) {
				lone.push(root);
			} else {
				unknown.push(root);
			}
		}
		// ships in a commander cycle have no root: keep them rather than drop them
		for (const row of rows) {
			if (!visited.has(row.id) && !rootIds.has(row.id)) {
				const out: HostileShipRow[] = [];
				walk(row, 0, out);
				unknown.push(...out);
			}
		}

		const result = [...fleets, ...[...stationGroups.values()].sort((a, b) => a.label.localeCompare(b.label))];
		if (unknown.length) {
			result.push({
				key: 'unknown',
				label: $localize`:@@hostiles.unknownCommander:Unknown commander`,
				rows: unknown.map((r) => ({ ...r, depth: 0 })),
			});
		}
		if (lone.length) {
			result.push({
				key: 'none',
				label: $localize`:@@hostiles.noFleet:No fleet`,
				rows: lone.map((r) => ({ ...r, depth: 0 })),
			});
		}
		return result;
	}
}
