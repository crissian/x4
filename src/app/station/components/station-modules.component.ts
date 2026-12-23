import {
	CdkDrag,
	CdkDragDrop,
	CdkDragHandle,
	CdkDragPreview,
	CdkDropList,
	moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Component, computed, inject, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import {
	LucideGripVertical,
	LucideTrash,
	LucideSquarePlus,
	LucideTriangleAlert,
	LucideWandSparkles,
} from '@lucide/angular';
import { BlueprintOwnership } from '../../blueprints/blueprint-ownership';
import { AllModuleTypes, ModuleTypes } from '../../shared/services/data/module-types-data';
import { StationModule, WareGroup } from '../../shared/services/model/model';
import { ModuleService } from '../../shared/services/module.service';
import { WareService } from '../../shared/services/ware.service';
import { SearchableSelectComponent } from '../../shared/components/searchable-select/searchable-select.component';
import { SelectOption } from '../../shared/components/searchable-select/select-option-filter';
import { StationAutofill } from './station-autofill';
import { ModuleRow, StationModuleModel, WareGroupModel, StationCalculatorModel } from './station-calculator.model';

@Component({
	selector: 'app-station-modules',
	imports: [
		FormField,
		CdkDropList,
		CdkDrag,
		CdkDragHandle,
		CdkDragPreview,
		SearchableSelectComponent,
		LucideGripVertical,
		LucideTrash,
		LucideSquarePlus,
		LucideTriangleAlert,
		LucideWandSparkles,
	],
	templateUrl: './station-modules.component.html',
	styleUrl: './station-modules.component.css',
})
export class StationModulesComponent {
	private readonly moduleService = inject(ModuleService);
	private readonly wareService = inject(WareService);
	protected readonly blueprints = inject(BlueprintOwnership);

	readonly rows = input.required<FieldTree<ModuleRow[]>>();
	readonly modules = input.required<StationModuleModel[]>();
	readonly sunlight = input(100);
	readonly partialWorkforce = input(0);

	/** How many of the modules need a blueprint the active save lacks, each counted once. */
	protected readonly missingBlueprints = computed(
		() => new Set(this.modules().flatMap((x) => (this.blueprints.isMissing(x.moduleId) ? [x.moduleId] : []))).size
	);

	protected readonly selectText = $localize`:@@select:( Select )`;
	/** the production modules by ware group, then the other modules by type; all listed, as the old picker did */
	protected readonly moduleOptions: SelectOption[] = this.createWareGroups().flatMap((group) =>
		group.modules.map((module) => ({ id: module.id, name: module.name, group: group.name }))
	);
	protected readonly allModules = Infinity;

	removeModule(index: number) {
		this.rows()().value.update((rows) => rows.filter((_, i) => i !== index));
	}

	addModule() {
		this.rows()().value.update((rows) => [...rows, { moduleId: '', count: 1 }]);
	}

	drop(event: CdkDragDrop<unknown>) {
		this.rows()().value.update((rows) => {
			const result = [...rows];
			moveItemInArray(result, event.previousIndex, event.currentIndex);
			return result;
		});
	}

	/** Adds production modules until every needed resource is produced by the station. */
	autofillModules() {
		this.rows()().value.set(
			StationAutofill.fill(
				this.wareService,
				this.moduleService,
				this.rows()().value(),
				this.sunlight(),
				this.partialWorkforce()
			)
		);
	}

	private createWareGroups() {
		const groups: Record<string, WareGroupModel & { group: WareGroup | string }> = {};
		for (const item of this.moduleService.getModulesByType(ModuleTypes.production)) {
			if (StationCalculatorModel.isRecycler(item)) {
				groups[ModuleTypes.recycling] ??= {
					name: ModuleTypes.recycling,
					group: ModuleTypes.recycling,
					modules: [],
				};
				groups[ModuleTypes.recycling].modules.push(item);
				continue;
			}

			for (const product of item.product ?? []) {
				const group = product.group;
				if (group) {
					groups[group.id] ??= { name: group.name, group, modules: [] };
					groups[group.id].modules.push(item);
				}
			}
		}

		const result: WareGroupModel[] = Object.values(groups).sort((a, b) =>
			this.wareService.compareGroups(a.group as WareGroup, b.group as WareGroup)
		);

		for (const type of AllModuleTypes) {
			result.push({ name: type, modules: this.moduleService.getModulesByType(type) as StationModule[] });
		}
		return result;
	}
}
