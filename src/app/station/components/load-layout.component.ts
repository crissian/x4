import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Component, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { LucideDownload, LucideFolderOpen, LucideListPlus, LucideTrash, LucideUpload } from '@lucide/angular';
import { ConfirmComponent, ConfirmData } from '../../shared/components/confirm.component';
import { AppDialog } from '../../shared/components/modal/dialog';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { StationModule } from '../../shared/services/model/model';
import { ModuleService } from '../../shared/services/module.service';
import { ConstructionPlans } from '../services/construction-plans';
import { LayoutSearch } from '../services/layout-search';
import { LayoutService } from '../services/layout-service';
import { FileDownload } from '../../core/file-download';

interface LayoutModule {
	count: number;
	module: StationModule;
}

interface LayoutData {
	name: string;
	modules: LayoutModule[];
}

export enum LoadLayoutType {
	load,
	add,
}

export interface LoadLayoutResult {
	layoutName: string;
	type: LoadLayoutType;
}

@Component({
	imports: [ModalComponent, FormField, LucideDownload, LucideFolderOpen, LucideListPlus, LucideTrash, LucideUpload],
	templateUrl: './load-layout.component.html',
})
export class LoadLayoutComponent {
	protected readonly dialogRef = inject<DialogRef<LoadLayoutResult>>(DialogRef);
	private readonly dialog = inject(Dialog);
	private readonly layoutService = inject(LayoutService);
	private readonly moduleService = inject(ModuleService);
	private readonly deleteMessage = viewChild.required<TemplateRef<{ $implicit: string }>>('deleteMessage');
	private readonly deleteSelectedMessage =
		viewChild.required<TemplateRef<{ $implicit: number }>>('deleteSelectedMessage');

	protected readonly LoadLayoutType = LoadLayoutType;
	readonly entities = signal<LayoutData[]>(this.readLayouts());
	/** result of the last layouts import */
	readonly importMessage = signal<{ error: boolean; text: string } | null>(null);
	/** names of the layouts checked for a batch delete */
	readonly selected = signal<ReadonlySet<string>>(new Set());
	/** the filter text, matched against the layout, module and ware names */
	readonly search = signal({ text: '' });
	protected readonly searchForm = form(this.search);
	/** the layouts that match the filter */
	readonly visible = computed(() => {
		const matches = LayoutSearch.matcher(this.search().text);
		return this.entities().filter((x) =>
			matches(
				x.name,
				x.modules.map((y) => y.module)
			)
		);
	});
	/** the checked layouts that match the filter: the ones select all and delete selected act on */
	readonly visibleSelected = computed(() => {
		const selected = this.selected();
		return this.visible()
			.map((x) => x.name)
			.filter((name) => selected.has(name));
	});
	readonly allSelected = computed(
		() => this.visible().length > 0 && this.visibleSelected().length === this.visible().length
	);

	/** some, but not all, of the layouts are checked: the select all checkbox shows as partially selected */
	readonly someSelected = computed(() => this.visibleSelected().length > 0 && !this.allSelected());

	getModules(item: LayoutData) {
		const modules = item.modules.slice(0, 3);
		return (
			modules.map((x) => x.count + ' x ' + (x.module == null ? '' : x.module.name)).join(', ') +
			(item.modules.length > 3 ? '...' : '')
		);
	}

	close(item: LayoutData, type: LoadLayoutType, event?: Event) {
		event?.stopPropagation();
		this.dialogRef.close({ layoutName: item.name, type });
	}

	toggleSelected(item: LayoutData, event: Event) {
		event.stopPropagation();
		this.selected.update((x) => {
			const next = new Set(x);
			if (!next.delete(item.name)) {
				next.add(item.name);
			}
			return next;
		});
	}

	/** checks every layout that matches the filter, or unchecks them when they are all checked */
	toggleAll() {
		const names = this.visible().map((x) => x.name);
		const all = this.allSelected();
		this.selected.update((x) => {
			const next = new Set(x);
			for (const name of names) {
				if (all) {
					next.delete(name);
				} else {
					next.add(name);
				}
			}
			return next;
		});
	}

	deleteSelected() {
		const names = this.visibleSelected();
		if (names.length === 0) {
			return;
		}

		AppDialog.open<boolean, ConfirmData<{ $implicit: number }>>(this.dialog, ConfirmComponent, {
			data: {
				title: $localize`Confirm Delete`,
				message: this.deleteSelectedMessage(),
				context: { $implicit: names.length },
			},
		}).closed.subscribe((res) => {
			if (res) {
				this.layoutService.deleteLayouts(names);
				this.refresh();
			}
		});
	}

	deleteLayout(item: LayoutData, event: Event) {
		event.stopPropagation();

		AppDialog.open<boolean, ConfirmData<{ $implicit: string }>>(this.dialog, ConfirmComponent, {
			data: {
				title: $localize`Confirm Delete`,
				message: this.deleteMessage(),
				context: { $implicit: item.name },
			},
		}).closed.subscribe((res) => {
			if (res) {
				this.layoutService.deleteLayout(item.name);
				this.refresh();
			}
		});
	}

	/** Downloads all saved layouts as a JSON file to back them up or move them to another browser. */
	exportLayouts() {
		FileDownload.save(
			new Blob([this.layoutService.exportLayouts()], { type: 'application/json' }),
			`x4-station-layouts-${new Date().toISOString().slice(0, 10)}.json`
		);
	}

	async importLayouts(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) {
			return;
		}

		try {
			const count = this.layoutService.importLayouts(await file.text());
			this.refresh();
			this.importMessage.set({
				error: false,
				text: $localize`Imported ${count}:count: layout(s) from ${file.name}:fileName:.`,
			});
		} catch {
			this.importMessage.set({
				error: true,
				text: $localize`${file.name}:fileName: is not an exported layouts file.`,
			});
		}
	}

	/** Reloads the layouts and drops the selected names that no longer exist. */
	private refresh() {
		this.entities.set(this.readLayouts());
		const names = new Set(this.entities().map((x) => x.name));
		this.selected.update((x) => new Set([...x].filter((name) => names.has(name))));
	}

	private readLayouts() {
		return this.layoutService
			.getLayouts()
			.map<LayoutData>((x) => ({
				name: x.name,
				modules: x.config.flatMap<LayoutModule>((y) => {
					const module = y.moduleId ? this.moduleService.getEntity(y.moduleId) : undefined;
					return module ? [{ count: y.count, module }] : [];
				}),
			}))
			.sort((a, b) => ConstructionPlans.compareNames(a.name, b.name));
	}
}
