import type { SaveForceShip } from '../savegame/forces/save-forces-model';
import type { ForceGroupBy, ForceLookups, ForceShipGroup, ForceShipRow, ForceStationRow } from './faction-forces-model';

/** Builds and groups the ship rows of the Faction Forces page. */
export class ForceShips {
	static rows(ships: readonly SaveForceShip[], lookups: ForceLookups): ForceShipRow[] {
		return ships.map((s) => {
			const defaultOrder = s.defaultOrder ? lookups.orderName(s.defaultOrder) : '';
			return {
				id: s.id,
				name: s.name ?? lookups.shipName(s.macro),
				macro: s.macro,
				code: s.code,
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
		rows: readonly ForceShipRow[],
		by: ForceGroupBy,
		stations: readonly ForceStationRow[]
	): ForceShipGroup[] {
		switch (by) {
			case 'sector':
				return ForceShips.bySector(rows);
			case 'order':
				return ForceShips.byOrder(rows);
			default:
				return ForceShips.byFleet(rows, stations);
		}
	}

	/** The groups' rows in group order; listed by fleet, each row names its fleet. */
	static flatten(groups: readonly ForceShipGroup[], by: ForceGroupBy): ForceShipRow[] {
		return groups.flatMap((g) => (by === 'fleet' ? g.rows.map((r) => ({ ...r, fleet: g.label })) : g.rows));
	}

	/** The name and in-game code as X4 shows them, e.g. "H (ABC-123)"; the name alone without a code. */
	private static named(name: string, code: string): string {
		return code ? `${name} (${code})` : name;
	}

	private static byName(a: ForceShipRow, b: ForceShipRow): number {
		return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
	}

	private static bySector(rows: readonly ForceShipRow[]): ForceShipGroup[] {
		const groups = new Map<string, ForceShipGroup>();
		for (const row of rows) {
			let group = groups.get(row.sector);
			if (!group) {
				group = { key: row.sector, label: row.sectorName, sector: row.sector, rows: [] };
				groups.set(row.sector, group);
			}
			group.rows.push(row);
		}
		for (const group of groups.values()) {
			group.rows.sort((a, b) => b.size - a.size || ForceShips.byName(a, b));
		}
		return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key));
	}

	private static byOrder(rows: readonly ForceShipRow[]): ForceShipGroup[] {
		const groups = new Map<string, ForceShipGroup>();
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

	private static byFleet(rows: readonly ForceShipRow[], stations: readonly ForceStationRow[]): ForceShipGroup[] {
		const byId = new Map(rows.map((r) => [r.id, r]));
		const stationById = new Map(stations.map((s) => [s.id, s]));
		const children = new Map<string, ForceShipRow[]>();
		const roots: ForceShipRow[] = [];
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
			list.sort(ForceShips.byName);
		}

		const rootIds = new Set(roots.map((r) => r.id));
		const visited = new Set<string>();
		const walk = (row: ForceShipRow, depth: number, out: ForceShipRow[]): void => {
			if (visited.has(row.id)) {
				return;
			}
			visited.add(row.id);
			out.push({ ...row, depth });
			for (const child of children.get(row.id) ?? []) {
				walk(child, depth + 1, out);
			}
		};

		const fleets: ForceShipGroup[] = [];
		const stationGroups = new Map<string, ForceShipGroup>();
		const unknown: ForceShipRow[] = [];
		const lone: ForceShipRow[] = [];
		for (const root of [...roots].sort(ForceShips.byName)) {
			if (root.commanderId !== undefined && stationById.has(root.commanderId)) {
				const station = stationById.get(root.commanderId)!;
				let group = stationGroups.get(station.id);
				if (!group) {
					group = {
						key: `station:${station.id}`,
						label: ForceShips.named(station.name, station.code),
						sector: station.sector,
						rows: [],
					};
					stationGroups.set(station.id, group);
				}
				walk(root, 0, group.rows);
			} else if (children.has(root.id)) {
				const out: ForceShipRow[] = [];
				walk(root, 0, out);
				fleets.push({
					key: root.id,
					label: ForceShips.named(root.name, root.code),
					sector: root.sector,
					rows: out,
				});
			} else if (root.commanderId === undefined) {
				lone.push(root);
			} else {
				unknown.push(root);
			}
		}
		// ships in a commander cycle have no root: keep them rather than drop them
		for (const row of rows) {
			if (!visited.has(row.id) && !rootIds.has(row.id)) {
				const out: ForceShipRow[] = [];
				walk(row, 0, out);
				unknown.push(...out);
			}
		}

		const result = [...fleets, ...[...stationGroups.values()].sort((a, b) => a.label.localeCompare(b.label))];
		if (unknown.length) {
			result.push({
				key: 'unknown',
				label: $localize`:@@forces.unknownCommander:Unknown commander`,
				rows: unknown.map((r) => ({ ...r, depth: 0 })),
			});
		}
		if (lone.length) {
			result.push({
				key: 'none',
				label: $localize`:@@forces.noFleet:No fleet`,
				rows: lone.map((r) => ({ ...r, depth: 0 })),
			});
		}
		return result;
	}
}
