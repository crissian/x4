import { DecimalPipe } from '@angular/common';
import {
	Component,
	DestroyRef,
	ElementRef,
	afterRenderEffect,
	computed,
	effect,
	inject,
	input,
	signal,
	viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EnumLabelPipe } from '../../../core/enum-labels';
import { PriceRangePipe } from '../../../core/format/price-range.pipe';
import { Ware } from '../../../shared/services/model/model';
import { StationCalculatorModel } from '../station-calculator.model';

/** How long the link is hovered or focused before the card opens, in ms. */
const OPEN_DELAY = 300;
/** Space between the card and the link, and between the card and the edges of the window, in px. */
const GAP = 4;
const MARGIN = 8;

/** A ware linked to its page, with a card of its transport, volume, price and flow on hover and keyboard focus. */
@Component({
	selector: 'app-station-ware-link',
	imports: [DecimalPipe, EnumLabelPipe, PriceRangePipe, RouterLink],
	templateUrl: './station-ware-link.component.html',
})
export class StationWareLinkComponent {
	private static nextId = 0;

	readonly ware = input.required<Ware>();
	/** Net amount per hour. */
	readonly amount = input.required<number>();

	private readonly opened = signal(false);
	readonly open = this.opened.asReadonly();

	protected readonly cardId = `app-station-ware-card-${StationWareLinkComponent.nextId++}`;
	protected readonly flow = computed(() => StationCalculatorModel.flowVolume(this.ware(), this.amount()));

	private readonly link = viewChild.required<ElementRef<HTMLAnchorElement>>('link');
	private readonly card = viewChild<ElementRef<HTMLElement>>('card');
	private timer?: ReturnType<typeof setTimeout>;

	constructor() {
		inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
		effect((onCleanup) => {
			if (!this.opened()) {
				return;
			}
			const listeners = new AbortController();
			const { signal } = listeners;
			document.addEventListener('keydown', (event) => event.key === 'Escape' && this.close(), { signal });
			// scroll events don't bubble, so those of inner elements are only seen while capturing
			document.addEventListener('scroll', () => this.close(), { signal, capture: true });
			onCleanup(() => listeners.abort());
		});
		afterRenderEffect(() => {
			const card = this.card()?.nativeElement;
			if (card) {
				card.showPopover();
				this.place(card);
			}
		});
	}

	protected onPointerEnter(event: PointerEvent) {
		// a tap follows the link
		if (event.pointerType !== 'touch') {
			this.openSoon();
		}
	}

	protected onFocus() {
		if (this.link().nativeElement.matches(':focus-visible')) {
			this.openSoon();
		}
	}

	/** The row around the link expands on click. */
	protected onClick(event: Event) {
		event.stopPropagation();
		this.close();
	}

	protected close() {
		clearTimeout(this.timer);
		this.opened.set(false);
	}

	private openSoon() {
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.opened.set(true), OPEN_DELAY);
	}

	/** The card lives in the top layer, so it is placed below the link, or above it when there is no room. */
	private place(card: HTMLElement) {
		const link = this.link().nativeElement.getBoundingClientRect();
		const { width, height } = card.getBoundingClientRect();
		const below = link.bottom + GAP;
		const top = below + height + MARGIN > innerHeight ? link.top - GAP - height : below;
		card.style.top = `${Math.max(MARGIN, top)}px`;
		card.style.left = `${Math.max(MARGIN, Math.min(link.left, innerWidth - MARGIN - width))}px`;
	}
}
