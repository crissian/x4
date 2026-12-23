import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileDownload } from '../../core/file-download';
import { Layout } from '../../shared/services/module-config';
import { ExportPlanComponent } from './export-plan.component';

describe('export plan', () => {
	const close = vi.fn();
	const layout: Layout = { name: 'Food', config: [{ moduleId: 'module_gen_prod_hullparts_01', count: 2 }] };

	beforeEach(() => close.mockClear());
	afterEach(() => vi.restoreAllMocks());

	function setup(data: Layout) {
		TestBed.configureTestingModule({
			providers: [
				{ provide: DialogRef, useValue: { close } },
				{ provide: DIALOG_DATA, useValue: data },
			],
		});
		const save = vi.spyOn(FileDownload, 'save').mockImplementation(() => undefined);
		const fixture = TestBed.createComponent(ExportPlanComponent);
		fixture.detectChanges();
		const element = fixture.nativeElement as HTMLElement;
		return {
			fixture,
			save,
			input: element.querySelector<HTMLInputElement>('input')!,
			button: element.querySelector<HTMLButtonElement>('.btn-success')!,
		};
	}

	it('downloads the plan under the typed name', async () => {
		const { fixture, save, input, button } = setup(layout);
		expect(input.value).toBe('Food');

		input.value = ' Food 2 ';
		input.dispatchEvent(new Event('input'));
		fixture.detectChanges();
		button.click();

		expect(save).toHaveBeenCalledOnce();
		const [blob, name] = save.mock.calls[0];
		expect(name).toBe('Food 2.xml');
		expect(await blob.text()).toContain('name="Food 2"');
		expect(close).toHaveBeenCalledOnce();
	});

	it('needs a name', () => {
		const { save, button } = setup({ ...layout, name: '' });

		expect(button.disabled).toBe(true);
		button.click();
		expect(save).not.toHaveBeenCalled();
	});
});
