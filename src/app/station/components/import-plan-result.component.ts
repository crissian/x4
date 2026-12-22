import { Component, computed, inject, linkedSignal, model, output } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { AlertComponent } from '../../shared/components/alert.component';
import { ModuleService } from '../../shared/services/module.service';
import { ImportResult } from '../services/construction-plans';
import { LayoutSearch } from '../services/layout-search';
import { LayoutService } from '../services/layout-service';

@Component({
	selector: 'app-import-result',
	imports: [AlertComponent, FormField],
	templateUrl: './import-plan-result.component.html',
})
export class ImportPlanResultComponent {
	private readonly layoutService = inject(LayoutService);
	private readonly moduleService = inject(ModuleService);

	readonly result = model<ImportResult | null>(null);
	readonly selectPlan = output<string>();

	/** the filter text, matched against the plan, module and ware names, cleared by a new import */
	readonly search = linkedSignal({ source: this.result, computation: () => ({ text: '' }) });
	protected readonly searchForm = form(this.search);

	/** the imported plans with their modules, read once per import */
	private readonly plans = computed(() =>
		(this.result()?.layouts ?? []).map((name) => ({
			name,
			modules: (this.layoutService.getLayout(name)?.config ?? []).flatMap((x) => {
				const module = x.moduleId ? this.moduleService.getEntity(x.moduleId) : undefined;
				return module ? [module] : [];
			}),
		}))
	);

	/** the names of the imported plans that match the filter */
	protected readonly visible = computed(() => {
		const matches = LayoutSearch.matcher(this.search().text);
		return this.plans()
			.filter((x) => matches(x.name, x.modules))
			.map((x) => x.name);
	});

	protected readonly status = computed(() => {
		const result = this.result();
		const hasLayouts = !!result?.layouts?.length;
		if (result?.error && !hasLayouts) {
			return { type: 'danger', message: $localize`Failed to import plans.` };
		}
		if (result?.error) {
			return {
				type: 'warning',
				message: $localize`Imported plans, but errors occurred trying to import some of them.`,
			};
		}
		return { type: 'success', message: $localize`Successfully imported plans` };
	});
}
