import { XmlAttributes } from '../../core/xml/xml-stream-scanner';
import { SaveStalledLine } from '../map/save-map-model';
import { SavePosition } from './save-position';

/**
 * Collects the wares a waiting production line lacks. Its `<production start>` is when it began to wait, and the
 * `amount` of a ware under `queue/insufficient` is not a quantity but the in-game second since when the ware is too
 * low. That can be before the wait, while the line still ran on what it had.
 */
export class StalledLine {
	private product: string | undefined;
	private readonly missing: Record<string, number> = {};

	private constructor(private readonly start: number) {}

	/** The line of a `<production>` element that waits for wares; undefined for a running or paused one. */
	static of(a: XmlAttributes): StalledLine | undefined {
		const paused = a['paused'] !== undefined || a['pause'] !== undefined;
		return a['state'] === 'waitingforresources' && !paused
			? new StalledLine(SavePosition.num(a['start']))
			: undefined;
	}

	/** `production/queue@ware` */
	setProduct(ware: string | undefined): void {
		this.product ??= ware;
	}

	/**
	 * `production/queue/insufficient/ware`; in a recycler, which has several products, per `queue/item`. A ware can be
	 * listed twice, which counts once.
	 */
	addMissing(a: XmlAttributes): void {
		const ware = a['ware'];
		if (ware) {
			const since = Math.floor(Math.max(this.start, SavePosition.num(a['amount'])));
			this.missing[ware] = Math.min(this.missing[ware] ?? Infinity, since);
		}
	}

	/** undefined when the save names no missing ware, as between two cycles */
	result(): SaveStalledLine | undefined {
		if (!Object.keys(this.missing).length) {
			return undefined;
		}
		return this.product ? { product: this.product, missing: this.missing } : { missing: this.missing };
	}
}
