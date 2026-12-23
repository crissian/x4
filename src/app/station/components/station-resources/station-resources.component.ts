import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { LucideChevronsDown, LucideChevronsUp } from '@lucide/angular';
import { EnumLabelPipe } from '../../../core/enum-labels';
import { WareService } from '../../../shared/services/ware.service';
import { StationCalculatorModel, StationResourceModel } from '../station-calculator.model';
import { StationWareLinkComponent } from './station-ware-link.component';

/**
 * The Station Resources component
 */
@Component({
	selector: 'app-station-resources',
	imports: [DecimalPipe, EnumLabelPipe, LucideChevronsDown, LucideChevronsUp, StationWareLinkComponent],
	templateUrl: './station-resources.component.html',
})
export class StationResourcesComponent {
	private readonly wareService = inject(WareService);

	readonly resources = input.required<StationResourceModel[]>();

	protected readonly flowVolume = StationCalculatorModel.flowVolume;

	/** expanded state by ware id */
	readonly expanded = signal<Record<string, boolean>>({});

	readonly sortedResources = computed(() =>
		[...this.resources()].sort((a, b) => this.wareService.compareWares(a.ware, b.ware))
	);

	toggleExpanded(item: StationResourceModel) {
		this.expanded.update((state) => ({ ...state, [item.ware.id]: !state[item.ware.id] }));
	}
}
