import type { XmlAttributes } from '../../core/xml/xml-stream-scanner';

/** A ship that gets its orders from the save. */
export interface OrderedShip {
	defaultOrder?: string;
	order?: string;
}

/** Reads the `orders/order` elements of a ship. */
export class OrderReader {
	/** The default order, and the first order queued after it. */
	static add(ship: OrderedShip, a: XmlAttributes): void {
		const order = a['order'];
		if (!order) {
			return;
		}
		if (a['default'] === '1') {
			ship.defaultOrder ??= order;
		} else {
			ship.order ??= order;
		}
	}
}
