import { DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ImportPlansComponent } from './import-plans.component';

describe('import plans', () => {
	it('loads a dropped file into the textarea', async () => {
		TestBed.configureTestingModule({ providers: [{ provide: DialogRef, useValue: { close: vi.fn() } }] });
		const fixture = TestBed.createComponent(ImportPlansComponent);
		fixture.detectChanges();
		const element = fixture.nativeElement as HTMLElement;
		const button = element.querySelector<HTMLButtonElement>('.btn-success')!;
		expect(button.disabled).toBe(true);

		const event = new Event('drop', { bubbles: true, cancelable: true });
		const files = [new File(['<plans></plans>'], 'constructionplans.xml')];
		Object.defineProperty(event, 'dataTransfer', { value: { files } });
		const zone = element.querySelector('app-file-drop')!;
		zone.dispatchEvent(event);

		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(element.querySelector('textarea')!.value).toBe('<plans></plans>');
		});
		expect(zone.textContent).toContain('constructionplans.xml');
		expect(button.disabled).toBe(false);
	});
});
