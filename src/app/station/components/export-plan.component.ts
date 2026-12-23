import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';
import { FormField, form, pattern, required } from '@angular/forms/signals';
import { LucideDownload } from '@lucide/angular';
import { FileDownload } from '../../core/file-download';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { Layout } from '../../shared/services/module-config';
import { ModuleService } from '../../shared/services/module.service';
import { ConstructionPlans } from '../services/construction-plans';

/** Downloads the station as a construction plan to import in game. */
@Component({
	selector: 'app-export-plan',
	imports: [ModalComponent, FormField, LucideDownload],
	templateUrl: './export-plan.component.html',
})
export class ExportPlanComponent {
	protected readonly dialogRef = inject<DialogRef<void>>(DialogRef);
	private readonly moduleService = inject(ModuleService);
	private readonly layout = inject<Layout>(DIALOG_DATA);

	readonly model = signal({ name: this.layout.name });
	readonly exportForm = form(this.model, (plan) => {
		required(plan.name);
		pattern(plan.name, /\S/);
	});

	exportPlan() {
		if (this.exportForm().invalid()) {
			return;
		}

		const name = this.model().name.trim();
		const xml = ConstructionPlans.exportConstructionPlan({ ...this.layout, name }, this.moduleService);
		FileDownload.save(new Blob([xml], { type: 'application/xml' }), ConstructionPlans.fileName(name));
		this.dialogRef.close();
	}
}
