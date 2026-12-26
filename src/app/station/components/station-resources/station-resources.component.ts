import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { LucideChevronsDown, LucideChevronsUp, LucideSquarePlus } from '@lucide/angular';
import { EnumLabelPipe } from '../../../core/enum-labels';
import { StationModule } from '../../../shared/services/model/model';
import { WareService } from '../../../shared/services/ware.service';
import { StationCalculatorModel, StationResourceModel } from '../station-calculator.model';
import { StationWareLinkComponent } from './station-ware-link.component';

/**
 * The Station Resources component
 */
@Component({
	selector: 'app-station-resources',
	imports: [
		DecimalPipe,
		EnumLabelPipe,
		LucideChevronsDown,
		LucideChevronsUp,
		LucideSquarePlus,
		StationWareLinkComponent,
	],
	templateUrl: './station-resources.component.html',
})
export class StationResourcesComponent {
	private readonly wareService = inject(WareService);

	readonly resources = input.required<StationResourceModel[]>();
	/** The modules offered for the wares the station is short of, by ware id. */
	readonly producers = input<ReadonlyMap<string, StationModule>>(new Map());
	readonly addModule = output<StationModule>();

	protected readonly flowVolume = StationCalculatorModel.flowVolume;

	/** expanded state by ware id */
	readonly expanded = signal<Record<string, boolean>>({});

	readonly sortedResources = computed(() =>
		[...this.resources()].sort((a, b) => this.wareService.compareWares(a.ware, b.ware))
	);

	protected addLabel(module: StationModule) {
		return $localize`Add ${module.name}:module:`;
	}

	toggleExpanded(item: StationResourceModel) {
		this.expanded.update((state) => ({ ...state, [item.ware.id]: !state[item.ware.id] }));
	}
}
