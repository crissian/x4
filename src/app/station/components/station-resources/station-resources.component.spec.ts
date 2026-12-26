import { formatNumber } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Ware } from '../../../shared/services/model/model';
import { ModuleService } from '../../../shared/services/module.service';
import { WareService } from '../../../shared/services/ware.service';
import { StationCalculatorModel } from '../station-calculator.model';
import { StationResourcesComponent } from './station-resources.component';

const AMOUNT = 1200;

describe('station resources', () => {
	let ware: Ware;
	let fixture: ComponentFixture<StationResourcesComponent>;
	let element: HTMLElement;

	const showPopover = vi.fn();
	const link = () => element.querySelector('a')!;
	const card = () => element.querySelector('[role=tooltip]');
	const whole = (value: number) => formatNumber(value, 'en-US', '1.0-0');
	const text = (node: Element | null) => node?.textContent?.replace(/\s+/g, ' ') ?? '';

	function render(amount = AMOUNT) {
		fixture = TestBed.createComponent(StationResourcesComponent);
		fixture.componentRef.setInput('resources', [{ ware, amount, items: [] }]);
		fixture.detectChanges();
		element = fixture.nativeElement as HTMLElement;
	}
	function pointer(type: string, pointerType = 'mouse') {
		const event = new Event(type);
		Object.defineProperty(event, 'pointerType', { value: pointerType });
		link().dispatchEvent(event);
		fixture.detectChanges();
	}
	function advance(ms: number) {
		vi.advanceTimersByTime(ms);
		fixture.detectChanges();
	}
	function openCard() {
		pointer('pointerenter');
		advance(300);
		expect(card()).not.toBeNull();
	}

	beforeEach(() => {
		vi.useFakeTimers();
		// jsdom has no popovers
		HTMLElement.prototype.showPopover = showPopover;
		showPopover.mockClear();
		TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
		ware = TestBed.inject(WareService).getEntity('hullparts')!;
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
		delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
	});

	it('works out the volume of the hourly amount', () => {
		expect(StationCalculatorModel.flowVolume(ware, -10)).toBe(10 * ware.volume);
		expect(StationCalculatorModel.flowVolume(ware, 0)).toBeUndefined();
		expect(StationCalculatorModel.flowVolume(ware, 1e-9)).toBeUndefined();
	});

	it('links each ware to its page without expanding the row', () => {
		render();
		expect(link().getAttribute('href')).toBe('/wares/hullparts');
		link().click();
		expect(fixture.componentInstance.expanded()).toEqual({});
		element.querySelector<HTMLElement>('tbody td.text-right')!.click();
		expect(fixture.componentInstance.expanded()).toEqual({ hullparts: true });
	});

	it('offers the module of a missing ware without expanding the row', () => {
		render(-AMOUNT);
		expect(element.querySelector('button')).toBeNull();

		const module = TestBed.inject(ModuleService).getModuleByWare('hullparts')!;
		const added = vi.fn();
		fixture.componentInstance.addModule.subscribe(added);
		fixture.componentRef.setInput('producers', new Map([['hullparts', module]]));
		fixture.detectChanges();
		element.querySelector('button')!.click();
		expect(added).toHaveBeenCalledExactlyOnceWith(module);
		expect(fixture.componentInstance.expanded()).toEqual({});
	});

	it('shows the card after a short hover', () => {
		render();
		pointer('pointerenter');
		advance(299);
		expect(card()).toBeNull();
		advance(1);
		const content = text(card());
		expect(content).toContain(ware.name);
		expect(content).toContain('Container');
		expect(content).toContain(`${ware.volume} m³`);
		expect(content).toContain(`${whole(ware.price.min)} - ${whole(ware.price.max)}`);
		expect(content).toContain(`${whole(AMOUNT * ware.volume)} m³/h`);
		expect(showPopover).toHaveBeenCalledOnce();
		expect(link().getAttribute('aria-describedby')).toBe(card()!.id);
	});

	it('opens no card when the pointer leaves early', () => {
		render();
		pointer('pointerenter');
		advance(200);
		pointer('pointerleave');
		advance(1000);
		expect(card()).toBeNull();
	});

	it('opens no card on touch', () => {
		render();
		pointer('pointerenter', 'touch');
		advance(1000);
		expect(card()).toBeNull();
	});

	it('opens the card on keyboard focus', () => {
		render();
		const matches = vi.spyOn(link(), 'matches').mockReturnValue(false);
		link().dispatchEvent(new FocusEvent('focus'));
		advance(1000);
		expect(card()).toBeNull();

		matches.mockReturnValue(true);
		link().dispatchEvent(new FocusEvent('focus'));
		// the browser scrolls a focused link into view, which must not close the card
		element.dispatchEvent(new Event('scroll'));
		advance(300);
		expect(card()).not.toBeNull();
		link().dispatchEvent(new FocusEvent('blur'));
		fixture.detectChanges();
		expect(card()).toBeNull();
	});

	it.each<[string, () => void]>([
		['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
		// a scroll event of an inner element doesn't bubble
		['scroll', () => element.dispatchEvent(new Event('scroll'))],
		['click', () => link().click()],
	])('closes the card on %s', (_, act) => {
		render();
		document.body.appendChild(element);
		openCard();
		act();
		fixture.detectChanges();
		expect(card()).toBeNull();
	});

	it('shows the ware facts in the expanded row', () => {
		render();
		fixture.componentInstance.toggleExpanded({ ware, amount: AMOUNT, items: [] });
		fixture.detectChanges();
		const content = text(element);
		expect(content).toContain('Container');
		expect(content).toContain(`${ware.volume} m³ each`);
		expect(content).toContain(`${whole(AMOUNT * ware.volume)} m³/h`);
	});

	it('leaves out the flow of a balanced ware', () => {
		render(0);
		fixture.componentInstance.toggleExpanded({ ware, amount: 0, items: [] });
		fixture.detectChanges();
		expect(text(element)).toContain('m³ each');
		expect(text(element)).not.toContain('m³/h');
	});
});
