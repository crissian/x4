import { describe, expect, it } from 'vitest';
import { ModuleService } from '../../shared/services/module.service';
import { ShipService } from '../../shared/services/ship.service';
import { WareService } from '../../shared/services/ware.service';
import { WreckScrap } from './wreck-scrap';

describe('WreckScrap', () => {
	const wares = new WareService();
	const price = (id: string) => wares.getEntity(id)?.price.avg ?? 0;
	const scrap = new WreckScrap(new ShipService().getEntities(), price, new ModuleService().getEntities());

	it('reads what a Scrap Processor module processes per hour', () => {
		// 150 units of 1 Raw Scrap per 60 s cycle
		expect(scrap.processorPerHour).toBe(9000);
		expect(scrap.processor).toBe('module_gen_proc_scrapworks');
		expect(scrap.hours(4500)).toBe(0.5);
	});

	it('gives a wreck Raw Scrap worth the build resources of the ships of its size', () => {
		const ship = (size: string, race: string, value: number) => ({
			size,
			race: { id: race } as never,
			production: [{ wares: [{ ware: 'energycells', amount: value / price('energycells') }] }] as never,
		});
		const sample = new WreckScrap(
			[
				ship('Medium', 'argon', 1800),
				ship('Medium', 'teladi', 5400),
				ship('Medium', 'xenon', 900),
				ship('Small', 'khaak', 99999),
			],
			price,
			[]
		);
		expect(sample.perWreck('argon', 2)).toBeCloseTo(3600 / price('rawscrap'));
		expect(sample.perWreck('xenon', 2)).toBeCloseTo(900 / price('rawscrap'));
		expect(sample.perWreck('argon', 1)).toBe(0);
		expect(sample.perWreck('khaak', 2)).toBeUndefined();
		expect(sample.units({ argon: [0, 0, 2, 0, 0], khaak: [0, 0, 5, 0, 0] })).toBeCloseTo(7200 / price('rawscrap'));
		expect(sample.processorPerHour).toBe(0);
		expect(sample.hours(100)).toBe(0);
	});

	it('makes bigger wrecks give more', () => {
		const sizes = [1, 2, 3, 4].map((size) => scrap.perWreck('argon', size)!);
		expect(sizes.every((x, i) => !i || x > sizes[i - 1])).toBe(true);
		expect(scrap.perWreck('xenon', 3)).toBeGreaterThan(0);
	});
});
