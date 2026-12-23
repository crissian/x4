import * as convert from 'xml-js';
import { Layout, ModuleConfig } from '../../shared/services/module-config';
import { ModuleService } from '../../shared/services/module.service';

interface EntryAttribute {
	macro: string;
}

interface Entry {
	_attributes: EntryAttribute;
}

interface PlanAttribute {
	name: string;
}

interface Plan {
	_attributes: PlanAttribute;
	entry: Entry | Entry[];
}

interface PlanList {
	plan: Plan | Plan[];
}

interface ConstructionPlan {
	plans: PlanList;
}

/** The player headquarters is a landmark module; the calculator models it with the Headquarters setting. */
export const PLAYER_HQ_MACRO = 'landmarks_player_hq_01_research_macro';

export interface ImportResult {
	error: string | null;
	layouts: string[];
}

export class ConstructionPlans {
	static compareNames(a: string, b: string): number {
		return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
	}

	/**
	 * Imports the plans of an X4 `constructionplans.xml` file, or a single plan exported to the `constructionplan`
	 * folder, into the saved layouts. The returned layout names are sorted alphabetically.
	 */
	static importConstructionPlans(
		xml: string,
		moduleService: Pick<ModuleService, 'getModulesByMacro'>,
		saveLayout: (layout: Layout) => void
	): ImportResult {
		let layouts: string[] = [];
		let error: string | null = null;

		try {
			const result = convert.xml2js(xml, { compact: true }) as ConstructionPlan;
			layouts = ConstructionPlans.toLayouts(result, moduleService).map((layout) => {
				saveLayout(layout);
				return layout.name;
			});
			layouts.sort(ConstructionPlans.compareNames);
		} catch {
			error = 'Failed to import layouts';
		}

		return { error, layouts };
	}

	/**
	 * Writes a layout as a construction plan the game can import. The calculator does not know where the modules
	 * go, so the entries have no offset nor predecessor: the game loads them all in the same spot.
	 */
	static exportConstructionPlan(layout: Layout, moduleService: Pick<ModuleService, 'getEntity'>): string {
		const macros: string[] = [];
		for (const { moduleId, count } of layout.config) {
			const module = moduleId ? moduleService.getEntity(moduleId) : undefined;
			if (module) {
				macros.push(...Array<string>(Math.max(0, Math.floor(Number(count) || 0))).fill(module.macro));
			}
		}

		const entries = macros.map((macro) => `macro="${ConstructionPlans.escape(macro)}"`);
		if (layout.isHeadquarters) {
			// the plans of the game start with the headquarters building, fixed in place
			entries.unshift(`macro="${PLAYER_HQ_MACRO}" fixed="1"`);
		}

		const id = `player_${Math.floor(Date.now() / 1000)}`;
		return [
			'<?xml version="1.0" encoding="UTF-8"?>',
			'<plans>',
			`\t<plan id="${id}" name="${ConstructionPlans.escape(layout.name)}" description="">`,
			...entries.map((entry, i) => `\t\t<entry index="${i + 1}" ${entry}/>`),
			'\t</plan>',
			'</plans>',
			'',
		].join('\n');
	}

	/** The file name of an exported plan, without the characters Windows refuses. */
	static fileName(name: string): string {
		return `${name.replace(/[\\/:*?"<>|]/g, '_')}.xml`;
	}

	private static escape(value: string): string {
		return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	}

	private static toArray<T>(value: T | T[]): T[] {
		if (value == null) {
			return [];
		}
		return Array.isArray(value) ? value : [value];
	}

	private static toLayouts(result: ConstructionPlan, moduleService: Pick<ModuleService, 'getModulesByMacro'>): Layout[] {
		const layouts: Layout[] = [];

		for (const plan of ConstructionPlans.toArray(result.plans.plan)) {
			const entries = ConstructionPlans.toArray(plan.entry);
			if (entries.length === 0) {
				continue;
			}

			const modules: ModuleConfig[] = [];
			let isHeadquarters = false;
			for (const item of entries) {
				const macro = item._attributes.macro;
				if (macro?.toLowerCase() === PLAYER_HQ_MACRO) {
					isHeadquarters = true;
					continue;
				}

				const [module] = moduleService.getModulesByMacro(macro);
				if (module) {
					const existing = modules.find((x) => x.moduleId === module.id);
					if (!existing) {
						modules.push({ moduleId: module.id, count: 1 });
					} else {
						existing.count++;
					}
				}
			}

			const layout: Layout = { name: plan._attributes?.name || $localize`Imported Plan`, config: modules };
			if (isHeadquarters) {
				layout.isHeadquarters = true;
			}
			layouts.push(layout);
		}

		return layouts;
	}
}
