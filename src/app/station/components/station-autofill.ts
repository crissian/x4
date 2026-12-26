import { ModuleTypes } from '../../shared/services/data/module-types-data';
import type { StationModule } from '../../shared/services/model/model';
import type { ModuleService } from '../../shared/services/module.service';
import type { WareService } from '../../shared/services/ware.service';
import { ModuleRow, ResourceCalculator, StationModuleModel, StationResourceModel } from './station-calculator.model';

/**
 * The station calculator's "Autofill Modules", shared with the station suggestions' closed-loop chains: production
 * modules are added (or counted up) for every ware the station is short of, until no short ware has a module that
 * makes it.
 */
export class StationAutofill {
	/** a guard against data that would keep adding modules forever */
	static readonly MAX_ROUNDS = 100;

	/**
	 * The rows with the production modules added. Wares without a production module, such as the mined ones, stay
	 * short. The rows passed in are not changed.
	 * @param sunlight in percent, 100 = full
	 * @param partialWorkforce the workers at work
	 */
	static fill(
		wares: WareService,
		modules: ModuleService,
		rows: readonly ModuleRow[],
		sunlight: number,
		partialWorkforce: number
	): ModuleRow[] {
		let result = rows.map((x) => ({ ...x }));
		const toModels = () =>
			result.map((x) => new StationModuleModel(wares, modules, x.moduleId, Number(x.count) || 0));
		const method = StationAutofill.methodOf(toModels());

		let didChange = true;
		for (let round = 0; didChange && round < StationAutofill.MAX_ROUNDS; round++) {
			didChange = false;
			for (const resource of ResourceCalculator.calculate(toModels(), sunlight, partialWorkforce)) {
				if (resource.amount >= 0) {
					continue;
				}
				const producer = StationAutofill.producerOf(modules, resource.ware.id, method, sunlight);
				if (!producer) {
					continue;
				}
				result = StationAutofill.add(
					result,
					producer.module.id,
					Math.ceil(-resource.amount / producer.perHour)
				);
				didChange = true;
			}
		}
		return result;
	}

	/** The module the autofill adds for each ware the station is short of, by ware id. */
	static producers(
		modules: ModuleService,
		models: readonly StationModuleModel[],
		resources: readonly StationResourceModel[],
		sunlight: number
	): Map<string, StationModule> {
		const method = StationAutofill.methodOf(models);
		const result = new Map<string, StationModule>();
		for (const { ware, amount } of resources) {
			const producer = amount < 0 && StationAutofill.producerOf(modules, ware.id, method, sunlight);
			if (producer) {
				result.set(ware.id, producer.module);
			}
		}
		return result;
	}

	/** The rows with more of a module: counted up when it is listed, else in a new row. */
	static add(rows: readonly ModuleRow[], moduleId: string, count: number): ModuleRow[] {
		const index = rows.findIndex((x) => x.moduleId === moduleId);
		return index < 0
			? [...rows, { moduleId, count }]
			: rows.map((x, i) => (i === index ? { ...x, count: (Number(x.count) || 0) + count } : x));
	}

	/** The production method of the station: that of the race its first habitat is for. */
	private static methodOf(models: readonly StationModuleModel[]): string {
		const habitat = models.find((x) => x.module?.type === ModuleTypes.habitation);
		return habitat?.module?.makerRace?.id ?? 'default';
	}

	/**
	 * The module that makes a ware and how much it makes per hour. None for a module that makes nothing here, such as
	 * solar at no sunlight: it cannot cover a shortfall.
	 */
	private static producerOf(modules: ModuleService, wareId: string, method: string, sunlight: number) {
		const module = modules.getModuleByWare(wareId, method) || modules.getModuleByWare(wareId);
		const productions = module?.product?.find((x) => x.id == wareId)?.production ?? [];
		const production =
			productions.find((p) => p.method == method) || productions.find((p) => p.method == 'default');
		if (module == null || !production) {
			return undefined;
		}
		const perHour =
			production.amount * (3600 / production.time) * ResourceCalculator.sunlightFactor(wareId, sunlight);
		return perHour > 0 && Number.isFinite(perHour) ? { module, perHour } : undefined;
	}
}
